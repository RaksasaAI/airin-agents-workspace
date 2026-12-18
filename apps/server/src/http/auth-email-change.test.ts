import { describe, expect, test } from "bun:test";
import { createInMemoryDatabaseAdapter } from "@airin/db";
import { AuthService } from "../services/auth-service";
import { OrgService } from "../services/org-service";
import { setupTestConfigDir } from "../test-config-dir";
import { isPublicRouteRequest } from "./public-routes";
import { createMinimalHonoApp } from "./test-app-helpers";
import { browserSessionFromResponse } from "./test-session-helpers";

setupTestConfigDir("airin-auth-email-change-test-");

type TestApp = ReturnType<typeof createMinimalHonoApp>["app"];

function login(app: TestApp, email: string) {
  return app.fetch(
    new Request("http://localhost:4310/v1/auth/login", {
      body: JSON.stringify({ email, password: "password123" }),
      headers: { "Content-Type": "application/json" },
      method: "POST",
    })
  );
}

describe("email change routes (M-07)", () => {
  test("the confirm route is public", () => {
    expect(isPublicRouteRequest("POST", "/v1/auth/email-change/complete")).toBe(
      true
    );
  });

  test("PATCH /v1/auth/me keeps the address until the emailed link is used", async () => {
    const sent: { to: string; text: string }[] = [];
    const databaseAdapter = createInMemoryDatabaseAdapter();
    const authService = new AuthService();

    const orgService = new OrgService(
      databaseAdapter,
      authService,
      {
        send(input) {
          sent.push({ text: input.text, to: input.to });

          return Promise.resolve({ ok: true });
        },
      },
      () => "https://airin.example.com"
    );

    const { app } = createMinimalHonoApp({
      authService,
      databaseAdapter,
      orgService,
    });

    await orgService.bootstrapInitialSetup({
      admin: {
        email: "admin@acme.com",
        name: "Acme Admin",
        passwordHash: await authService.hashPassword("password123"),
        phone: "",
      },
      organization: { name: "Acme", slug: "acme-email-change-route" },
    });

    const session = browserSessionFromResponse(
      await login(app, "admin@acme.com")
    );

    const patched = await app.fetch(
      new Request("http://localhost:4310/v1/auth/me", {
        body: JSON.stringify({
          currentPassword: "password123",
          email: "new@acme.com",
        }),
        headers: session.headers({ "X-CSRF-Token": session.csrfToken }),
        method: "PATCH",
      })
    );

    expect(patched.status).toBe(200);
    expect(await patched.json()).toMatchObject({
      email: "admin@acme.com",
      pendingEmail: "new@acme.com",
    });

    const token = decodeURIComponent(
      sent
        .find((mail) => mail.to === "new@acme.com")
        ?.text.match(/token=([^\s]+)/)?.[1] ?? ""
    );

    const confirm = () =>
      app.fetch(
        new Request("http://localhost:4310/v1/auth/email-change/complete", {
          body: JSON.stringify({ token }),
          headers: { "Content-Type": "application/json" },
          method: "POST",
        })
      );

    expect((await confirm()).status).toBe(200);
    expect((await confirm()).status).toBe(400);

    const staleMe = await app.fetch(
      new Request("http://localhost:4310/v1/auth/me", {
        headers: session.headers(),
      })
    );

    expect(staleMe.status).toBe(401);
    expect((await login(app, "new@acme.com")).status).toBe(200);
    expect((await login(app, "admin@acme.com")).status).toBe(401);
  });
});
