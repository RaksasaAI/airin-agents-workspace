import { afterEach, describe, expect, test } from "bun:test";
import { AirinApiError } from "@airin/core/api-error";
import { friendlyError, isCodeLike } from "@/lib/friendly-error";
import { setCurrentLocale } from "@/lib/i18n";

function apiError(message: string, status: number, code?: string) {
  return new AirinApiError(message, status, undefined, undefined, { code });
}

describe("friendlyError", () => {
  test("maps plugin host codes sent as the message", () => {
    expect(friendlyError(apiError("digest_mismatch", 400))).toBe(
      "The plugin package failed its safety check. Download it again from a trusted source."
    );
    expect(friendlyError(apiError("package_unavailable", 404))).toBe(
      "This plugin package is no longer available."
    );
  });

  test("maps the code field before the message", () => {
    expect(friendlyError(apiError("Whatever text", 409, "in_use"))).toBe(
      "This plugin is still in use. Stop using it first, then try again."
    );
  });

  test("maps known server messages, ignoring case and final period", () => {
    expect(friendlyError(apiError("Session not found", 404))).toBe(
      "This chat doesn't exist anymore. It may have been deleted."
    );
    expect(friendlyError(apiError("Invalid credentials", 401))).toBe(
      "Incorrect email or password."
    );
    expect(friendlyError(apiError("Invalid session request.", 400))).toBe(
      "Some details are missing or invalid. Check the form and try again."
    );
  });

  test("falls back to friendly status text", () => {
    expect(friendlyError(apiError("Request failed (422).", 422))).toBe(
      "We couldn't process this request. Check the details and try again."
    );
    expect(friendlyError(apiError("", 401))).toBe(
      "Your session has expired. Please sign in again."
    );
    expect(friendlyError(apiError("Authentication required.", 401))).toBe(
      "Your session has expired. Please sign in again."
    );
    expect(friendlyError(apiError("weird_code", 403))).toBe(
      "You don't have permission to do this. Ask an admin for access."
    );
    expect(friendlyError(apiError("TypeError: x is undefined", 500))).toBe(
      "The server ran into a problem. Try again in a moment."
    );
    expect(friendlyError(apiError("upstream_dead", 503))).toBe(
      "The service is temporarily unavailable. Try again in a moment."
    );
    expect(friendlyError(apiError("Too many requests", 429))).toBe(
      "Too many attempts. Wait a moment and try again."
    );
  });

  test("keeps plain human sentences", () => {
    expect(friendlyError(apiError("Enter a name for this agent.", 400))).toBe(
      "Enter a name for this agent."
    );
    expect(friendlyError(new Error('Could not open "my_file.png".'))).toBe(
      'Could not open "my_file.png".'
    );
  });

  test("names the field of a validation error", () => {
    const dump = JSON.stringify([
      { code: "invalid_type", message: "Required", path: ["displayName"] },
    ]);

    expect(friendlyError(apiError(dump, 400))).toBe(
      'Check the "display name" field and try again.'
    );
    expect(friendlyError(apiError("profileId is required.", 400))).toBe(
      'Check the "profile id" field and try again.'
    );
  });

  test("maps network and unknown errors", () => {
    expect(friendlyError(new TypeError("Failed to fetch"))).toBe(
      "We can't reach the server. Check your internet connection and try again."
    );
    expect(
      friendlyError(new Error("Cannot read properties of undefined"))
    ).toBe("Something went wrong. Try again.");
    expect(friendlyError(42)).toBe("Something went wrong. Try again.");
  });

  test("speaks Indonesian when the locale is id", () => {
    setCurrentLocale("id");

    expect(friendlyError(apiError("Not found", 404))).toBe(
      "Data yang Anda cari tidak ditemukan. Mungkin sudah dihapus."
    );
    expect(friendlyError(apiError("invalid_package", 400))).toBe(
      "Paket plugin ini rusak atau bukan plugin yang valid."
    );
    expect(
      friendlyError(apiError("Organization service not configured", 500))
    ).toBe(
      "Fitur ini belum disiapkan di server. Minta admin untuk mengaturnya."
    );
  });
});

describe("friendlyError server messages", () => {
  afterEach(() => {
    setCurrentLocale("en");
  });

  test("translates plain server sentences that were passing through", () => {
    setCurrentLocale("id");

    expect(
      friendlyError(
        apiError("A response is already in progress for this session.", 409)
      )
    ).toBe("Agen masih membalas. Tunggu sampai selesai, lalu coba lagi.");
    expect(
      friendlyError(apiError("Telegram rejected the bot token.", 400))
    ).toBe("Token bot ditolak. Periksa token lalu coba lagi.");
    expect(
      friendlyError(
        apiError("Password reset token is invalid or has expired.", 400)
      )
    ).toBe(
      "Link reset kata sandi ini tidak valid atau sudah kedaluwarsa. Minta link baru."
    );
  });

  test("fills captured values into the message", () => {
    setCurrentLocale("id");

    expect(
      friendlyError(
        apiError(
          "Company vault is full (500 notes). Archive or delete notes first.",
          409
        )
      )
    ).toBe(
      "Company Vault sudah penuh (500 catatan). Arsipkan atau hapus catatan terlebih dahulu."
    );
    expect(
      friendlyError(
        apiError(
          'MCP server "GitHub" needs sign-in. Connect it on the MCP page.',
          400
        )
      )
    ).toBe("Server MCP “GitHub” meminta Anda masuk. Hubungkan di halaman MCP.");
  });

  test("explains tenant refusals that name environment variables", () => {
    expect(
      friendlyError(
        apiError(
          "The bash tool is turned off on this server (AIRIN_TENANT_BASH=0).",
          403
        )
      )
    ).toBe("Shell commands are turned off on this server.");
  });

  test("reads provider request dumps as a plain sentence", () => {
    expect(
      friendlyError(
        apiError(
          "OpenAI request failed (429 insufficient_quota): You exceeded your current quota.",
          502
        )
      )
    ).toBe(
      "The AI provider account is out of credit or quota. Top up the account, or switch to another model."
    );
    expect(
      friendlyError(
        apiError("Anthropic request failed (529 overloaded): Overloaded", 502)
      )
    ).toBe(
      "The AI provider is busy or unavailable. Try again in a moment, or switch to another model."
    );
  });
});

describe("isCodeLike", () => {
  test("flags developer text", () => {
    expect(isCodeLike('{"error":"x"}')).toBe(true);
    expect(isCodeLike("Error: boom\n    at run (file.ts:1:2)")).toBe(true);
    expect(isCodeLike("connect ECONNREFUSED 127.0.0.1:443")).toBe(true);
    expect(isCodeLike("HTTP 502 from provider")).toBe(true);
    expect(isCodeLike("x".repeat(400))).toBe(true);
  });

  test("accepts plain sentences", () => {
    expect(isCodeLike("Choose a model for this agent.")).toBe(false);
    expect(isCodeLike("Connect WhatsApp first.")).toBe(false);
  });
});
