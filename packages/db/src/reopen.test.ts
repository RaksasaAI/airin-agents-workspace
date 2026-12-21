import { Database as Sqlite } from "bun:sqlite";
import { afterEach, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, rename, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { migrateDatabase } from "./migrate";
import { createDatabase } from "./pg/database";

describe("database reopen after restore", () => {
  let rootDir = "";

  afterEach(async () => {
    if (rootDir) {
      await rm(rootDir, { force: true, recursive: true });
      rootDir = "";
    }
  });

  const T = "2026-01-01T00:00:00.000Z";

  const userCount = async (
    database: Awaited<ReturnType<typeof createDatabase>>
  ) =>
    (await database.sql.one<{ n: number }>("SELECT count(*) AS n FROM users"))
      ?.n;

  // A `file:…/airin.sqlite` URL opens embedded Postgres in `airin.pgdata`
  // beside it; reopen must read whatever data directory is there now.
  test("reopen reads the replacement data directory at the same path", async () => {
    rootDir = await mkdtemp(join(tmpdir(), "airin-db-reopen-"));

    const database = await createDatabase(
      `file:${join(rootDir, "sqlite", "airin.sqlite")}`
    );

    await database.sql.run(
      "INSERT INTO users (id, email, password_hash, created_at, updated_at) VALUES ('user-1', 'admin@example.com', 'hash', $1, $1)",
      [T]
    );

    const stagedDir = join(rootDir, "sqlite-staged");
    await mkdir(stagedDir, { recursive: true });

    const staged = await createDatabase(
      `file:${join(stagedDir, "airin.sqlite")}`
    );

    await staged.sql.run(
      "INSERT INTO users (id, email, password_hash, created_at, updated_at) VALUES ('user-2', 'restored@example.com', 'hash', $1, $1)",
      [T]
    );
    await staged.close();

    expect(await userCount(database)).toBe(1);
    await database.release();

    await rename(join(rootDir, "sqlite"), join(rootDir, "sqlite-backup"));
    await rename(stagedDir, join(rootDir, "sqlite"));
    await database.reopen();

    expect(
      await database.sql.many("SELECT email FROM users ORDER BY email")
    ).toEqual([{ email: "restored@example.com" }]);

    await database.close();
  }, 60_000);

  test("release frees the data directory so it can move, then reopen recovers", async () => {
    rootDir = await mkdtemp(join(tmpdir(), "airin-db-release-"));

    const database = await createDatabase(
      `file:${join(rootDir, "sqlite", "airin.sqlite")}`
    );

    expect(await userCount(database)).toBe(0);
    await database.release();

    await expect(userCount(database)).rejects.toThrow();
    await rename(join(rootDir, "sqlite"), join(rootDir, "sqlite-moved"));
    await rename(join(rootDir, "sqlite-moved"), join(rootDir, "sqlite"));

    await database.reopen();
    expect(await userCount(database)).toBe(0);
    await database.release();
  }, 60_000);

  test("the first open imports the old SQLite file beside the data directory, once", async () => {
    rootDir = await mkdtemp(join(tmpdir(), "airin-db-legacy-"));
    const sqlitePath = join(rootDir, "data", "sqlite", "airin.sqlite");
    await mkdir(join(rootDir, "data", "sqlite"), { recursive: true });
    const legacy = new Sqlite(sqlitePath);
    migrateDatabase(legacy);
    legacy.run(
      "INSERT INTO users (id, email, password_hash, created_at, updated_at) VALUES ('old', 'old@example.com', 'hash', ?1, ?1)",
      [T]
    );
    legacy.close();

    const database = await createDatabase("file:data/sqlite/airin.sqlite", {
      baseDir: rootDir,
    });

    try {
      expect(await database.sql.many("SELECT id FROM users")).toEqual([
        { id: "old" },
      ]);
      // A user deleted after the import must not come back on reopen.
      await database.sql.run("DELETE FROM users");
      await database.reopen();
      expect(await userCount(database)).toBe(0);
      expect(
        await Bun.file(join(rootDir, "data", "sqlite", "airin.sqlite")).exists()
      ).toBe(true);
    } finally {
      await database.close();
    }
  }, 60_000);
});
