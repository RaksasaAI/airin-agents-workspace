import { describe, expect, test } from "bun:test";
import { createInMemoryDatabase } from "./index";

describe("replaceProfileComposioToolkits atomicity", () => {
  test("restores prior assignments when a replacement batch fails", async () => {
    const database = createInMemoryDatabase({ foreignKeys: true });

    try {
      const now = "2020-01-01T00:00:00.000Z";
      await database.sql.run(
        "INSERT INTO organizations (id, name, slug, created_at, updated_at) VALUES ($1, $2, $3, $4, $4)",
        ["org_test", "Test", "test", now]
      );
      await database.adapter.upsertProfile({
        createdAt: now,
        id: "profile_1",
        isDefault: true,
        isSuper: false,
        model: null,
        name: "Profile",
        orgId: "org_test",
        systemPrompt: "",
        updatedAt: now,
      });
      await database.adapter.upsertComposioToolkit({
        cachedTools: [],
        createdAt: now,
        displayName: "Gmail",
        id: "ctk_a",
        lastError: null,
        orgId: "org_test",
        status: "enabled",
        toolkitSlug: "gmail",
        updatedAt: now,
      });
      await database.adapter.upsertComposioToolkit({
        cachedTools: [],
        createdAt: now,
        displayName: "Slack",
        id: "ctk_b",
        lastError: null,
        orgId: "org_test",
        status: "enabled",
        toolkitSlug: "slack",
        updatedAt: now,
      });

      await database.adapter.replaceProfileComposioToolkits("profile_1", [
        {
          allowedActions: ["GMAIL_SEND_EMAIL"],
          profileId: "profile_1",
          toolkitId: "ctk_a",
        },
      ]);

      await expect(
        database.adapter.replaceProfileComposioToolkits("profile_1", [
          {
            allowedActions: null,
            profileId: "profile_1",
            toolkitId: "ctk_b",
          },
          {
            allowedActions: ["GMAIL_SEND_EMAIL"],
            profileId: "profile_1",
            toolkitId: "ctk_b",
          },
        ])
      ).rejects.toThrow();

      expect(
        await database.adapter.listProfileComposioToolkits("profile_1")
      ).toEqual([
        {
          allowedActions: ["GMAIL_SEND_EMAIL"],
          profileId: "profile_1",
          toolkitId: "ctk_a",
        },
      ]);
    } finally {
      await database.close();
    }
  });
});
