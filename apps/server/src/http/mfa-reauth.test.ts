import { expect, test } from "bun:test";
import { createTotpCode } from "../services/mfa-crypto";
import { setupTestConfigDir } from "../test-config-dir";
import { createMinimalHonoApp } from "./test-app-helpers";
import { setupFreshInstallSession } from "./test-session-helpers";

setupTestConfigDir("airin-mfa-reauth-test-");

const BASE = "http://localhost:4310";

/** A signed-in user with an authenticator app enrolled. */
async function enrolledSession() {
  const { app, databaseAdapter } = createMinimalHonoApp();
  const session = await setupFreshInstallSession(app, databaseAdapter);

  const post = (path: string, body?: Record<string, string | boolean>) => {
    const headers = new Headers({ "X-CSRF-Token": session.csrfToken });

    if (body) {
      headers.set("Content-Type", "application/json");
    }

    return app.fetch(
      new Request(`${BASE}${path}`, {
        body: body ? JSON.stringify(body) : undefined,
        headers: session.headers(Object.fromEntries(headers)),
        method: path === "/v1/settings/mfa" ? "PUT" : "POST",
      })
    );
  };

  expect((await post("/v1/settings/mfa", { enabled: true })).status).toBe(200);

  // SAFETY: The test checks this response against the endpoint contract.
  const { secret } = (await (await post("/v1/auth/mfa/totp/start")).json()) as {
    secret: string;
  };

  expect(
    (await post("/v1/auth/mfa/totp/verify", { code: createTotpCode(secret) }))
      .status
  ).toBe(200);

  return { post, secret };
}

test("a session alone cannot replace an enabled authenticator", async () => {
  const { post } = await enrolledSession();

  // A stolen session would swap in a secret it knows.
  expect((await post("/v1/auth/mfa/totp/start")).status).toBe(409);
});

test("adding a passkey needs the authenticator once one is enabled", async () => {
  const { post, secret } = await enrolledSession();

  expect((await post("/v1/auth/mfa/passkey/start")).status).toBe(401);
  expect(
    (await post("/v1/auth/mfa/passkey/start", { mfaCode: "000000" })).status
  ).toBe(401);

  // The current code proves the factor. It is a new 30 s step after the
  // enrollment code, or the same step, which is already used up: retry the
  // next step once.
  let response = await post("/v1/auth/mfa/passkey/start", {
    mfaCode: createTotpCode(secret),
  });

  if (response.status === 401) {
    await Bun.sleep(30_000 - (Date.now() % 30_000) + 50);
    response = await post("/v1/auth/mfa/passkey/start", {
      mfaCode: createTotpCode(secret),
    });
  }

  expect(response.status).toBe(200);
}, 40_000);
