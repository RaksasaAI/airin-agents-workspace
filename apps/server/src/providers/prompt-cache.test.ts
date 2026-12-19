import { describe, expect, test } from "bun:test";
import type { LlmToolDefinition, ProviderName } from "@airin/core";
import { createAnthropicProvider } from "./anthropic";
import { createOpenRouterProvider } from "./openrouter";
import { type ProviderJsonRecord, parseJsonRecord } from "./shared";
import { asTestFetch } from "./test-helpers";

const TOOLS: LlmToolDefinition[] = [
  "read_file",
  "search_files",
  "web_fetch",
].map((name) => ({
  description: `Run ${name}.`,
  name,
  parameters: { properties: {}, type: "object" },
}));

const EPHEMERAL = { type: "ephemeral" };

function cacheMarks(body: ProviderJsonRecord): unknown[] {
  const tools = Array.isArray(body.tools) ? body.tools : [];

  return tools.map((tool) =>
    tool instanceof Object && "cache_control" in tool
      ? tool.cache_control
      : undefined
  );
}

async function anthropicRequest(options: {
  providerName?: ProviderName;
  webSearch?: boolean;
}): Promise<ProviderJsonRecord> {
  let body: ProviderJsonRecord = {};

  const provider = createAnthropicProvider({
    apiKey: "test-key",
    fetch: asTestFetch(
      async (_input: RequestInfo | URL, init?: RequestInit) => {
        body = parseJsonRecord(String(init?.body));

        return Response.json({
          content: [{ text: "Hello.", type: "text" }],
          stop_reason: "end_turn",
          usage: { input_tokens: 3, output_tokens: 2 },
        });
      }
    ),
    model: "claude-sonnet-4-6",
    providerName: options.providerName,
  });

  await provider.generateChat({
    messages: [{ content: "Hello", role: "user" }],
    providerOptions: { webSearch: options.webSearch ?? false },
    system: "Be helpful.\n\nToday is Saturday, December 19, 2026.",
    tools: TOOLS,
  });

  return body;
}

async function openRouterRequest(model: string): Promise<ProviderJsonRecord> {
  let body: ProviderJsonRecord = {};

  const provider = createOpenRouterProvider({
    apiKey: "test-key",
    fetcher: async (input: RequestInfo | URL, init?: RequestInit) => {
      const request =
        input instanceof Request ? input : new Request(input, init);

      body = parseJsonRecord(await request.text());

      return Response.json({
        choices: [
          {
            finish_reason: "stop",
            index: 0,
            message: { content: "ok", role: "assistant" },
          },
        ],
        created: 1_700_000_000,
        id: "gen-test",
        model,
        object: "chat.completion",
        system_fingerprint: null,
      });
    },
    model,
  });

  await provider.generateChat({
    messages: [{ content: "Hello", role: "user" }],
    system: "Be helpful.",
    tools: TOOLS,
  });

  return body;
}

describe("prompt cache breakpoints", () => {
  test("Anthropic caches the tool list with one breakpoint on its last tool", async () => {
    for (const webSearch of [false, true]) {
      const body = await anthropicRequest({ webSearch });
      const marks = cacheMarks(body);

      expect(marks.at(-1)).toEqual(EPHEMERAL);
      expect(marks.filter(Boolean)).toHaveLength(1);
      // The system string carries per-turn context, so it is not marked.
      expect(body.system).toBe(
        "Be helpful.\n\nToday is Saturday, December 19, 2026."
      );
    }
  });

  test("Anthropic-compatible hosts get the tool list unmarked", async () => {
    const body = await anthropicRequest({ providerName: "command_code" });

    expect(cacheMarks(body)).toEqual([undefined, undefined, undefined]);
  });

  test("OpenRouter marks the last tool for anthropic/* models only", async () => {
    expect(
      cacheMarks(await openRouterRequest("anthropic/claude-sonnet-4-6"))
    ).toEqual([undefined, undefined, EPHEMERAL]);

    for (const model of ["openai/gpt-6-luna", "openrouter/free"]) {
      expect(cacheMarks(await openRouterRequest(model))).toEqual([
        undefined,
        undefined,
        undefined,
      ]);
    }
  });
});
