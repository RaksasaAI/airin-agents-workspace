import { expect, test } from "bun:test";
import type { StoredMfaFailureState } from "@airin/db";
import { nextMfaFailureState } from "./mfa-lockout";

const T0 = Date.parse("2026-12-18T00:00:00.000Z");

function failTimes(count: number, start = T0, gapMs = 1000) {
  let state: StoredMfaFailureState | null = null;

  for (let index = 0; index < count; index += 1) {
    state = nextMfaFailureState(state, "user_a", start + index * gapMs);
  }

  return state;
}

function lockSeconds(state: StoredMfaFailureState | null) {
  if (!state?.lockedUntil) {
    return 0;
  }

  return (
    (Date.parse(state.lockedUntil) - Date.parse(state.lastFailureAt)) / 1000
  );
}

test("four failures do not lock, the fifth locks for a minute", () => {
  expect(lockSeconds(failTimes(4))).toBe(0);
  expect(lockSeconds(failTimes(5))).toBe(60);
});

test("each further failure doubles the lock, up to an hour", () => {
  expect(lockSeconds(failTimes(6))).toBe(120);
  expect(lockSeconds(failTimes(7))).toBe(240);
  expect(lockSeconds(failTimes(11))).toBe(3600);
  expect(lockSeconds(failTimes(20))).toBe(3600);
});

test("a quiet window starts the count again", () => {
  const four = failTimes(4);
  const later = nextMfaFailureState(four, "user_a", T0 + 16 * 60 * 1000);

  expect(later.failureCount).toBe(1);
  expect(later.lockedUntil).toBeNull();
});

test("a failure right after a lock ends keeps counting", () => {
  // Locked for an hour at the 11th failure; the next one, just after it
  // ends, is the 12th and locks again for the full hour.
  const locked = failTimes(11);
  const after = nextMfaFailureState(locked, "user_a", T0 + 10_000 + 3_601_000);

  expect(after.failureCount).toBe(12);
  expect(lockSeconds(after)).toBe(3600);
});
