import { describe, expect, test } from "bun:test";
import { createDatabase, type Database } from "./pg/database";

async function seedSession(database: Database): Promise<void> {
  const now = "2020-01-01T00:00:00.000Z";
  // Org and profile are seeded directly: these tests are about sessions.
  await database.sql.run(
    "INSERT INTO organizations (id, name, slug, created_at, updated_at) VALUES ('org_test', 'Test', 'test', $1, $1)",
    [now]
  );
  await database.sql.run(
    "INSERT INTO profiles (id, name, org_id, is_default, model, system_prompt, created_at, updated_at) VALUES ('profile_test', 'Test', 'org_test', 1, 'provider-1::profile-model', 'Test', $1, $1)",
    [now]
  );
  await database.adapter.upsertSession({
    agentQuestionnaire: null,
    agentTodos: [],
    channel: "web",
    createdAt: now,
    id: "session_test",
    model: null,
    profileId: "profile_test",
    title: null,
    userId: null,
  });
}

describe("replaceMessagesForSession bumps session updatedAt", () => {
  test("summary updatedAt advances past stale message createdAt", async () => {
    const database = await createDatabase(":memory:");

    try {
      await seedSession(database);
      const stale = "2020-06-01T00:00:00.000Z";
      const beforeReplace = new Date().toISOString();

      await database.adapter.replaceMessagesForSession("session_test", [
        {
          createdAt: stale,
          id: "msg_1",
          payload: { content: "hello", role: "user" },
          seq: 0,
          sessionId: "session_test",
        },
      ]);

      const summaries = await database.adapter.listSessionSummaries(
        "profile_test",
        ["web"]
      );

      expect(summaries).toHaveLength(1);
      expect(summaries[0]!.updatedAt > stale).toBe(true);
      expect(summaries[0]!.updatedAt >= beforeReplace).toBe(true);
    } finally {
      await database.close();
    }
  });

  test("append after replace does not regress summary updatedAt", async () => {
    const database = await createDatabase(":memory:");

    try {
      await seedSession(database);
      const stale = "2020-06-01T00:00:00.000Z";

      await database.adapter.replaceMessagesForSession("session_test", [
        {
          createdAt: stale,
          id: "msg_1",
          payload: { content: "hello", role: "user" },
          seq: 0,
          sessionId: "session_test",
        },
      ]);

      const afterReplace = (
        await database.adapter.listSessionSummaries("profile_test", ["web"])
      )[0]!.updatedAt;

      await database.adapter.appendMessagesForSession("session_test", [
        {
          createdAt: stale,
          id: "msg_2",
          payload: { content: "again", role: "user" },
          seq: 1,
          sessionId: "session_test",
        },
      ]);

      const afterAppend = (
        await database.adapter.listSessionSummaries("profile_test", ["web"])
      )[0]!.updatedAt;

      expect(afterAppend).toBe(afterReplace);
      expect(afterAppend > stale).toBe(true);
    } finally {
      await database.close();
    }
  });
});

describe("appendMessagesForSession", () => {
  test("preserves prior state when a batch fails", async () => {
    const database = await createDatabase(":memory:");

    try {
      await seedSession(database);
      const createdAt = "2020-06-01T00:00:00.000Z";
      await database.adapter.appendMessagesForSession("session_test", [
        {
          createdAt,
          id: "msg_existing",
          payload: { content: "existing", role: "user" },
          seq: 0,
          sessionId: "session_test",
        },
      ]);

      await expect(
        database.adapter.appendMessagesForSession("session_test", [
          {
            createdAt,
            id: "msg_new",
            payload: { content: "new", role: "assistant" },
            seq: 1,
            sessionId: "session_test",
          },
          {
            createdAt,
            id: "msg_existing",
            payload: { content: "duplicate", role: "user" },
            seq: 2,
            sessionId: "session_test",
          },
        ])
      ).rejects.toThrow();

      expect(
        (await database.adapter.listMessagesForSession("session_test")).map(
          (message) => message.id
        )
      ).toEqual(["msg_existing"]);
    } finally {
      await database.close();
    }
  });
});

describe("replaceMessagesForSession atomicity", () => {
  test("restores prior messages when a replacement batch fails", async () => {
    const database = await createDatabase(":memory:");

    try {
      await seedSession(database);
      const createdAt = "2020-06-01T00:00:00.000Z";
      await database.adapter.replaceMessagesForSession("session_test", [
        {
          createdAt,
          id: "msg_keep",
          payload: { content: "keep", role: "user" },
          seq: 0,
          sessionId: "session_test",
        },
      ]);

      await expect(
        database.adapter.replaceMessagesForSession("session_test", [
          {
            createdAt,
            id: "msg_new",
            payload: { content: "new", role: "assistant" },
            seq: 0,
            sessionId: "session_test",
          },
          {
            createdAt,
            id: "msg_new",
            payload: { content: "duplicate id", role: "user" },
            seq: 1,
            sessionId: "session_test",
          },
        ])
      ).rejects.toThrow();

      expect(
        (await database.adapter.listMessagesForSession("session_test")).map(
          (message) => message.id
        )
      ).toEqual(["msg_keep"]);
    } finally {
      await database.close();
    }
  });
});
