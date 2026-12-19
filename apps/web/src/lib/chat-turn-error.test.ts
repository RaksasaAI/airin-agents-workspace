import { afterEach, describe, expect, test } from "bun:test";
import { AirinClient } from "@airin/client";
import { failedTurnText, turnErrorDetail } from "@/lib/chat-turn-error";
import { setCurrentLocale } from "@/lib/i18n";

/** A session stream that fails mid-turn with one SSE `error` event. */
function failingStreamClient(error: string): AirinClient {
  const body = [
    `data: ${JSON.stringify({ delta: "Hal", type: "text_delta" })}`,
    "",
    `data: ${JSON.stringify({ error, type: "error" })}`,
    "",
    "",
  ].join("\n");

  return new AirinClient({
    baseUrl: "http://airin.test",
    fetch: () =>
      Promise.resolve(
        new Response(body, {
          headers: { "Content-Type": "text/event-stream" },
          status: 200,
        })
      ),
  });
}

async function streamFailure(error: string): Promise<string> {
  try {
    await failingStreamClient(error).subscribeSessionStream("s1", () => {
      // Text deltas are not under test.
    });
  } catch (caught) {
    return turnErrorDetail(caught);
  }

  throw new Error("The stream did not fail.");
}

describe("failed chat turn text", () => {
  afterEach(() => {
    setCurrentLocale("en");
  });

  test("keeps the provider error for details and summarizes it", async () => {
    const raw =
      "OpenAI request failed (429 rate_limit_exceeded): Rate limit reached for gpt-5 on tokens per min.";

    const detail = await streamFailure(raw);

    expect(detail).toBe(raw);
    expect(failedTurnText(detail)).toEqual({
      detail: raw,
      summary:
        "The AI provider is limiting requests right now. Wait a moment, then try again.",
    });
  });

  test("summarizes provider failures in Indonesian", async () => {
    setCurrentLocale("id");

    const contextError = await streamFailure(
      "Anthropic request failed (400 invalid_request_error): prompt is too long: 210000 tokens > 200000 maximum"
    );

    expect(failedTurnText(contextError).summary).toBe(
      "Chat ini terlalu panjang untuk model ini. Mulai chat baru, atau ganti ke model dengan konteks yang lebih besar."
    );
    expect(
      failedTurnText(
        "Chat timed out after 300s waiting for the provider. Try another model or check provider settings."
      ).summary
    ).toBe(
      "Penyedia AI terlalu lama merespons. Coba lagi, atau ganti ke model lain."
    );
    expect(
      failedTurnText(
        "OpenAI request failed (401 invalid_request_error): Incorrect API key provided: sk-abc."
      ).summary
    ).toBe(
      "Penyedia AI menolak API key. Periksa key di Pengaturan → Penyedia AI."
    );
    expect(
      failedTurnText(
        "OpenRouter request failed (404): The model `foo/bar` does not exist or you do not have access to it."
      ).summary
    ).toBe("Model yang dipilih tidak tersedia. Pilih model lain.");
  });

  test("translates mapped server messages and hides duplicate details", () => {
    setCurrentLocale("id");

    expect(failedTurnText("Monthly LLM quota reached.").detail).toBe(
      "Monthly LLM quota reached."
    );
    expect(failedTurnText("Turn cancelled.").summary).toBe(
      "Balasan dihentikan."
    );
    expect(failedTurnText("The agent stopped for another reason.")).toEqual({
      detail: null,
      summary: "The agent stopped for another reason.",
    });
  });

  test("falls back to the reply-stopped sentence for unknown code", () => {
    expect(failedTurnText("TypeError: x is undefined").summary).toBe(
      "Something went wrong while writing the reply. Retry, or switch to another model."
    );
  });
});
