import { Database } from "bun:sqlite";
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  type SandboxProvider,
  type SqlConnection,
  sandboxSchemaName,
} from "@airin/core/sql";
import { openSqlConnection } from "./connection";
import { createSandboxProvider } from "./sandbox";

// Real isolation needs real roles: these run only against a Postgres server.
const serverUrl = process.env.AIRIN_TEST_POSTGRES_URL;

const run = Math.random().toString(36).slice(2, 10);

describe.skipIf(!serverUrl)("Postgres sandboxes", () => {
  let admin: SqlConnection;
  let provider: SandboxProvider;
  const idA = `org_${run}_a/notes`;
  const idB = `org_${run}_b/notes`;
  const mainTable = `sbx_main_${run}`;

  beforeAll(async () => {
    admin = await openSqlConnection(serverUrl!);
    provider = createSandboxProvider({ admin, databaseUrl: serverUrl! });
    await admin.exec(
      `CREATE TABLE ${mainTable} (secret TEXT); INSERT INTO ${mainTable} VALUES ('main')`
    );
    // A careless grant must not survive sandbox provisioning.
    await admin.exec(`GRANT SELECT ON ${mainTable} TO PUBLIC`);
  });

  afterAll(async () => {
    for (const id of [idA, idB, `org_${run}_restored`, `org_${run}_legacy`]) {
      await provider.dropSandbox("plugin", id).catch(() => undefined);
    }

    await provider.close();
    await admin.exec(`DROP TABLE IF EXISTS ${mainTable}`);
    await admin.close();
  });

  test("a sandbox logs in as its own role and works in its own schema", async () => {
    const a = await provider.openSandbox("plugin", idA);

    const who = await a.one<{
      schema: string;
      superuser: string;
      user: string;
    }>(
      "SELECT current_user AS user, current_schema() AS schema, current_setting('is_superuser') AS superuser"
    );

    expect(who?.schema).toBe(sandboxSchemaName("plugin", idA));
    expect(who?.user).toMatch(/^airin_sbr_/);
    expect(who?.superuser).toBe("off");
    await a.exec("CREATE TABLE notes (id TEXT PRIMARY KEY, body TEXT)");
    await a.run("INSERT INTO notes VALUES ($1, $2)", ["n1", "a's note"]);
    expect(await a.many("SELECT body FROM notes")).toEqual([
      { body: "a's note" },
    ]);
  });

  test("sandbox A cannot read sandbox B or the main tables", async () => {
    const a = await provider.openSandbox("plugin", idA);
    const b = await provider.openSandbox("plugin", idB);
    const schemaA = sandboxSchemaName("plugin", idA);
    await b.exec("CREATE TABLE IF NOT EXISTS mine (v TEXT)");

    await expect(b.many(`SELECT * FROM ${schemaA}.notes`)).rejects.toThrow(
      /permission denied/
    );
    await expect(b.many(`SELECT * FROM public.${mainTable}`)).rejects.toThrow(
      /permission denied/
    );
    await expect(b.many("SELECT * FROM public.organizations")).rejects.toThrow(
      /permission denied/
    );
    await expect(b.many("SELECT * FROM public.sql_sandboxes")).rejects.toThrow(
      /permission denied/
    );
    await expect(
      a.exec("CREATE TABLE public.planted (v TEXT)")
    ).rejects.toThrow(/permission denied/);
  });

  test("SET ROLE, RESET ROLE and search_path tricks do not escape", async () => {
    const b = await provider.openSandbox("plugin", idB);
    const schemaA = sandboxSchemaName("plugin", idA);

    const tryEscape = (prefix: string) =>
      b.transaction(async (tx) => {
        await tx.exec(prefix);

        return await tx.many(`SELECT * FROM ${schemaA}.notes`);
      });

    await expect(tryEscape("RESET ROLE")).rejects.toThrow(/permission denied/);
    await expect(tryEscape("SET ROLE postgres")).rejects.toThrow(
      /permission denied/
    );
    await expect(
      tryEscape("SET SESSION AUTHORIZATION postgres")
    ).rejects.toThrow(/permission denied/);
    await expect(
      tryEscape("SET session_authorization = postgres")
    ).rejects.toThrow(/permission denied/);
    await expect(
      tryEscape("SET SESSION AUTHORIZATION DEFAULT")
    ).rejects.toThrow(/permission denied/);
    await expect(
      b.transaction(async (tx) => {
        await tx.exec(`SET LOCAL search_path TO ${schemaA}, public`);

        return await tx.many("SELECT * FROM notes");
      })
      // oxlint-disable-next-line anti-slop/no-copy-assertions -- Postgres reports this outcome only as message text.
    ).rejects.toThrow(/permission denied|does not exist/);

    const roleA = (
      await (
        await provider.openSandbox("plugin", idA)
      ).one<{ user: string }>("SELECT current_user AS user")
    )?.user;

    await expect(tryEscape(`SET ROLE ${roleA}`)).rejects.toThrow(
      /permission denied/
    );
  });

  test("pg_catalog and server functions reveal no other sandbox's data", async () => {
    const a = await provider.openSandbox("plugin", idA);
    const b = await provider.openSandbox("plugin", idB);
    const schemaA = sandboxSchemaName("plugin", idA);
    // A's own ANALYZE fills pg_statistic with samples of its rows.
    await a.exec("ANALYZE notes");
    expect(
      await admin.many(
        "SELECT 1 FROM pg_stats WHERE schemaname = $1 AND tablename = 'notes'",
        [schemaA]
      )
    ).not.toEqual([]);

    // pg_stats only shows columns the reader may SELECT.
    expect(
      await b.many("SELECT * FROM pg_stats WHERE schemaname = $1", [schemaA])
    ).toEqual([]);
    await expect(b.many("SELECT * FROM pg_statistic")).rejects.toThrow(
      /permission denied/
    );
    await expect(b.many("SELECT * FROM pg_authid")).rejects.toThrow(
      /permission denied/
    );

    // Other sessions' SQL text is hidden from a non-member role.
    const foreign = await b.many<{ query: string | null }>(
      "SELECT query FROM pg_stat_activity WHERE usename <> current_user AND query IS NOT NULL AND query <> '<insufficient privilege>'"
    );

    expect(foreign).toEqual([]);
    await expect(
      b.many("SELECT pg_read_file('postgresql.conf')")
    ).rejects.toThrow(/permission denied/);
    await expect(b.exec(`COPY (SELECT 1) TO PROGRAM 'true'`)).rejects.toThrow(
      // oxlint-disable-next-line anti-slop/no-copy-assertions -- Postgres reports this outcome only as message text.
      /permission denied|must be superuser/
    );
    await expect(
      b.exec("CREATE EXTENSION IF NOT EXISTS dblink")
      // oxlint-disable-next-line anti-slop/no-copy-assertions -- Postgres reports this outcome only as message text.
    ).rejects.toThrow(/permission denied|not available|must be/);
    await expect(b.many("SELECT lo_import('/etc/passwd')")).rejects.toThrow(
      // oxlint-disable-next-line anti-slop/no-copy-assertions -- Postgres reports this outcome only as message text.
      /permission denied|must be superuser/
    );
  });

  test("dropSandbox removes the role, the schema and the stored password", async () => {
    const id = `org_${run}_dropped`;
    const schema = sandboxSchemaName("plugin", id);
    const sql = await provider.openSandbox("plugin", id);

    const role = (
      await sql.one<{ user: string }>("SELECT current_user AS user")
    )?.user;

    expect(role).toMatch(/^airin_sbr_/);
    await sql.exec("CREATE TABLE t (v TEXT)");

    await provider.dropSandbox("plugin", id);

    expect(
      await admin.one("SELECT 1 FROM pg_roles WHERE rolname = $1", [role!])
    ).toBeUndefined();
    expect(
      await admin.one("SELECT 1 FROM pg_namespace WHERE nspname = $1", [schema])
    ).toBeUndefined();
    expect(
      await admin.one("SELECT 1 FROM sql_sandboxes WHERE schema_name = $1", [
        schema,
      ])
    ).toBeUndefined();
  });

  test("a restored schema owned by the app is handed to its sandbox role", async () => {
    const id = `org_${run}_restored`;
    const schema = sandboxSchemaName("plugin", id);
    await admin.exec(
      `CREATE SCHEMA ${schema};
       CREATE TABLE ${schema}.items (id BIGSERIAL PRIMARY KEY, body TEXT);
       INSERT INTO ${schema}.items (body) VALUES ('restored')`
    );
    const sql = await provider.openSandbox("plugin", id);
    expect(await sql.many("SELECT id, body FROM items")).toEqual([
      { body: "restored", id: 1 },
    ]);
    await sql.run("INSERT INTO items (body) VALUES ($1)", ["new"]);
    expect(await provider.hasSandbox("plugin", id)).toBe(true);
    await provider.dropSandbox("plugin", id);
    expect(await provider.hasSandbox("plugin", id)).toBe(false);
    expect(
      await admin.one("SELECT 1 FROM sql_sandboxes WHERE schema_name = $1", [
        schema,
      ])
    ).toBeUndefined();
  });

  test("provisioning is idempotent across providers", async () => {
    const second = createSandboxProvider({ admin, databaseUrl: serverUrl! });

    try {
      const again = await second.openSandbox("plugin", idA);
      expect(await again.many("SELECT body FROM notes")).toEqual([
        { body: "a's note" },
      ]);
    } finally {
      await second.close();
    }
  });

  test("copies a legacy SQLite file through the sandbox login", async () => {
    const dir = await mkdtemp(join(tmpdir(), "airin-sandbox-pg-"));
    const legacy = join(dir, "plugin.sqlite");
    const source = new Database(legacy);
    source.exec(`
      CREATE TABLE items (id INTEGER PRIMARY KEY, label TEXT, meta TEXT, score REAL);
      INSERT INTO items VALUES (1, '42', '{"a":1}', 0.5);
    `);
    source.close();

    try {
      const id = `org_${run}_legacy`;
      const fresh = await provider.openSandbox("plugin", id);
      await fresh.exec(
        "CREATE TABLE items (id BIGINT PRIMARY KEY, label TEXT, meta JSONB, score DOUBLE PRECISION)"
      );

      const sql = await provider.openSandbox("plugin", id, {
        legacySqlitePath: legacy,
      });

      expect(
        await sql.many(
          "SELECT id, label, meta ->> 'a' AS a, jsonb_typeof(meta) AS kind, score FROM items"
        )
      ).toEqual([{ a: "1", id: 1, kind: "object", label: "42", score: 0.5 }]);
    } finally {
      await rm(dir, { force: true, recursive: true });
    }
  });
});
