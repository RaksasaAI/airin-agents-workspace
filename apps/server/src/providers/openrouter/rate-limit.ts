import { setTimeout as delay } from "node:timers/promises";
import { AirinApiError, PROVIDER_RATE_LIMIT_RETRIED_CODE } from "@airin/core";

/** Waits before each retry when OpenRouter sends no usable Retry-After. */
const RATE_LIMIT_BACKOFF_MS = [1000, 2000] as const;

/** A longer Retry-After is not worth holding the turn for: fail now instead. */
const MAX_RETRY_AFTER_MS = 10_000;

export type RateLimitSleep = (
  ms: number,
  signal?: AbortSignal
) => Promise<void>;

const sleepWithSignal: RateLimitSleep = (ms, signal) =>
  delay(ms, undefined, { signal });

/** Retry-After is either delay-seconds or an HTTP date (RFC 9110 10.2.3). */
export function parseRetryAfterMs(
  value: string | null | undefined,
  now = Date.now()
): number | undefined {
  const trimmed = value?.trim();

  if (!trimmed) {
    return;
  }

  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    return Math.round(Number(trimmed) * 1000);
  }

  const date = Date.parse(trimmed);

  return Number.isNaN(date) ? undefined : Math.max(date - now, 0);
}

/**
 * What a 429 says about the next try. `undefined` for any other error, so it
 * is thrown as is. `retryAfterMs` is what the server asked for, if anything.
 */
export type RateLimitInfo = { retryAfterMs?: number } | undefined;

/**
 * Runs `send` and retries a 429 that came before any output, at most twice.
 * Each wait honors Retry-After, else backs off 1 s then 2 s; a Retry-After
 * over 10 s fails at once. The abort signal cancels a wait. When retries run
 * out the error is tagged so the chat loop does not add one more try.
 */
export async function withRateLimitRetry<T>(
  send: () => Promise<T>,
  options: {
    rateLimit: <ErrorValue>(error: ErrorValue) => RateLimitInfo;
    signal?: AbortSignal;
    sleep?: RateLimitSleep;
  }
): Promise<T> {
  const sleep = options.sleep ?? sleepWithSignal;

  for (let attempt = 0; ; attempt += 1) {
    try {
      return await send();
    } catch (error) {
      const info = options.rateLimit(error);

      if (!(info && error instanceof Error)) {
        throw error;
      }

      const waitMs = info.retryAfterMs ?? RATE_LIMIT_BACKOFF_MS[attempt];

      if (waitMs === undefined || waitMs > MAX_RETRY_AFTER_MS) {
        throw new RateLimitRetriedError(error);
      }

      options.signal?.throwIfAborted();
      await sleep(waitMs, options.signal);
      options.signal?.throwIfAborted();
    }
  }
}

/** Carries the last 429 out of the retry loop once retries ran out. */
export class RateLimitRetriedError extends Error {
  constructor(readonly original: Error) {
    super("Rate limit retries ran out.");
    this.name = "RateLimitRetriedError";
  }
}

/** Tags a formatted provider error so the chat loop skips its own retry. */
export function tagRateLimitRetried(formatted: Error): Error {
  if (!(formatted instanceof AirinApiError)) {
    return formatted;
  }

  return new AirinApiError(
    formatted.message,
    formatted.status,
    formatted.path,
    undefined,
    { code: PROVIDER_RATE_LIMIT_RETRIED_CODE }
  );
}
