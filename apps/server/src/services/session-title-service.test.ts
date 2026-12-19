import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import type { ChatMessage, UserConfig } from "@airin/core";
import { createInMemoryDatabaseAdapter, type DatabaseAdapter } from "@airin/db";
import { HttpResponse, http } from "msw";
import { setupServer } from "msw/node";
import { LlmUsageTracker } from "./llm-usage-tracker";
import { buildProviderInstanceFromCreateRequest } from "./provider-instance-helpers";
import { SessionTitleService } from "./session-title-service";

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

let reply: () => Response = () => new Response(null, { status: 500 });

let requests = 0;

const server = setupServer(
  http.post(OPENROUTER_URL, () => {
    requests += 1;

    return reply();
  })
);

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));

afterAll(() => server.close());

function completion(title: string): Response {
  return HttpResponse.json({
    choices: [
      {
        finish_reason: "stop",
        index: 0,
        message: { content: title, role: "assistant" },
      },
    ],
    created: 1_700_000_000,
    id: "gen-title",
    model: "openrouter/free",
    object: "chat.completion",
    system_fingerprint: null,
    usage: { completion_tokens: 4, prompt_tokens: 120, total_tokens: 124 },
  });
}

const FIRST_TURN: ChatMessage[] = [
  { content: "Plan a three day trip to Bandung for my team", role: "user" },
  { content: "Here is a plan.", role: "assistant" },
];

async function seed(): Promise<{ db: DatabaseAdapter; config: UserConfig }> {
  const db = createInMemoryDatabaseAdapter();
  const now = new Date().toISOString();

  await db.upsertOrganization({
    createdAt: now,
    id: "org_1",
    name: "Org",
    slug: "org",
    updatedAt: now,
  });
  await db.upsertProfile({
    createdAt: now,
    id: "profile_1",
    isSuper: false,
    model: null,
    name: "Bot",
    orgId: "org_1",
    systemPrompt: "",
    updatedAt: now,
  });
  await db.upsertSession({
    agentQuestionnaire: null,
    agentTodos: [],
    channel: "web",
    createdAt: now,
    id: "session_1",
    model: null,
    orgId: "org_1",
    profileId: "profile_1",
    title: null,
    userId: "user_1",
  });
  await db.appendMessagesForSession(
    "session_1",
    FIRST_TURN.map((payload, seq) => ({
      createdAt: now,
      id: `msg_${seq}`,
      payload,
      seq,
      sessionId: "session_1",
    }))
  );

  const instance = {
    ...buildProviderInstanceFromCreateRequest(
      { apiKey: `sk-or-${"x".repeat(24)}`, type: "openrouter" },
      []
    ),
    defaultModel: "openrouter/free",
  };

  return {
    config: { defaultProviderId: instance.id, providers: [instance] },
    db,
  };
}

async function titleOnceSettled(db: DatabaseAdapter): Promise<string | null> {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const title = (await db.getSession("session_1"))?.title ?? null;

    if (title !== null) {
      return title;
    }

    await Bun.sleep(10);
  }

  return null;
}

describe("SessionTitleService", () => {
  test("waits before calling the model, then bills the title call to the org", async () => {
    const { config, db } = await seed();
    const tracker = new LlmUsageTracker(db);
    requests = 0;
    reply = () => completion("Bandung Team Trip");

    const service = new SessionTitleService(db, () => config, {
      delayMs: 50,
      llmUsageTracker: tracker,
    });

    service.scheduleSessionTitleGeneration("session_1");
    service.scheduleSessionTitleGeneration("session_1");
    await Bun.sleep(20);

    expect(requests).toBe(0);
    expect(await titleOnceSettled(db)).toBe("Bandung Team Trip");
    expect(requests).toBe(1);

    const { agents, users } = await tracker.getStatsByActor("org_1");
    expect(agents).toMatchObject([
      { id: "profile_1", inputTokens: 120, outputTokens: 4, requestCount: 1 },
    ]);
    expect(users).toMatchObject([{ id: "user_1", requestCount: 1 }]);
  });

  test("a rate-limited title call falls back to the first message without retrying", async () => {
    const { config, db } = await seed();
    requests = 0;
    reply = () =>
      HttpResponse.json(
        { error: { code: 429, message: "Rate limit exceeded" } },
        { headers: { "Retry-After": "1" }, status: 429 }
      );

    const service = new SessionTitleService(db, () => config, { delayMs: 0 });

    service.scheduleSessionTitleGeneration("session_1");

    expect(await titleOnceSettled(db)).toBe(
      "Plan a three day trip to Bandung for my team"
    );
    expect(requests).toBe(1);
  });
});
