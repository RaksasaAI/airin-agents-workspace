import { Database } from "bun:sqlite";
import { afterAll, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { SqlConnection } from "@airin/core/sql";
import { migrateDatabase } from "../migrate";
import { openPostgresServer, openSqlConnection } from "./connection";
import {
  importLegacySqlite,
  importLegacySqliteIfPresent,
} from "./legacy-import";
import { openMemoryDatabase } from "./memory";

const dirs: string[] = [];

afterAll(() => {
  for (const dir of dirs) {
    rmSync(dir, { force: true, recursive: true });
  }
});

const T = "2026-01-01T00:00:00.000Z";

/** An old-format database with a few rows per key table, and SQLite quirks. */
function legacyFixture(): string {
  const dir = mkdtempSync(join(tmpdir(), "airin-legacy-fixture-"));
  dirs.push(dir);
  const path = join(dir, "airin.sqlite");
  const db = new Database(path);
  migrateDatabase(db);
  db.exec("PRAGMA foreign_keys = OFF");
  // Child org first: the import must still insert its parent before it.
  db.run(
    "INSERT INTO organizations (id, parent_org_id, name, slug, created_at, updated_at) VALUES ('org_team', 'org_root', 'Team', 'team', ?1, ?1), ('org_root', NULL, 'Root', 'root', ?1, ?1)",
    [T]
  );
  db.run(
    "INSERT INTO users (id, email, password_hash, name, created_at, updated_at, mfa_totp_last_step) VALUES ('user_a', 'a@example.com', 'hash', ?2, ?1, ?1, '1767225600000')",
    [T, "Nul\u0000Name"]
  );
  db.run(
    "INSERT INTO org_members (org_id, user_id, role, created_at) VALUES ('org_root', 'user_a', 'owner', ?1), ('org_root', 'user_gone', 'member', ?1)",
    [T]
  );
  db.run(
    "INSERT INTO profiles (id, name, org_id, is_default, created_at, updated_at) VALUES ('profile_a', 'Airin', 'org_root', 1, ?1, ?1)",
    [T]
  );
  db.run(
    "INSERT INTO sessions (id, profile_id, channel, user_id, parent_session_id, pinned, created_at, updated_at) VALUES ('s_child', 'profile_a', 'web', 'user_a', 's_parent', '1', ?1, ?1), ('s_parent', 'profile_a', 'web', 'user_gone', NULL, 0, ?1, ?1), ('s_orphan', 'profile_gone', 'web', NULL, NULL, 0, ?1, ?1)",
    [T]
  );
  db.run(
    "INSERT INTO session_messages (id, session_id, seq, payload, created_at) VALUES ('m1', 's_child', 1, ?2, ?1), ('m2', 's_orphan', 1, '{}', ?1)",
    [T, JSON.stringify({ role: "user", text: "halo" })]
  );
  db.run(
    "INSERT INTO event_waitlist_entries (id, waitlist, email, name, business_name, whatsapp, created_at) VALUES (41, 'w', 'x@example.com', 'X', 'B', 62812, ?1)",
    [T]
  );
  db.close();

  return path;
}

async function readBack(sql: SqlConnection) {
  return {
    members: await sql.many(
      "SELECT org_id, user_id FROM org_members ORDER BY user_id"
    ),
    messages: await sql.many(
      "SELECT id, session_id, seq, payload FROM session_messages ORDER BY id"
    ),
    orgs: await sql.many(
      "SELECT id, parent_org_id FROM organizations ORDER BY id"
    ),
    sessions: await sql.many(
      "SELECT id, user_id, parent_session_id, pinned FROM sessions ORDER BY id"
    ),
    users: await sql.many(
      "SELECT id, name, mfa_totp_last_step FROM users ORDER BY id"
    ),
    waitlist: await sql.many(
      "SELECT id, whatsapp FROM event_waitlist_entries ORDER BY id"
    ),
  };
}

function contract(open: () => Promise<SqlConnection>) {
  test("copies every shared table with parents first, coerced types and orphans removed", async () => {
    const path = legacyFixture();
    const before = readFileSync(path);
    const sql = await open();
    const logs: string[] = [];

    try {
      const result = await importLegacySqliteIfPresent(sql, path, {
        log: (line) => logs.push(line),
      });

      expect(result?.counts.users).toBe(1);
      expect(result?.counts.sessions).toBe(2);
      expect(result?.orphans).toMatchObject({
        org_members: 1,
        session_messages: 1,
        sessions: 2,
      });
      expect(logs.some((line) => line.includes("users: 1 rows"))).toBe(true);

      expect(await readBack(sql)).toEqual({
        members: [{ org_id: "org_root", user_id: "user_a" }],
        messages: [
          {
            id: "m1",
            payload: '{"role":"user","text":"halo"}',
            seq: 1,
            session_id: "s_child",
          },
        ],
        orgs: [
          { id: "org_root", parent_org_id: null },
          { id: "org_team", parent_org_id: "org_root" },
        ],
        sessions: [
          {
            id: "s_child",
            parent_session_id: "s_parent",
            pinned: 1,
            user_id: "user_a",
          },
          { id: "s_parent", parent_session_id: null, pinned: 0, user_id: null },
        ],
        users: [
          {
            id: "user_a",
            mfa_totp_last_step: 1_767_225_600_000,
            name: "NulName",
          },
        ],
        waitlist: [{ id: 41, whatsapp: "62812" }],
      });

      // The identity sequence continues after the copied id.
      const next = await sql.one<{ id: number }>(
        "INSERT INTO event_waitlist_entries (waitlist, email, name, business_name, whatsapp, created_at) VALUES ('w', 'y@example.com', 'Y', 'B', '1', $1) RETURNING id",
        [T]
      );

      expect(next?.id).toBe(42);

      // The marker stops a second import; the source file is unchanged.
      expect(await importLegacySqliteIfPresent(sql, path)).toBeNull();
      await expect(importLegacySqlite(sql, path)).rejects.toThrow(
        // oxlint-disable-next-line anti-slop/no-copy-assertions -- Postgres reports this outcome only as message text.
        "Legacy import refused"
      );
      expect(readFileSync(path).equals(before)).toBe(true);

      // Tables the SQLite file never had keep their rows on a forced import.
      await sql.run(
        "INSERT INTO sql_sandboxes (schema_name, kind, owner_id, created_at, updated_at) VALUES ('airin_sbx_kept', 'org', 'org_root', $1, $1)",
        [T]
      );

      const again = await importLegacySqlite(sql, path, {
        force: true,
        log: () => undefined,
      });

      expect(again.counts.users).toBe(1);
      expect(
        (await sql.many("SELECT id FROM legacy_sqlite_imports")).length
      ).toBe(2);
      expect(again.counts.sql_sandboxes).toBeUndefined();
      expect(await sql.many("SELECT schema_name FROM sql_sandboxes")).toEqual([
        { schema_name: "airin_sbx_kept" },
      ]);
    } finally {
      await sql.close();
    }
  });

  test("skips a database that already has users", async () => {
    const path = legacyFixture();
    const sql = await open();

    try {
      await sql.run(
        "INSERT INTO users (id, email, password_hash, created_at, updated_at) VALUES ('existing', 'e@example.com', 'h', $1, $1)",
        [T]
      );
      expect(await importLegacySqliteIfPresent(sql, path)).toBeNull();
      expect(
        await sql.many("SELECT id FROM users WHERE id = 'user_a'")
      ).toEqual([]);
      expect(
        await importLegacySqliteIfPresent(sql, join(path, "missing"))
      ).toBeNull();
    } finally {
      await sql.close();
    }
  });
}

describe("legacy SQLite import (PGlite)", () => {
  contract(() => openMemoryDatabase({ foreignKeys: true }));
});

const serverUrl = process.env.AIRIN_TEST_POSTGRES_URL;

/** The import clears every table, so each run gets its own database. */
describe.skipIf(!serverUrl)("legacy SQLite import (Postgres server)", () => {
  const created: string[] = [];
  const admin = () => openPostgresServer(serverUrl ?? "");

  afterAll(async () => {
    const sql = admin();

    try {
      for (const name of created) {
        await sql.exec(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
      }
    } finally {
      await sql.close();
    }
  });

  contract(async () => {
    const name = `airin_import_test_${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`;
    const sql = admin();

    try {
      await sql.exec(`CREATE DATABASE ${name}`);
      created.push(name);
    } finally {
      await sql.close();
    }

    const url = new URL(serverUrl ?? "");
    url.pathname = `/${name}`;

    return await openSqlConnection(url.toString());
  });
});
