import { describe, expect, test } from "bun:test";
import { createInMemoryDatabaseAdapter } from "@airin/db";
import { AuthService } from "../../services/auth-service";
import { OrgService } from "../../services/org-service";
import { setupTestConfigDir } from "../../test-config-dir";
import { createHonoApp } from "../app";
import { setupFreshInstallSession } from "../test-session-helpers";

setupTestConfigDir("airin-demo-waitlist-test-");

function createApp() {
  const databaseAdapter = createInMemoryDatabaseAdapter();
  const authService = new AuthService();

  // SAFETY: the waitlist routes use only the database, auth and org services.
  const options = {
    agent: {} as any,
    authService,
    automationService: {} as any,
    databaseAdapter,
    mcpService: {} as any,
    orgService: new OrgService(databaseAdapter, authService),
    systemStatus: { getStatus: async () => ({ ok: true }) } as any,
    webDistDir: null,
    workerManager: {
      isValidWorker: () => true,
      startWorker: async () => {},
      stopWorker: async () => {},
    } as any,
  };

  return { app: createHonoApp(options), databaseAdapter };
}

const summitPath = "/v1/public/waitlist/laundry-innovation-summit";

const summitEntry = {
  businessName: "North Laundry",
  email: " Team@Example.com ",
  name: "Ari",
  whatsapp: "+62 812 3456 789",
};

describe("laundry innovation summit waitlist", () => {
  test("stores one entry per email and answers a repeat the same way", async () => {
    const { app, databaseAdapter } = createApp();

    const signup = (body: typeof summitEntry) =>
      app.request(summitPath, {
        body: JSON.stringify(body),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

    const first = await signup(summitEntry);

    const repeat = await signup({
      ...summitEntry,
      email: "team@example.com",
      name: "Someone else",
    });

    expect(first.status).toBe(repeat.status);
    expect(await first.json()).toEqual(await repeat.json());

    // No audit row per submission: the table is the record.
    const audit = await databaseAdapter.listAuditEvents({
      action: "demo.waitlist.laundry_innovation_summit",
      limit: 10,
      offset: 0,
    });

    expect(audit).toHaveLength(0);

    const admin = await setupFreshInstallSession(app, databaseAdapter);

    const response = await app.request(
      "/v1/platform/waitlist?waitlist=laundry-innovation-summit",
      { headers: admin.headers() }
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      entries: [
        {
          businessName: "North Laundry",
          businessType: null,
          contactName: "Ari",
          createdAt: expect.any(String),
          email: "team@example.com",
          id: expect.any(Number),
          whatsapp: "+628123456789",
        },
      ],
      nextCursor: null,
    });
  });

  test("rejects an unknown waitlist name", async () => {
    const { app, databaseAdapter } = createApp();
    const admin = await setupFreshInstallSession(app, databaseAdapter);

    const response = await app.request("/v1/platform/waitlist?waitlist=other", {
      headers: admin.headers(),
    });

    expect(response.status).toBe(400);
  });
});
