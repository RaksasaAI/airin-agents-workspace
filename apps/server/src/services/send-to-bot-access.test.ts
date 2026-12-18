import { describe, expect, test } from "bun:test";
import { createInMemoryDatabaseAdapter } from "@airin/db";
import { AgentService } from "./agent-service";
import { createDefaultProfile } from "./agent-service-test-fixtures";

const ORG_ID = "org_test";

async function setup() {
  const db = createInMemoryDatabaseAdapter();
  const base = createDefaultProfile();
  const now = new Date().toISOString();

  await db.upsertProfile(base);
  await db.upsertProfile({
    ...base,
    id: "profile_super",
    isDefault: false,
    isSuper: true,
    name: "Airin",
  });
  await db.upsertProfile({
    ...base,
    id: "profile_private",
    isDefault: false,
    name: "Private",
    ownerUserId: "user_owner",
    sharedWithTeam: false,
  });

  for (const [userId, role] of [
    ["user_member", "member"],
    ["user_owner", "member"],
    ["user_admin", "admin"],
  ] as const) {
    await db.upsertOrgMember({ createdAt: now, orgId: ORG_ID, role, userId });
  }

  return new AgentService(null, null, db);
}

function sendAs(agent: AgentService, userId: string, profileId: string) {
  return agent.runSendToBotPrompt({
    agentDepth: 1,
    // The tool passes the caller's role; the service must not trust it.
    orgId: ORG_ID,
    orgRole: "admin",
    profileId,
    task: "Assign the bash tool to my agent.",
    userId,
  });
}

describe("runSendToBotPrompt access", () => {
  test("a member cannot run Super Airin, whatever role the caller claims", async () => {
    const agent = await setup();

    await expect(sendAs(agent, "user_member", "profile_super")).rejects.toThrow(
      "Airin is only available to org admins."
    );
  });

  test("Super Airin is not a send_to_bot target even for an org admin", async () => {
    const agent = await setup();

    await expect(sendAs(agent, "user_admin", "profile_super")).rejects.toThrow(
      "Airin is only available to org admins."
    );
  });

  test("a member cannot run another member's private agent", async () => {
    const agent = await setup();

    await expect(
      sendAs(agent, "user_member", "profile_private")
    ).rejects.toThrow("This agent is private.");
  });

  test("the owner of a private agent passes the access check", async () => {
    const agent = await setup();

    // No provider is configured in tests, so a permitted run stops there.
    expect(await sendAs(agent, "user_owner", "profile_private")).toMatchObject({
      status: "fail",
      summary: "Provider is not configured.",
    });
  });
});
