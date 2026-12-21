import { Database } from "bun:sqlite";
import { afterAll, describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sandboxSchemaName } from "@airin/core/sql";
import { createSandboxProvider } from "./sandbox";

const dirs: string[] = [];

afterAll(async () => {
  await Promise.all(
    dirs.map((dir) => rm(dir, { force: true, recursive: true }))
  );
});

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "airin-sandbox-"));
  dirs.push(dir);

  return dir;
}

describe("sandbox naming", () => {
  test("schema names are stable, prefixed, and differ per kind and id", () => {
    const a = sandboxSchemaName("plugin", "org_a/notes");
    expect(a).toMatch(/^airin_sbx_[0-9a-f]{20}$/);
    expect(sandboxSchemaName("plugin", "org_a/notes")).toBe(a);
    expect(sandboxSchemaName("org", "org_a/notes")).not.toBe(a);
    expect(sandboxSchemaName("plugin", "org_b/notes")).not.toBe(a);
  });
});

describe("PGlite sandboxes", () => {
  test("each sandbox is its own database: tables do not leak across", async () => {
    const provider = createSandboxProvider();

    try {
      const a = await provider.openSandbox("plugin", "org_a/notes");
      const b = await provider.openSandbox("plugin", "org_b/notes");
      await a.exec(
        "CREATE TABLE secrets (v TEXT); INSERT INTO secrets VALUES ('a')"
      );
      const schema = sandboxSchemaName("plugin", "org_a/notes");
      expect(
        await a.one<{ schema: string }>("SELECT current_schema() AS schema")
      ).toEqual({ schema });
      await expect(b.many("SELECT * FROM secrets")).rejects.toThrow();
      await expect(b.many(`SELECT * FROM ${schema}.secrets`)).rejects.toThrow();
      await expect(b.many("SELECT * FROM organizations")).rejects.toThrow();
    } finally {
      await provider.close();
    }
  });

  test("an on-disk sandbox survives idle close and drop removes it", async () => {
    const dir = await tempDir();

    const provider = createSandboxProvider({
      idleMs: 20,
      pgliteDataDir: (_kind, id) => join(dir, `${id}.pgdata`),
    });

    try {
      const sql = await provider.openSandbox("org", "org_a");
      await sql.exec("CREATE TABLE items (id BIGINT PRIMARY KEY)");
      await sql.run("INSERT INTO items VALUES ($1)", [1]);
      await Bun.sleep(100);
      expect(await sql.many("SELECT id FROM items")).toEqual([{ id: 1 }]);
      expect(await provider.hasSandbox("org", "org_a")).toBe(true);
      await provider.dropSandbox("org", "org_a");
      expect(existsSync(join(dir, "org_a.pgdata"))).toBe(false);
      expect(await provider.hasSandbox("org", "org_a")).toBe(false);
    } finally {
      await provider.close();
    }
  });

  test("copies a legacy SQLite file once and renames it", async () => {
    const dir = await tempDir();
    const legacy = join(dir, "workflow-data.sqlite");
    const source = new Database(legacy);
    source.exec(`
      CREATE TABLE parents (id INTEGER PRIMARY KEY, name TEXT NOT NULL, score REAL, raw BLOB);
      CREATE TABLE children (id TEXT PRIMARY KEY, parent_id INTEGER REFERENCES parents(id));
      CREATE TABLE _airin_plugin_migrations (id TEXT PRIMARY KEY, checksum TEXT, applied_at TEXT);
      INSERT INTO parents VALUES (1, 'one', 1.5, x'0102'), (2, 'two', NULL, NULL);
      INSERT INTO children VALUES ('c1', 1);
      INSERT INTO _airin_plugin_migrations VALUES ('001', 'x', 'now');
    `);
    source.close();
    const provider = createSandboxProvider();

    try {
      const sql = await provider.openSandbox("org", "org_legacy", {
        legacySqlitePath: legacy,
      });

      expect(
        await sql.many("SELECT id, name, score FROM parents ORDER BY id")
      ).toEqual([
        { id: 1, name: "one", score: 1.5 },
        { id: 2, name: "two", score: null },
      ]);

      const raw = await sql.one<{ raw: Uint8Array }>(
        "SELECT raw FROM parents WHERE id = 1"
      );

      expect([...(raw?.raw ?? [])]).toEqual([1, 2]);
      expect(await sql.many("SELECT * FROM children")).toEqual([
        { id: "c1", parent_id: 1 },
      ]);
      await expect(
        sql.many("SELECT * FROM _airin_plugin_migrations")
      ).rejects.toThrow();
      expect(existsSync(legacy)).toBe(false);
      expect(existsSync(`${legacy}.migrated`)).toBe(true);
    } finally {
      await provider.close();
    }
  });

  test("fills tables a migration already created, keeping their types", async () => {
    const dir = await tempDir();
    const legacy = join(dir, "plugin.sqlite");
    const source = new Database(legacy);
    source.exec(`
      CREATE TABLE notes (id TEXT PRIMARY KEY, body TEXT, created_at INTEGER, dropped TEXT);
      INSERT INTO notes VALUES ('n1', 'hello', 1700000000000, 'gone');
    `);
    source.close();
    const provider = createSandboxProvider();

    try {
      const fresh = await provider.openSandbox("plugin", "org_a/legacy");
      await fresh.exec(
        "CREATE TABLE notes (id TEXT PRIMARY KEY, body TEXT NOT NULL, created_at BIGINT NOT NULL)"
      );

      const sql = await provider.openSandbox("plugin", "org_a/legacy", {
        legacySqlitePath: legacy,
      });

      expect(await sql.many("SELECT * FROM notes")).toEqual([
        { body: "hello", created_at: 1_700_000_000_000, id: "n1" },
      ]);
    } finally {
      await provider.close();
    }
  });

  test("a failed legacy import rolls back and keeps the file", async () => {
    const dir = await tempDir();
    const legacy = join(dir, "plugin.sqlite");
    const source = new Database(legacy);
    source.exec(
      "CREATE TABLE notes (id TEXT); INSERT INTO notes VALUES ('not a number')"
    );
    source.close();
    const provider = createSandboxProvider();

    try {
      const fresh = await provider.openSandbox("plugin", "org_a/broken");
      await fresh.exec("CREATE TABLE notes (id BIGINT)");

      const sql = await provider.openSandbox("plugin", "org_a/broken", {
        legacySqlitePath: legacy,
      });

      expect(await sql.many("SELECT * FROM notes")).toEqual([]);
      expect(existsSync(legacy)).toBe(true);
    } finally {
      await provider.close();
    }
  });
});
