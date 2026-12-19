import { describe, expect, mock, test } from "bun:test";
import type { ChatMessage } from "@airin/core";
import { createInMemoryDatabaseAdapter } from "@airin/db";
// estimateHistoryTokens is not exported from @airin/agent, hence the deep path.
import {
  estimateHistoryTokens,
  providerReplaysThinking,
} from "../../../../../packages/agent/src/history-compaction";
import { LlmUsageTracker } from "../../services/llm-usage-tracker";
import { asTestFetch } from "../test-helpers";
import { wrapProviderWithUsageTracking } from "../usage-tracking";
import { createOpenRouterProvider } from "./index";

const REASONING = "The user wants last quarter invoices. ".repeat(40);

const USER: ChatMessage = { content: "invoices last quarter", role: "user" };

const ASSISTANT: ChatMessage = {
  content: "Here they are.",
  role: "assistant",
  thinking: REASONING,
};

// A completion without usage, so the tracker has to estimate.
function completion(): Response {
  return new Response(
    JSON.stringify({
      choices: [
        {
          finish_reason: "stop",
          index: 0,
          message: { content: "Answer", role: "assistant" },
        },
      ],
      created: 1_700_000_000,
      id: "gen-test",
      model: "openrouter/free",
      object: "chat.completion",
      system_fingerprint: null,
    }),
    { headers: { "Content-Type": "application/json" } }
  );
}

function capturingProvider(bodies: string[]) {
  const fetchMock = mock(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const request =
        input instanceof Request ? input : new Request(input, init);

      bodies.push(await request.text());

      return completion();
    }
  );

  return createOpenRouterProvider({
    apiKey: "test-key",
    fetcher: asTestFetch(fetchMock),
    model: "openrouter/free",
  });
}

const tokens = (text: string) => Math.ceil(text.length / 4);

describe("OpenRouter thinking replay", () => {
  test("past reasoning is not sent, so the history estimate leaves it out", async () => {
    const bodies: string[] = [];
    const provider = capturingProvider(bodies);

    const history = [
      USER,
      ASSISTANT,
      { content: "and Q2?", role: "user" as const },
    ];

    await provider.generateChat({ messages: history, system: "" });

    // The assistant turn goes out as content only, without its reasoning.
    expect(JSON.parse(bodies[0] ?? "{}").messages[2]).toEqual({
      content: "Here they are.",
      role: "assistant",
    });

    const replays = providerReplaysThinking(provider.name);
    const estimated = estimateHistoryTokens(history, "", [], replays);

    // Counting the trace would add ~380 tokens the request never carried.
    expect(estimated).toBeLessThan(tokens(REASONING));
  });

  test("estimated usage does not bill reasoning the adapter never sends", async () => {
    const tracker = new LlmUsageTracker(createInMemoryDatabaseAdapter());

    const provider = wrapProviderWithUsageTracking(
      capturingProvider([]),
      tracker,
      "openrouter/free",
      { orgId: "org_test" }
    );

    const result = await provider.generateChat({
      messages: [USER, ASSISTANT],
      system: "",
    });

    expect(result.usage?.estimated).toBe(true);
    expect(result.usage?.inputTokens).toBeLessThan(tokens(REASONING));
  });
});
