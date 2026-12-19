import { describe, expect, test } from "bun:test";
import { createInMemoryDatabaseAdapter } from "@airin/db";
import { AuthService } from "../services/auth-service";
import { OrgService } from "../services/org-service";
import { setupTestConfigDir } from "../test-config-dir";
import { createHonoApp } from "./app";
import { setupFreshInstallSession } from "./test-session-helpers";

setupTestConfigDir("airin-http-cli-channel-test-");

describe("POST /v1/sessions channel", () => {
  test("a browser session may not open a cli chat, whose bash skips the tenant sandbox", async () => {
    const databaseAdapter = createInMemoryDatabaseAdapter();
    const authService = new AuthService();
    const channels: string[] = [];

    const app = createHonoApp({
      // SAFETY: The session routes call only these agent methods here.
      agent: {
        assertSessionProfileAccess: async () => {},
        createSession: async (_orgId: string, channel: string) => {
          channels.push(channel);

          return "session_1";
        },
        getProfile: async () => ({ profile: { id: "default" } }),
        listProfiles: async () => ({ profiles: [{ id: "default" }] }),
        providerConfigured: true,
      } as never,
      authService,
      // SAFETY: Not reached by the session routes under test.
      automationService: {} as never,
      databaseAdapter,
      // SAFETY: Not reached by the session routes under test.
      mcpService: {} as never,
      orgService: new OrgService(databaseAdapter, authService),
      // SAFETY: Not reached by the session routes under test.
      systemStatus: { getStatus: async () => ({ ok: true }) } as never,
      webDistDir: null,
      // SAFETY: Not reached by the session routes under test.
      workerManager: {} as never,
    });

    const session = await setupFreshInstallSession(app, databaseAdapter);

    const create = (channel: string) =>
      app.fetch(
        new Request("http://localhost/v1/sessions", {
          body: JSON.stringify({ channel, profileId: "default" }),
          headers: session.headers({ "X-CSRF-Token": session.csrfToken }),
          method: "POST",
        })
      );

    expect((await create("cli")).status).toBe(403);
    expect((await create("web")).status).toBe(201);
    expect(channels).toEqual(["web"]);
  });
});
