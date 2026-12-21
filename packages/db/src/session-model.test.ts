import { describe, expect, test } from "bun:test";
import { createDatabase, type Database } from "./pg/database";

// Orgs and profiles are seeded directly: these tests are about sessions.
async function seedOrg(database: Database, id: string, now: string) {
  await database.sql.run(
    "INSERT INTO organizations (id, name, slug, created_at, updated_at) VALUES ($1, $2, $3, $4, $4)",
    [id, `Org ${id}`, `org-${id}`, now]
  );
}

async function seedProfile(
  database: Database,
  id: string,
  orgId: string,
  now: string
) {
  await database.sql.run(
    "INSERT INTO profiles (id, name, org_id, system_prompt, created_at, updated_at) VALUES ($1, $2, $3, 'Test', $4, $4)",
    [id, `Profile ${id}`, orgId, now]
  );
}

describe("session model persistence", () => {
  test("stores, updates, and clears a session model override", async () => {
    const database = await createDatabase(":memory:");
    const now = new Date().toISOString();

    try {
      await seedOrg(database, "org_test", now);
      await seedProfile(database, "profile_test", "org_test", now);
      await database.adapter.upsertSession({
        agentQuestionnaire: null,
        agentTodos: [],
        channel: "web",
        createdAt: now,
        id: "session_test",
        model: "provider-1::chat-model",
        profileId: "profile_test",
        title: null,
        userId: null,
      });

      expect((await database.adapter.getSession("session_test"))?.model).toBe(
        "provider-1::chat-model"
      );

      expect(
        await database.adapter.updateSessionModel(
          "session_test",
          "provider-1::next-model"
        )
      ).toBe(true);
      expect((await database.adapter.getSession("session_test"))?.model).toBe(
        "provider-1::next-model"
      );

      expect(
        await database.adapter.updateSessionModel("session_test", null)
      ).toBe(true);
      expect(
        (await database.adapter.getSession("session_test"))?.model
      ).toBeNull();
      expect(
        await database.adapter.renameSessionTitle(
          "session_test",
          "Renamed chat"
        )
      ).toBe(true);
      expect(
        await database.adapter.updateSessionPinned("session_test", true)
      ).toBe(true);
      expect(await database.adapter.getSession("session_test")).toMatchObject({
        pinned: true,
        title: "Renamed chat",
      });

      expect(
        (await database.adapter.getSession("session_test"))?.thinkingEffort
      ).toBeNull();
      expect(
        await database.adapter.updateSessionThinkingEffort(
          "session_test",
          "high"
        )
      ).toBe(true);
      expect(
        (await database.adapter.getSession("session_test"))?.thinkingEffort
      ).toBe("high");
      expect(
        await database.adapter.updateSessionThinkingEffort("session_test", null)
      ).toBe(true);
      expect(
        (await database.adapter.getSession("session_test"))?.thinkingEffort
      ).toBeNull();
    } finally {
      await database.close();
    }
  });

  test("writes the profile org on insert and follows a profile move on re-upsert", async () => {
    const database = await createDatabase(":memory:");
    const now = new Date().toISOString();

    const orgOf = async (sessionId: string) =>
      await database.sql.one(
        "SELECT profile_id, org_id FROM sessions WHERE id = $1",
        [sessionId]
      );

    try {
      await seedOrg(database, "org_a", now);
      await seedOrg(database, "org_b", now);
      await seedProfile(database, "profile_org_a", "org_a", now);
      await seedProfile(database, "profile_org_b", "org_b", now);

      const record = {
        agentQuestionnaire: null,
        agentTodos: [],
        channel: "web",
        createdAt: now,
        id: "session_test",
        model: "provider-1::chat-model",
        profileId: "profile_org_a",
        title: null,
        userId: null,
      };

      await database.adapter.upsertSession(record);

      expect(await orgOf("session_test")).toEqual({
        org_id: "org_a",
        profile_id: "profile_org_a",
      });

      await database.adapter.upsertSession(record);

      expect(await orgOf("session_test")).toEqual({
        org_id: "org_a",
        profile_id: "profile_org_a",
      });

      await database.adapter.upsertSession({
        ...record,
        profileId: "profile_org_b",
      });

      expect(await orgOf("session_test")).toEqual({
        org_id: "org_b",
        profile_id: "profile_org_b",
      });
    } finally {
      await database.close();
    }
  });
});
