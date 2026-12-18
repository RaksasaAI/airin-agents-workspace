import { expect, test } from "bun:test";
import { createTotpCode } from "../services/mfa-crypto";
import { setupTestConfigDir } from "../test-config-dir";
import { createMinimalHonoApp } from "./test-app-helpers";
import {
  loginPlatformAdminSession,
  setupFreshInstallSession,
  type TestBrowserSession,
} from "./test-session-helpers";

setupTestConfigDir("airin-mfa-lockout-test-");

// The per-IP limit would answer 429 first; this file tests the per-account one.
process.env.AIRIN_RATE_LIMIT_AUTH_MAX = "1000";

const BASE = "http://localhost:4310";

const WRONG = "000000";

type App = ReturnType<typeof createMinimalHonoApp>["app"];

function poster(app: App, session: TestBrowserSession) {
  return (path: string, body?: Record<string, string | boolean>) =>
    app.fetch(
      new Request(`${BASE}${path}`, {
        body: body ? JSON.stringify(body) : undefined,
        headers: session.headers({
          "Content-Type": "application/json",
          "X-CSRF-Token": session.csrfToken,
        }),
        method: path === "/v1/settings/mfa" ? "PUT" : "POST",
      })
    );
}

/** Enrolls an authenticator; returns its secret and the backup codes. */
async function enroll(app: App, session: TestBrowserSession) {
  const post = poster(app, session);

  // SAFETY: The test checks this response against the endpoint contract.
  const { secret } = (await (await post("/v1/auth/mfa/totp/start")).json()) as {
    secret: string;
  };

  const verified = await post("/v1/auth/mfa/totp/verify", {
    code: createTotpCode(secret),
  });

  expect(verified.status).toBe(200);

  // SAFETY: The test checks this response against the endpoint contract.
  const { backupCodes } = (await verified.json()) as { backupCodes: string[] };

  return { backupCodes, post, secret };
}

async function setup() {
  const { app, authService, databaseAdapter } = createMinimalHonoApp();
  const adminSession = await setupFreshInstallSession(app, databaseAdapter);
  const admin = poster(app, adminSession);

  expect((await admin("/v1/settings/mfa", { enabled: true })).status).toBe(200);

  const otherSession = await loginPlatformAdminSession(
    app,
    authService,
    databaseAdapter,
    "other@example.com"
  );

  const a = await enroll(app, adminSession);
  await enroll(app, otherSession);

  const login = (email: string, extra: Record<string, string>) =>
    app.fetch(
      new Request(`${BASE}/v1/auth/login`, {
        body: JSON.stringify({ email, password: "password123", ...extra }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      })
    );

  return { a, databaseAdapter, login };
}

test("five wrong codes lock the account; a right code is refused while locked", async () => {
  const { a, login } = await setup();

  for (let attempt = 1; attempt <= 4; attempt += 1) {
    const response = await login("admin@example.com", { mfaCode: WRONG });

    expect(response.status).toBe(401);
  }

  const fifth = await login("admin@example.com", { mfaCode: WRONG });

  expect(fifth.status).toBe(429);
  expect(Number(fifth.headers.get("Retry-After"))).toBeGreaterThan(0);

  const right = await login("admin@example.com", {
    backupCode: a.backupCodes[0] ?? "",
  });

  expect(right.status).toBe(429);
  expect(Number(right.headers.get("Retry-After"))).toBeGreaterThan(0);

  // Re-auth for a sensitive change is locked too, even with the right code.
  const reauth = await a.post("/v1/auth/mfa/passkey/start", {
    mfaCode: createTotpCode(a.secret),
  });

  expect(reauth.status).toBe(429);
});

test("another account is not affected by the lock", async () => {
  const { login } = await setup();

  for (let attempt = 1; attempt <= 5; attempt += 1) {
    await login("admin@example.com", { mfaCode: WRONG });
  }

  const other = await login("other@example.com", { mfaCode: WRONG });

  expect(other.status).toBe(401);
});

test("a right code after the lock ends clears the count", async () => {
  const { a, databaseAdapter, login } = await setup();

  for (let attempt = 1; attempt <= 5; attempt += 1) {
    await login("admin@example.com", { mfaCode: WRONG });
  }

  const user = await databaseAdapter.getUserByEmail("admin@example.com");
  const state = user ? await databaseAdapter.getMfaFailureState(user.id) : null;

  expect(state?.failureCount).toBe(5);

  // Let the lock run out.
  if (user && state) {
    await databaseAdapter.saveMfaFailureState({
      ...state,
      lockedUntil: new Date(Date.now() - 1000).toISOString(),
    });
  }

  const right = await login("admin@example.com", {
    backupCode: a.backupCodes[0] ?? "",
  });

  expect(right.status).toBe(200);
  expect(
    user ? await databaseAdapter.getMfaFailureState(user.id) : 1
  ).toBeNull();
});
