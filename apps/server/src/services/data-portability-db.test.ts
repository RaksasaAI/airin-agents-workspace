import { afterAll, afterEach, describe, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { SqlConnection } from "@airin/core/sql";
import { sandboxSchemaName } from "@airin/core/sql";
import {
  createDatabase,
  createSandboxProvider,
  type Database,
  openSandboxDatabase,
} from "@airin/db";
import {
  createAirinDataExport,
  restoreAirinDataImport,
} from "./data-portability";

const serverUrl = process.env.AIRIN_TEST_POSTGRES_URL;

/**
 * The dump and restore against a real Postgres server (Bun.SQL driver,
 * sandbox roles). Each test database is created here and dropped after.
 */
describe.skipIf(!serverUrl)("database dump on a Postgres server", () => {
  const created: string[] = [];
  const open: Database[] = [];
  let rootDir = "";

  const emptyDatabase = async (): Promise<{ name: string; url: string }> => {
    const name = `airin_dump_test_${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`;
    const admin = new Bun.SQL(serverUrl ?? "");

    try {
      await admin.unsafe(`CREATE DATABASE ${name}`);
      created.push(name);
    } finally {
      await admin.close();
    }

    const url = new URL(serverUrl ?? "");
    url.pathname = `/${name}`;

    return { name, url: url.toString() };
  };

  const scratchDatabase = async (): Promise<{
    db: Database;
    name: string;
    url: string;
  }> => {
    const empty = await emptyDatabase();
    const db = await createDatabase(empty.url);
    open.push(db);

    return { ...empty, db };
  };

  /** A main database plus a separate sandbox database (SANDBOX_DATABASE_URL). */
  const splitDatabases = async () => {
    const main = await scratchDatabase();
    const sandbox = await emptyDatabase();
    const admin = await openSandboxDatabase(sandbox.url, main.name);
    openSandboxAdmins.push(admin);

    return { admin, main, sandboxUrl: sandbox.url };
  };

  const openSandboxAdmins: SqlConnection[] = [];

  afterEach(async () => {
    await Promise.all(open.splice(0).map((db) => db.close()));
    await Promise.all(
      openSandboxAdmins.splice(0).map((admin) => admin.close())
    );

    if (rootDir) {
      await rm(rootDir, { force: true, recursive: true });
      rootDir = "";
    }
  });

  afterAll(async () => {
    const admin = new Bun.SQL(serverUrl ?? "");

    try {
      for (const name of created) {
        await admin.unsafe(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
      }
    } finally {
      await admin.close();
    }
  });

  test("round-trips public rows and a sandbox the provider can open again", async () => {
    rootDir = await mkdtemp(join(tmpdir(), "airin-dump-pg-"));
    const source = await scratchDatabase();
    const schema = sandboxSchemaName("org", "org-1");
    await source.db.sql.exec(
      "INSERT INTO organizations (id,name,slug,created_at,updated_at) VALUES ('org-1','Org','org-1','now','now')"
    );

    const sourceSandboxes = createSandboxProvider({
      admin: source.db.sql,
      databaseUrl: source.url,
    });

    try {
      const sandbox = await sourceSandboxes.openSandbox("org", "org-1");
      await sandbox.exec(
        "CREATE TABLE notes (id bigserial PRIMARY KEY, body text NOT NULL, meta jsonb)"
      );
      await sandbox.run(
        "INSERT INTO notes (body, meta) VALUES ($1, $2::text::jsonb)",
        ["halo", JSON.stringify({ tags: ["a"] })]
      );
    } catch (error) {
      await sourceSandboxes.close();
      throw error;
    }

    const backup = await createAirinDataExport({
      database: source.db.sql,
      databasePath: null,
      rootDir,
    });

    const target = await scratchDatabase();
    await restoreAirinDataImport(backup.data, {
      confirm: true,
      database: target.db.sql,
      databasePath: null,
      rootDir,
    });

    expect(await target.db.sql.many("SELECT id FROM organizations")).toEqual([
      { id: "org-1" },
    ]);
    expect(
      await target.db.sql.one<{ kind: string }>(
        "SELECT kind FROM sql_sandboxes WHERE schema_name = $1",
        [schema]
      )
    ).toEqual({ kind: "org" });

    const targetSandboxes = createSandboxProvider({
      admin: target.db.sql,
      databaseUrl: target.url,
    });

    try {
      // First use provisions the role again and hands it the restored schema.
      const sandbox = await targetSandboxes.openSandbox("org", "org-1");
      expect(await sandbox.many("SELECT body, meta FROM notes")).toEqual([
        { body: "halo", meta: { tags: ["a"] } },
      ]);
      expect(
        await sandbox.one(
          "INSERT INTO notes (body) VALUES ('next') RETURNING id"
        )
      ).toEqual({ id: 2 });
    } finally {
      // Sandbox roles are cluster-wide: drop both databases' roles.
      await targetSandboxes.dropSandbox("org", "org-1");
      await targetSandboxes.close();
      await sourceSandboxes.dropSandbox("org", "org-1");
      await sourceSandboxes.close();
    }
  });

  test("with a sandbox database, sandboxes are dumped from and restored into it", async () => {
    rootDir = await mkdtemp(join(tmpdir(), "airin-dump-pg-split-"));
    const source = await splitDatabases();
    const schema = sandboxSchemaName("org", "org-1");

    const sourceSandboxes = createSandboxProvider({
      admin: source.admin,
      databaseUrl: source.sandboxUrl,
    });

    try {
      const sandbox = await sourceSandboxes.openSandbox("org", "org-1");
      await sandbox.exec("CREATE TABLE notes (id text PRIMARY KEY)");
      await sandbox.run("INSERT INTO notes VALUES ('n1')");
    } catch (error) {
      await sourceSandboxes.close();
      throw error;
    }

    const backup = await createAirinDataExport({
      database: source.main.db.sql,
      databasePath: null,
      rootDir,
      sandboxDatabase: source.admin,
    });

    const target = await splitDatabases();
    // A stale sandbox in the target's sandbox database is replaced.
    await target.admin.exec(`CREATE SCHEMA ${schema}`);
    await target.admin.exec(`CREATE TABLE ${schema}.stale (id int)`);
    await restoreAirinDataImport(backup.data, {
      confirm: true,
      database: target.main.db.sql,
      databasePath: null,
      rootDir,
      sandboxDatabase: target.admin,
    });

    expect(
      await target.main.db.sql.many(
        "SELECT nspname FROM pg_namespace WHERE nspname = $1",
        [schema]
      )
    ).toEqual([]);

    const targetSandboxes = createSandboxProvider({
      admin: target.admin,
      databaseUrl: target.sandboxUrl,
    });

    try {
      const sandbox = await targetSandboxes.openSandbox("org", "org-1");
      expect(await sandbox.many("SELECT id FROM notes")).toEqual([
        { id: "n1" },
      ]);
      expect(await sandbox.one("SELECT to_regclass('stale') AS stale")).toEqual(
        { stale: null }
      );
    } finally {
      await targetSandboxes.dropSandbox("org", "org-1");
      await targetSandboxes.close();
      await sourceSandboxes.dropSandbox("org", "org-1");
      await sourceSandboxes.close();
    }
  });
});
