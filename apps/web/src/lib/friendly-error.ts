import { AirinApiError, fallbackApiErrorMessage } from "@airin/core/api-error";
import { z } from "zod";
import { ERROR_CODE_KEYS, SERVER_MESSAGE_KEYS } from "@/lib/friendly-error-map";
import {
  MESSAGE_PATTERNS,
  PROVIDER_FAILURE,
  PROVIDER_RULES,
} from "@/lib/friendly-error-patterns";
import { type MessageKey, t } from "@/lib/i18n";

/**
 * Text a member can read for any thrown value. API errors go through known
 * codes and server messages first; code-like text (snake_case, JSON, stack
 * traces, HTTP phrases, provider dumps) is never shown and falls back to a
 * plain sentence for the HTTP status.
 */
export function friendlyError<ErrorValue>(error: ErrorValue): string {
  if (error instanceof AirinApiError) {
    return friendlyApiMessage(error.message, error.status, error.code);
  }

  if (error instanceof Error) {
    return friendlyLocalMessage(error);
  }

  const text = z.string().safeParse(error);

  if (text.success && text.data.trim()) {
    return (
      knownMessage(text.data.trim()) ??
      friendlyText(text.data, t("errors.generic"))
    );
  }

  return t("errors.generic");
}

/**
 * Friendly text for the raw error of a failed chat turn (an SSE `error` event
 * or a failed send). Provider failures (rate limit, quota, API key, context
 * length, model, timeouts, network) read as plain sentences; anything else
 * unknown and code-like becomes `fallback`.
 */
export function friendlyTurnError(text: string, fallback: string): string {
  const message = text.trim();

  if (!message) {
    return fallback;
  }

  return (
    knownMessage(message) ??
    providerMessage(message) ??
    friendlyText(message, fallback)
  );
}

/** Friendly text for an API error message, its HTTP status and optional code. */
function friendlyApiMessage(
  message: string,
  status: number,
  code?: string
): string {
  const codeKey = code ? ERROR_CODE_KEYS.get(code) : undefined;

  if (codeKey) {
    return t(codeKey);
  }

  const text = message.trim();

  if (!text || text === fallbackApiErrorMessage(status)) {
    return statusFallback(status);
  }

  const known = knownMessage(text);

  if (known) {
    return known;
  }

  if (PROVIDER_FAILURE.test(text)) {
    return providerMessage(text) ?? statusFallback(status);
  }

  const field = validationField(text);

  if (field) {
    return t("errors.validation.field", { field });
  }

  if (NOT_CONFIGURED.test(text)) {
    return t("errors.notConfigured");
  }

  if (NOT_FOUND.test(text)) {
    return t("errors.status.404");
  }

  return friendlyText(text, statusFallback(status));
}

function friendlyLocalMessage(error: Error): string {
  const message = error.message.trim();

  if (NETWORK_MESSAGES.has(message) || /\bECONNREFUSED\b/.test(message)) {
    return t("errors.network");
  }

  if (error.name === "TimeoutError") {
    return t("errors.timeout");
  }

  if (message.includes("socket connection was closed unexpectedly")) {
    return t("errors.streamClosed");
  }

  return knownMessage(message) ?? friendlyText(message, t("errors.generic"));
}

/** Keeps a plain sentence, replaces anything that reads like code. */
function friendlyText(text: string, fallback: string): string {
  const trimmed = text.trim();

  if (!trimmed) {
    return fallback;
  }

  if (isCodeLike(trimmed)) {
    return providerMessage(trimmed) ?? fallback;
  }

  return trimmed;
}

/** Translated text for a known server message, code or message pattern. */
function knownMessage(text: string): string | undefined {
  const normalized = text
    .trim()
    .replace(/\s+/g, " ")
    .replace(/\.+$/, "")
    .toLowerCase();

  const key = SERVER_MESSAGE_KEYS.get(normalized) ?? ERROR_CODE_KEYS.get(text);

  if (key) {
    return t(key);
  }

  for (const [pattern, patternKey] of MESSAGE_PATTERNS) {
    const match = pattern.exec(text.trim());

    if (match) {
      return t(patternKey, match.groups);
    }
  }

  return undefined;
}

/** Plain sentence for an AI provider failure, when the text names one. */
function providerMessage(text: string): string | undefined {
  const rule = PROVIDER_RULES.find(([pattern]) => pattern.test(text));

  return rule ? t(rule[1]) : undefined;
}

function statusFallback(status: number): string {
  const key = STATUS_KEYS.get(status);

  if (key) {
    return t(key);
  }

  if (status >= 500) {
    return t("errors.status.server");
  }

  if (status >= 400) {
    return t("errors.status.other");
  }

  return t("errors.generic");
}

const STATUS_KEYS = new Map<number, MessageKey>([
  [400, "errors.status.400"],
  [401, "errors.status.401"],
  [403, "errors.status.403"],
  [404, "errors.status.404"],
  [409, "errors.status.409"],
  [413, "errors.status.413"],
  [415, "errors.status.415"],
  [422, "errors.status.422"],
  [429, "errors.status.429"],
  [502, "errors.status.unavailable"],
  [503, "errors.status.unavailable"],
  [504, "errors.status.unavailable"],
]);

const NETWORK_MESSAGES = new Set([
  "Failed to fetch",
  "NetworkError when attempting to fetch resource.",
  "Load failed",
  "fetch failed",
]);

const NOT_CONFIGURED = /^[\w\s-]+ (?:is )?not configured\.?$/i;

const NOT_FOUND = /^[\w\s'-]+ not found\.?$/i;

const MAX_READABLE_LENGTH = 280;

const CODE_PATTERNS: readonly RegExp[] = [
  // Template or object syntax.
  /[{}<>]|=>|\[object Object\]/,
  // Stack traces and thrown error class names.
  /\n\s*at\s/,
  /\bat\s+\S+:\d+:\d+/,
  /^\w*(?:Error|Exception):/,
  /\b[A-Z][A-Za-z]*(?:Error|Exception)\b/,
  // snake_case, SCREAMING_CASE, camelCase identifiers and errno codes.
  /\b[a-z][a-z0-9]*_[a-z0-9_]+\b/,
  /\b[A-Z][A-Z0-9]*_[A-Z0-9_]+\b/,
  /\b[a-z]{2,}[A-Z][a-z]\w*\b/,
  /\bE(?:CONN\w+|NOENT|PERM|ACCES|IO|PIPE|TIMEDOUT|NOTFOUND|ADDRINUSE)\b/,
  /\w\(\)/,
  /\b(?:undefined|null|NaN)\b/,
  // HTTP status phrases.
  /\bHTTP\/?\s?\d/i,
  /\bstatus(?: code)?:?\s*\d{3}\b/i,
  /\(\d{3}\)/,
  /^\d{3}\b/,
  /\b(?:Bad Request|Unauthorized|Internal Server Error|Unprocessable Entity|Bad Gateway|Gateway Timeout|Service Unavailable)\b/i,
];

/** True when text is meant for developers, not for the people using the app. */
export function isCodeLike(text: string): boolean {
  if (text.length > MAX_READABLE_LENGTH) {
    return true;
  }

  if (/^[[{]/.test(text.trim())) {
    return true;
  }

  // A quoted name (a file, an app) may hold underscores or capitals.
  const unquoted = text.replace(QUOTED, '""');

  return CODE_PATTERNS.some((pattern) => pattern.test(unquoted));
}

const QUOTED = /"[^"\n]*"|“[^”]*”|(?<!\w)'[^'\n]*'(?!\w)/g;

const ValidationIssuesSchema = z
  .array(
    z.object({
      path: z.array(z.union([z.string(), z.number()])),
    })
  )
  .min(1);

const FIELD_SENTENCE =
  /^([a-z][A-Za-z0-9]*(?:_[a-z0-9]+)*) (?:is required|must be|is invalid|is too long)/;

/** The field a validation error names, in words, or null when none is named. */
function validationField(text: string): string | null {
  if (text.startsWith("[")) {
    try {
      const issues = ValidationIssuesSchema.safeParse(JSON.parse(text));

      // Array indexes in the path are not field names.
      const segment = issues.success
        ? issues.data[0]?.path
            .map(String)
            .findLast((part) => !/^\d+$/.test(part))
        : undefined;

      return segment ? humanizeField(segment) : null;
    } catch {
      return null;
    }
  }

  const pretty = /→ at ([\w.]+)/.exec(text)?.[1];

  if (pretty) {
    return humanizeField(pretty.split(".").at(-1) ?? pretty);
  }

  const sentence = FIELD_SENTENCE.exec(text)?.[1];

  if (sentence && isCodeLike(sentence)) {
    return humanizeField(sentence);
  }

  return null;
}

function humanizeField(name: string): string {
  return name
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim()
    .toLowerCase();
}
