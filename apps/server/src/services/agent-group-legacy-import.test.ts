import { Database } from "bun:sqlite";
import { describe, expect, test } from "bun:test";
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { getOrgConfigDir } from "@airin/core";
import { setupTestConfigDir } from "../test-config-dir";
import { setupTestSqlClient } from "../test-sql-client";
import {
  listAgentGroupMessages,
  listAgentGroupThreadMessages,
} from "./agent-group-message-store";
import {
  getAgentGroupAvatar,
  listAgentGroups,
  listGroupSessions,
  listRailPins,
} from "./agent-group-store";

const ORG_ID = "org_legacy";

setupTestConfigDir("airin-agent-group-import-");

const database = setupTestSqlClient();

// The first release's schema: no brief, handles, threads, documents or memory.
function writeOldFile(): string {
  const directory = getOrgConfigDir(ORG_ID);
  mkdirSync(directory, { recursive: true });
  const path = join(directory, "agent-groups.sqlite");
  const db = new Database(path);

  db.exec(`CREATE TABLE groups (id TEXT PRIMARY KEY, owner_user_id TEXT NOT NULL,
      name TEXT NOT NULL, member_ids TEXT NOT NULL, created_at TEXT NOT NULL);
    CREATE TABLE group_sessions (id TEXT PRIMARY KEY, group_id TEXT NOT NULL,
      title TEXT NOT NULL, pinned INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE messages (id INTEGER PRIMARY KEY AUTOINCREMENT, group_id TEXT NOT NULL,
      session_id TEXT NOT NULL, author_profile_id TEXT, content TEXT NOT NULL,
      created_at TEXT NOT NULL);
    CREATE TABLE group_avatars (group_id TEXT PRIMARY KEY, media_type TEXT NOT NULL,
      bytes BLOB NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE rail_pins (user_id TEXT NOT NULL, item_id TEXT NOT NULL,
      PRIMARY KEY (user_id, item_id));
    INSERT INTO groups VALUES ('g1', 'u1', 'Old', '["p1"]', '2024-01-01T00:00:00.000Z');
    INSERT INTO group_sessions VALUES ('s1', 'g1', 'Chat', 1, '2024-01-01T00:00:00.000Z', '2024-01-02T00:00:00.000Z');
    INSERT INTO messages (id, group_id, session_id, author_profile_id, content, created_at)
      VALUES (7, 'g1', 's1', NULL, 'hi', '2024-01-01T00:00:00.000Z'),
             (9, 'g1', 's1', 'p1', 'hello', '2024-01-01T00:00:01.000Z');
    INSERT INTO group_avatars VALUES ('g1', 'image/png', x'0102', '2024-01-01T00:00:00.000Z');
    INSERT INTO rail_pins VALUES ('u1', 'agent-a'), ('u1', 'g1');`);
  db.close();

  return path;
}

describe("agent group legacy import", () => {
  test("imports an old file once, filling missing columns, then renames it", async () => {
    const path = writeOldFile();

    const [group] = await listAgentGroups(ORG_ID, "u1");

    expect(group).toMatchObject({
      brief: "",
      handles: {},
      id: "g1",
      lastMessage: { authorProfileId: "p1", content: "hello" },
      memberIds: ["p1"],
      name: "Old",
    });
    expect(await listGroupSessions(ORG_ID, "u1", "g1")).toMatchObject([
      { id: "s1", pinned: true, title: "Chat" },
    ]);
    expect(
      (await listAgentGroupMessages(ORG_ID, "s1")).map((m) => m.content)
    ).toEqual(["hi", "hello"]);
    expect([
      ...((await getAgentGroupAvatar(ORG_ID, "u1", "g1"))?.bytes ?? []),
    ]).toEqual([1, 2]);
    expect(await listRailPins(ORG_ID, "u1")).toEqual(["g1", "agent-a"]);
    expect(existsSync(path)).toBe(false);
    expect(existsSync(`${path}.migrated`)).toBe(true);
  });

  test("maps thread roots to the new message ids", async () => {
    const path = writeOldFile();
    const db = new Database(path);
    db.exec(`ALTER TABLE messages ADD COLUMN thread_root_id INTEGER;
      INSERT INTO messages (id, group_id, session_id, author_profile_id, content, created_at, thread_root_id)
        VALUES (12, 'g1', 's1', NULL, 'in thread', '2024-01-01T00:00:02.000Z', 9);`);
    db.close();

    // Ids from another org already used the sequence.
    await database
      .current()
      .sql.exec("SELECT nextval('agent_group_messages_id_seq')");

    const [, root] = await listAgentGroupMessages(ORG_ID, "s1");

    expect(root?.threadReplies).toBe(1);
    expect(
      (await listAgentGroupThreadMessages(ORG_ID, "s1", root?.id ?? 0)).map(
        (m) => m.content
      )
    ).toEqual(["in thread"]);
  });
});
