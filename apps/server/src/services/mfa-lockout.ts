import { randomUUID } from "node:crypto";
import { AirinApiError } from "@airin/core";
import type { DatabaseAdapter, StoredMfaFailureState } from "@airin/db";

/** Failures counted together while each comes within this time of the last. */
export const MFA_FAILURE_WINDOW_MS = 15 * 60 * 1000;

/** The failure that locks the account. */
export const MFA_FAILURE_THRESHOLD = 5;

const BASE_LOCK_MS = 60 * 1000;

const MAX_LOCK_MS = 60 * 60 * 1000;

/**
 * Refuses a second-factor attempt on a locked account. Carries the wait so the
 * response can send Retry-After.
 */
export class MfaLockedError extends AirinApiError {
  readonly retryAfterSeconds: number;

  constructor(retryAfterSeconds: number) {
    super("Too many failed verification attempts. Try again later.", 429);
    this.name = "MfaLockedError";
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

function secondsUntil(lockedUntil: string | null, now: number): number {
  if (!lockedUntil) {
    return 0;
  }

  const remaining = Date.parse(lockedUntil) - now;

  return remaining > 0 ? Math.ceil(remaining / 1000) : 0;
}

/**
 * The state after one more failure. The fifth failure within the window locks
 * the account for a minute; every further failure doubles the lock, up to an
 * hour. Fifteen quiet minutes after the last failure, or after its lock ends,
 * start the count again.
 */
export function nextMfaFailureState(
  previous: StoredMfaFailureState | null,
  userId: string,
  now: number
): StoredMfaFailureState {
  // The window runs from the later of the last failure and the end of its
  // lock, so waiting out a long lock does not also wipe the count.
  const lastActive = previous
    ? Math.max(
        Date.parse(previous.lastFailureAt),
        previous.lockedUntil ? Date.parse(previous.lockedUntil) : 0
      )
    : 0;

  const quiet = !previous || now - lastActive > MFA_FAILURE_WINDOW_MS;

  const failureCount = quiet ? 1 : previous.failureCount + 1;
  const extra = failureCount - MFA_FAILURE_THRESHOLD;

  const lockedUntil =
    extra >= 0
      ? new Date(now + Math.min(MAX_LOCK_MS, BASE_LOCK_MS * 2 ** extra))
      : null;

  return {
    failureCount,
    lastFailureAt: new Date(now).toISOString(),
    lockedUntil: lockedUntil ? lockedUntil.toISOString() : null,
    userId,
  };
}

/**
 * Per-account cap on second-factor guessing (TOTP, backup code, passkey),
 * independent of the caller's address: the per-IP rate limit alone lets many
 * addresses guess one account's codes.
 */
export function createMfaLockout(
  databaseAdapter: DatabaseAdapter,
  clock: () => number = Date.now
) {
  return {
    /** Throws MfaLockedError while the account is locked. Call before verifying. */
    async assertNotLocked(userId: string): Promise<void> {
      const state = await databaseAdapter.getMfaFailureState(userId);
      const wait = secondsUntil(state?.lockedUntil ?? null, clock());

      if (wait > 0) {
        throw new MfaLockedError(wait);
      }
    },

    /** Counts a failed attempt; throws MfaLockedError when it locks the account. */
    async recordFailure(userId: string): Promise<void> {
      const now = clock();
      const previous = await databaseAdapter.getMfaFailureState(userId);
      const next = nextMfaFailureState(previous, userId, now);
      await databaseAdapter.saveMfaFailureState(next);

      const wait = secondsUntil(next.lockedUntil, now);

      if (wait === 0) {
        return;
      }

      await databaseAdapter.createAuditEvent({
        action: "auth.mfa.locked",
        actorUserId: userId,
        createdAt: next.lastFailureAt,
        id: `audit_${randomUUID()}`,
        metadata: {
          failureCount: next.failureCount,
          lockedUntil: next.lockedUntil,
        },
        orgId: null,
        requestId: null,
        resourceId: userId,
        resourceType: "user",
      });

      throw new MfaLockedError(wait);
    },

    /** A verified second factor clears the count. */
    async recordSuccess(userId: string): Promise<void> {
      await databaseAdapter.deleteMfaFailureState(userId);
    },
  };
}

export type MfaLockout = ReturnType<typeof createMfaLockout>;
