import { afterAll, afterEach, describe, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sandboxSchemaName } from "@airin/core/sql";
import {
  createDatabase,
  createSandboxProvider,
  type Database,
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

  const scratchDatabase = async (): Promise<{ db: Database; url: string }> => {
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
    const db = await createDatabase(url.toString());
    open.push(db);

    return { db, url: url.toString() };
  };

  afterEach(async () => {
    await Promise.all(open.splice(0).map((db) => db.close()));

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
});
