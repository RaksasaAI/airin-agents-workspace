import { describe, expect, test } from "bun:test";
import {
  createInMemoryDatabaseAdapter,
  LAUNDRY_SUMMIT_WAITLIST,
} from "@airin/db";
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

describe("laundry innovation summit waitlist", () => {
  test("lists entries collected before signups closed", async () => {
    const { app, databaseAdapter } = createApp();

    await databaseAdapter.createEventWaitlistEntry(
      {
        businessName: "North Laundry",
        email: "team@example.com",
        name: "Ari",
        waitlist: LAUNDRY_SUMMIT_WAITLIST,
        whatsapp: "+628123456789",
      },
      new Date().toISOString()
    );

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
