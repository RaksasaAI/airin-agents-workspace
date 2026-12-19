import { describe, expect, mock, test } from "bun:test";
import { AirinApiError, PROVIDER_RATE_LIMIT_RETRIED_CODE } from "@airin/core";
import { asTestFetch } from "../test-helpers";
import { createOpenRouterProvider } from "./index";
import { parseRetryAfterMs } from "./rate-limit";

const RATE_LIMITED_BODY = JSON.stringify({
  error: { code: 429, message: "Rate limit exceeded: free-models-per-min" },
});

function rateLimited(headers: Record<string, string> = {}): Response {
  return new Response(RATE_LIMITED_BODY, {
    headers: { "Content-Type": "application/json", ...headers },
    status: 429,
  });
}

function streamed(text: string): Response {
  return new Response(
    `data:${JSON.stringify({
      choices: [{ delta: { content: text }, finish_reason: null, index: 0 }],
      created: 1_700_000_000,
      id: "chunk-1",
      model: "openrouter/free",
      object: "chat.completion.chunk",
    })}\r\n\r\ndata:[DONE]\r\n\r\n`,
    { headers: { "Content-Type": "text/event-stream" } }
  );
}

function completed(text: string): Response {
  return new Response(
    JSON.stringify({
      choices: [
        {
          finish_reason: "stop",
          index: 0,
          message: { content: text, role: "assistant" },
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

function setup(responses: Array<() => Response>) {
  const waits: number[] = [];
  let index = 0;

  const fetchMock = mock(async () => {
    const next = responses[Math.min(index, responses.length - 1)];
    index += 1;

    return next!();
  });

  const provider = createOpenRouterProvider({
    apiKey: "test-key",
    fetcher: asTestFetch(fetchMock),
    model: "openrouter/free",
    sleep: async (ms) => {
      waits.push(ms);
    },
  });

  return { fetchMock, provider, waits };
}

const INPUT = {
  messages: [{ content: "hi", role: "user" as const }],
  system: "test",
};

describe("parseRetryAfterMs", () => {
  test("reads delta-seconds and HTTP dates, ignores anything else", () => {
    const now = Date.parse("2026-12-19T10:00:00Z");

    expect(parseRetryAfterMs("3", now)).toBe(3000);
    expect(parseRetryAfterMs("0.5", now)).toBe(500);
    expect(parseRetryAfterMs("Sat, 19 Dec 2026 10:00:04 GMT", now)).toBe(4000);
    expect(parseRetryAfterMs("Sat, 19 Dec 2026 09:59:00 GMT", now)).toBe(0);
    expect(parseRetryAfterMs("soon", now)).toBeUndefined();
    expect(parseRetryAfterMs(null, now)).toBeUndefined();
  });
});

describe("OpenRouter 429 retry", () => {
  test("waits for Retry-After before trying the stream again", async () => {
    const { fetchMock, provider, waits } = setup([
      () => rateLimited({ "Retry-After": "3" }),
      () => streamed("recovered"),
    ]);

    const result = await provider.streamChat(INPUT, { onChunk() {} });

    expect(result.content).toBe("recovered");
    expect(waits).toEqual([3000]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test("backs off 1 s then 2 s, then fails without a chat-loop retry", async () => {
    const { fetchMock, provider, waits } = setup([() => rateLimited()]);

    const error = await provider
      .streamChat(INPUT, { onChunk() {} })
      .catch((cause: unknown) => cause);

    expect(waits).toEqual([1000, 2000]);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(error).toBeInstanceOf(AirinApiError);
    expect(error).toMatchObject({
      code: PROVIDER_RATE_LIMIT_RETRIED_CODE,
      status: 502,
    });
  });

  test("fails at once when Retry-After is longer than the turn should wait", async () => {
    const { fetchMock, provider, waits } = setup([
      () => rateLimited({ "Retry-After": "60" }),
    ]);

    await expect(
      provider.streamChat(INPUT, { onChunk() {} })
    ).rejects.toMatchObject({ code: PROVIDER_RATE_LIMIT_RETRIED_CODE });
    expect(waits).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("retries a rate-limited generateChat the same way", async () => {
    const { fetchMock, provider, waits } = setup([
      () => rateLimited(),
      () => completed("Answer"),
    ]);

    const result = await provider.generateChat(INPUT);

    expect(result.content).toBe("Answer");
    expect(waits).toEqual([1000]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test("an abort cancels the backoff wait", async () => {
    const controller = new AbortController();
    const fetchMock = mock(async () => rateLimited({ "Retry-After": "5" }));

    const provider = createOpenRouterProvider({
      apiKey: "test-key",
      fetcher: asTestFetch(fetchMock),
      model: "openrouter/free",
    });

    const promise = provider.streamChat(
      { ...INPUT, signal: controller.signal },
      { onChunk() {} }
    );

    setTimeout(() => controller.abort(), 20);

    const started = Date.now();

    await expect(promise).rejects.toMatchObject({ name: "AbortError" });
    expect(Date.now() - started).toBeLessThan(1000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
