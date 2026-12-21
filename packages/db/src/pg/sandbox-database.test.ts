import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import type { SqlConnection } from "@airin/core/sql";
import { openPostgresServer, openSqlConnection } from "./connection";
import { createSandboxProvider } from "./sandbox";
import { openSandboxDatabase } from "./sandbox-database";

// Advisory locks are per database: these run only against a Postgres server.
const serverUrl = process.env.AIRIN_TEST_POSTGRES_URL;

const run = Math.random().toString(36).slice(2, 10);

/** Same key as the migration lock in migrations.ts. */
const MIGRATION_LOCK_KEY = 4_310_001;

function databaseUrl(name: string): string {
  const url = new URL(serverUrl!);
  url.pathname = `/${name}`;

  return url.toString();
}

describe.skipIf(!serverUrl)("separate sandbox database", () => {
  const mainName = `airin_t_main_${run}`;
  const sandboxName = `airin_t_sbx_${run}`;
  let server: SqlConnection;
  let main: SqlConnection;
  let sandboxAdmin: SqlConnection;

  beforeAll(async () => {
    server = openPostgresServer(serverUrl!);
    await server.exec(`CREATE DATABASE ${mainName}`);
    await server.exec(`CREATE DATABASE ${sandboxName}`);
    main = await openSqlConnection(databaseUrl(mainName));
    sandboxAdmin = await openSandboxDatabase(
      databaseUrl(sandboxName),
      mainName
    );
  });

  afterAll(async () => {
    await sandboxAdmin?.close();
    await main?.close();
    await server.exec(`DROP DATABASE IF EXISTS ${mainName} WITH (FORCE)`);
    await server.exec(`DROP DATABASE IF EXISTS ${sandboxName} WITH (FORCE)`);
    await server.close();
  });

  test("refuses the main database as the sandbox database", async () => {
    await expect(
      openSandboxDatabase(databaseUrl(mainName), mainName)
    ).rejects.toThrow("different database");
  });

  test("sandboxes and their bookkeeping live in the sandbox database", async () => {
    const provider = createSandboxProvider({
      admin: sandboxAdmin,
      databaseUrl: databaseUrl(sandboxName),
    });

    const id = `org_${run}/notes`;

    try {
      const sandbox = await provider.openSandbox("plugin", id);
      expect(
        (
          await sandbox.one<{ name: string }>(
            "SELECT current_database() AS name"
          )
        )?.name
      ).toBe(sandboxName);
      expect(await provider.hasSandbox("plugin", id)).toBe(true);
      expect(
        await main.many(
          "SELECT nspname FROM pg_namespace WHERE nspname LIKE 'airin\\_sbx\\_%'"
        )
      ).toEqual([]);
      expect(await main.many("SELECT schema_name FROM sql_sandboxes")).toEqual(
        []
      );
      expect(
        await sandboxAdmin.many("SELECT owner_id FROM sql_sandboxes")
      ).toEqual([{ owner_id: id }]);
    } finally {
      await provider.dropSandbox("plugin", id);
      await provider.close();
    }

    expect(await sandboxAdmin.many("SELECT 1 FROM sql_sandboxes")).toEqual([]);
  });

  test("a sandbox cannot hold the main database's advisory locks", async () => {
    const provider = createSandboxProvider({
      admin: sandboxAdmin,
      databaseUrl: databaseUrl(sandboxName),
    });

    const id = `org_${run}/locker`;

    try {
      const sandbox = await provider.openSandbox("plugin", id);
      expect(
        (
          await sandbox.one<{ ok: boolean }>(
            "SELECT pg_try_advisory_lock($1) AS ok",
            [MIGRATION_LOCK_KEY]
          )
        )?.ok
      ).toBe(true);
      await sandbox.one(
        "SELECT pg_try_advisory_lock(hashtext('airin:auth:admin-coverage')) AS ok"
      );

      // The sandbox session still holds both; the main database does not
      // see them.
      const lock = await main.transaction(async (tx) => ({
        auth: (
          await tx.one<{ ok: boolean }>(
            "SELECT pg_try_advisory_xact_lock(hashtext('airin:auth:admin-coverage')) AS ok"
          )
        )?.ok,
        migration: (
          await tx.one<{ ok: boolean }>(
            "SELECT pg_try_advisory_xact_lock($1) AS ok",
            [MIGRATION_LOCK_KEY]
          )
        )?.ok,
      }));

      expect(lock).toEqual({ auth: true, migration: true });
    } finally {
      await provider.dropSandbox("plugin", id);
      await provider.close();
    }
  });

  test("without a sandbox database the same lock blocks the main one", async () => {
    // The threat this setting removes, shown on the shared layout.
    const provider = createSandboxProvider({
      admin: main,
      databaseUrl: databaseUrl(mainName),
    });

    const id = `org_${run}/shared-locker`;

    try {
      const sandbox = await provider.openSandbox("plugin", id);
      await sandbox.one("SELECT pg_advisory_lock($1)", [MIGRATION_LOCK_KEY]);
      expect(
        (
          await main.one<{ ok: boolean }>(
            "SELECT pg_try_advisory_lock($1) AS ok",
            [MIGRATION_LOCK_KEY]
          )
        )?.ok
      ).toBe(false);
    } finally {
      await provider.dropSandbox("plugin", id);
      await provider.close();
    }
  });
});
