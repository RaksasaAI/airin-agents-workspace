import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { migrateDatabase } from "./migrate";
import { createDatabase } from "./pg/database";
import { importLegacySqlite } from "./pg/legacy-import";
import { openMemoryDatabase } from "./pg/memory";

test("upgrades remove key storage idempotently and retain private session markers", async () => {
  const root = await mkdtemp(join(tmpdir(), "airin-api-keys-"));
  const filename = join(root, "airin.sqlite");
  const db = new Database(filename);
  const sql = await openMemoryDatabase({ foreignKeys: true });

  try {
    migrateDatabase(db);
    db.exec(
      "CREATE TABLE api_keys (secret_hash TEXT); INSERT INTO api_keys VALUES ('old-secret')"
    );
    db.exec(
      "INSERT INTO organizations (id,name,slug,created_at,updated_at) VALUES ('o','Org','o','now','now')"
    );
    db.exec(
      "INSERT INTO profiles (id,name,org_id,created_at,updated_at) VALUES ('p','Profile','o','now','now')"
    );
    db.exec(
      "INSERT INTO sessions (id,profile_id,channel,app_user_id,created_at,updated_at) VALUES ('private','p','web','alice','now','now')"
    );
    migrateDatabase(db);
    migrateDatabase(db);
    expect(
      db.query("SELECT name FROM sqlite_master WHERE name = 'api_keys'").get()
    ).toBeNull();
    db.exec(
      "CREATE TABLE api_keys (secret_hash TEXT); INSERT INTO api_keys VALUES ('old-secret')"
    );
    db.close();

    // The Postgres import migrates its copy the same way: no key storage
    // reaches Postgres, and the private marker survives.
    await importLegacySqlite(sql, filename, { log: () => undefined });
    expect(await sql.one("SELECT to_regclass('api_keys') AS t")).toEqual({
      t: null,
    });
    expect(
      await sql.one("SELECT app_user_id FROM sessions WHERE id='private'")
    ).toEqual({ app_user_id: "alice" });
  } finally {
    await sql.close();
    await rm(root, { force: true, recursive: true });
  }
});

test("retired sessions cannot be read, paged, mutated or resurrected, including attachments", async () => {
  const database = await createDatabase(":memory:");
  const raw = database.sql;
  const db = database.adapter;

  try {
    await raw.exec(
      "INSERT INTO organizations (id,name,slug,created_at,updated_at) VALUES ('o','Org','o','now','now')"
    );
    await raw.exec(
      "INSERT INTO profiles (id,name,org_id,created_at,updated_at) VALUES ('p','Profile','o','now','now')"
    );
    await raw.exec(
      "INSERT INTO users (id,email,password_hash,created_at,updated_at) VALUES ('u','test@example.com','unused','now','now')"
    );

    for (const [id, marker] of [
      ["private", "alice"],
      ["empty-marker", ""],
      ["normal", null],
    ] as const) {
      await raw.run(
        "INSERT INTO sessions (id,profile_id,channel,app_user_id,user_id,created_at,updated_at,title) VALUES ($1,'p','web',$2,'u','now','now',$1)",
        [id, marker]
      );
      await raw.run(
        "INSERT INTO session_messages (id,session_id,seq,payload,created_at) VALUES ($1,$2,0,$3, 'now')",
        [`msg-${id}`, id, JSON.stringify({ content: id, role: "user" })]
      );
      await raw.run(
        "INSERT INTO attachments (id,org_id,profile_id,session_id,channel,kind,media_type,size_bytes,storage_path,created_at) VALUES ($1,'o','p',$2,'web','image','image/png',1,$2,'now')",
        [`att-${id}`, id]
      );
    }

    await raw.exec(
      "INSERT INTO attachments (id,org_id,profile_id,session_id,channel,kind,media_type,size_bytes,storage_path,created_at,ephemeral) VALUES ('ephemeral','o','p',NULL,'web','image','image/png',1,'ephemeral','now',1)"
    );
    expect((await db.listSessions()).map((s) => s.id)).toEqual(["normal"]);
    expect((await db.listSessionsForUser("u")).map((s) => s.id)).toEqual([
      "normal",
    ]);
    expect(
      (await db.listSessionSummaries("p", ["web"], { limit: 1 })).map(
        (s) => s.id
      )
    ).toEqual(["normal"]);
    expect(
      await db.listSessionSummaries("p", ["web"], {
        query: "private",
      })
    ).toEqual([]);

    for (const id of ["private", "empty-marker"]) {
      expect(await db.getSession(id)).toBeNull();
      expect(await db.listMessagesForSession(id)).toEqual([]);
      expect(await db.getSessionTodos(id)).toEqual([]);
      expect(await db.getSessionQuestionnaire(id)).toBeNull();
      expect(await db.getAttachment(`att-${id}`)).toBeNull();
      expect(await db.listAttachmentsForSession(id)).toEqual([]);
      expect(await db.deleteAttachment(`att-${id}`)).toBe(false);
      expect(await db.updateSessionModel(id, "changed")).toBe(false);
      expect(await db.renameSessionTitle(id, "changed")).toBe(false);
      expect(await db.updateSessionPinned(id, true)).toBe(false);
      await db.updateSessionTodos(id, []);
      await db.updateSessionQuestionnaire(id, null);
      await expect(db.replaceMessagesForSession(id, [])).rejects.toThrow();
      await expect(
        db.appendMessagesForSession(id, [
          { createdAt: "now", id: "new", payload: {}, seq: 1, sessionId: id },
        ])
      ).rejects.toThrow();
      await expect(
        db.upsertSession({
          agentQuestionnaire: null,
          agentTodos: [],
          channel: "web",
          createdAt: "now",
          id,
          model: null,
          profileId: "p",
          title: null,
        })
      ).rejects.toThrow();
      expect(await db.deleteSession(id)).toBe(false);
      expect(
        await raw.one("SELECT title FROM sessions WHERE id=$1", [id])
      ).toEqual({ title: id });
      expect(
        await raw.one(
          "SELECT count(*) AS n FROM session_messages WHERE session_id=$1",
          [id]
        )
      ).toEqual({ n: 1 });
    }

    expect(await db.getAttachment("att-normal")).not.toBeNull();
    expect((await db.listEphemeralAttachments()).map((a) => a.id)).toEqual([
      "ephemeral",
    ]);
    expect(await db.getAttachment("ephemeral")).not.toBeNull();
  } finally {
    await database.close();
  }
});
