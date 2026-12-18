import { expect, test } from "bun:test";
import { createInMemoryDatabaseAdapter } from "@airin/db";
import { createMfaLockout, MFA_FAILURE_THRESHOLD } from "./mfa-lockout";

test("concurrent wrong codes are all counted", async () => {
  const databaseAdapter = createInMemoryDatabaseAdapter();
  const now = new Date().toISOString();

  await databaseAdapter.createUser({
    createdAt: now,
    email: "burst@example.com",
    id: "user_burst",
    mfaEnabled: true,
    mfaTotpSecretEnc: "enc",
    passwordHash: "hash",
    updatedAt: now,
  });

  const lockout = createMfaLockout(databaseAdapter);
  const attempts = MFA_FAILURE_THRESHOLD * 2;

  // Fired together: each failure must see the one before it, so the burst
  // locks the account instead of every attempt reading the same count.
  await Promise.allSettled(
    Array.from({ length: attempts }, () => lockout.recordFailure("user_burst"))
  );

  const state = await databaseAdapter.getMfaFailureState("user_burst");

  expect(state?.failureCount).toBe(attempts);
  expect(state?.lockedUntil).not.toBeNull();
});
