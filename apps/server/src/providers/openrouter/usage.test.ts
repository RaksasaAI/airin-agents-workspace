import { describe, expect, mock, test } from "bun:test";
import { asTestFetch } from "../test-helpers";
import { createOpenRouterProvider } from "./index";

// OpenRouter's wire format. The SDK decodes it to camelCase before Airin reads it.
const WIRE_USAGE = {
  completion_tokens: 42,
  completion_tokens_details: { reasoning_tokens: 30 },
  prompt_tokens: 6348,
  prompt_tokens_details: { cached_tokens: 6144 },
  total_tokens: 6390,
};

const EXPECTED_USAGE = {
  cachedInputTokens: 6144,
  inputTokens: 6348,
  outputTokens: 42,
  totalTokens: 6390,
};

function completion() {
  return JSON.stringify({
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
    usage: WIRE_USAGE,
  });
}

function sse(payload: {
  choices: unknown[];
  usage?: typeof WIRE_USAGE;
}): string {
  return `data:${JSON.stringify({
    created: 1_700_000_000,
    id: "chunk-1",
    model: "openrouter/free",
    object: "chat.completion.chunk",
    ...payload,
  })}\r\n\r\n`;
}

function providerFor(response: () => Response) {
  return createOpenRouterProvider({
    apiKey: "test-key",
    fetcher: asTestFetch(mock(async () => response())),
    model: "openrouter/free",
  });
}

describe("OpenRouter usage", () => {
  test("reports provider token counts from a chat completion", async () => {
    const provider = providerFor(
      () =>
        new Response(completion(), {
          headers: { "Content-Type": "application/json" },
        })
    );

    const result = await provider.generateChat({
      messages: [{ content: "hi", role: "user" }],
      system: "test",
    });

    expect(result.usage).toEqual(EXPECTED_USAGE);
  });

  test("reports provider token counts from the final stream chunk", async () => {
    const provider = providerFor(
      () =>
        new Response(
          sse({
            choices: [
              { delta: { content: "Answer" }, finish_reason: null, index: 0 },
            ],
          }) +
            sse({ choices: [], usage: WIRE_USAGE }) +
            "data:[DONE]\r\n\r\n",
          { headers: { "Content-Type": "text/event-stream" } }
        )
    );

    const result = await provider.streamChat(
      { messages: [{ content: "hi", role: "user" }], system: "test" },
      { onChunk() {} }
    );

    expect(result.usage).toEqual(EXPECTED_USAGE);
  });

  test("reports provider token counts from generateText", async () => {
    const provider = providerFor(
      () =>
        new Response(completion(), {
          headers: { "Content-Type": "application/json" },
        })
    );

    const result = await provider.generateText({
      format: "text",
      prompt: "hi",
      system: "test",
    });

    expect(result.usage).toEqual(EXPECTED_USAGE);
  });
});
