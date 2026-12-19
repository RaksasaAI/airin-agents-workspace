import { describe, expect, test } from "bun:test";
import type { CustomModelEntry, ProviderChatOptions } from "@airin/core";
import { type ProviderJsonRecord, parseJsonRecord } from "../shared";
import { createOpenRouterProvider } from "./index";

function respond(body: ProviderJsonRecord): Response {
  if (body.stream) {
    return new Response(
      `data:${JSON.stringify({
        choices: [{ delta: { content: "ok" }, finish_reason: null, index: 0 }],
        created: 1_700_000_000,
        id: "chunk-1",
        model: "m",
        object: "chat.completion.chunk",
      })}\r\n\r\ndata:[DONE]\r\n\r\n`,
      { headers: { "Content-Type": "text/event-stream" } }
    );
  }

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
    model: "m",
    object: "chat.completion",
    system_fingerprint: null,
  });
}

/** The `reasoning` field of every request each call path sends. */
async function reasoningSent(
  model: string,
  options: {
    customModels?: CustomModelEntry[];
    providerOptions?: ProviderChatOptions;
  } = {}
): Promise<unknown[]> {
  const bodies: ProviderJsonRecord[] = [];

  const provider = createOpenRouterProvider({
    apiKey: "test-key",
    customModels: options.customModels,
    fetcher: async (input: RequestInfo | URL, init?: RequestInit) => {
      const request =
        input instanceof Request ? input : new Request(input, init);

      const body = parseJsonRecord(await request.text());
      bodies.push(body);

      return respond(body);
    },
    model,
  });

  const input = {
    messages: [{ content: "hi", role: "user" as const }],
    providerOptions: options.providerOptions,
    system: "test",
  };

  await provider.generateChat(input);
  await provider.streamChat(input, { onChunk() {} });
  await provider.generateText({ format: "text", prompt: "hi", system: "test" });

  return bodies.map((body) => body.reasoning);
}

const LOW = { effort: "low" };

describe("OpenRouter reasoning request", () => {
  test("asks the free router for low reasoning effort on every call path", async () => {
    expect(await reasoningSent("openrouter/free")).toEqual([LOW, LOW, LOW]);

    // Thinking on does not raise it: the free router is not on the allow list.
    expect(
      await reasoningSent("openrouter/free", {
        providerOptions: { thinking: { effort: "high", enabled: true } },
      })
    ).toEqual([LOW, LOW, LOW]);
  });

  test("sends no reasoning to other models when thinking is off", async () => {
    for (const model of [
      "anthropic/claude-sonnet-4-6",
      "meta-llama/llama-4-maverick",
      "openrouter/auto",
    ]) {
      expect(await reasoningSent(model)).toEqual([
        undefined,
        undefined,
        undefined,
      ]);
    }
  });

  test("a custom model entry that cannot think turns the default off", async () => {
    expect(
      await reasoningSent("openrouter/free", {
        customModels: [{ id: "openrouter/free", supportsThinking: false }],
      })
    ).toEqual([undefined, undefined, undefined]);
  });
});
