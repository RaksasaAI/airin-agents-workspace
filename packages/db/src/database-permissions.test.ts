import { describe, expect, test } from "bun:test";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createDatabase } from "./pg/database";

// Windows has no POSIX mode bits, so the assertions below cannot mean anything
// there. Everything else under ~/.airin is 0600/0700; the database holds
// plaintext MCP credentials and every transcript, so it follows the same rule.
const posix = process.platform !== "win32";

function modeOf(path: string): number {
  // biome-ignore lint/suspicious/noBitwiseOperators: masking the permission bits out of st_mode is what the operator is for.
  return statSync(path).mode & 0o777;
}

describe("database permissions", () => {
  test("committed data survives close and reopen of the embedded database", async () => {
    const root = mkdtempSync(join(tmpdir(), "airin-db-durable-"));
    const url = `file:${join(root, "airin.sqlite")}`;
    let database = await createDatabase(url);

    try {
      await database.sql.exec(
        "CREATE TABLE durable_marker (value TEXT NOT NULL)"
      );
      await database.sql.transaction((tx) =>
        tx.run("INSERT INTO durable_marker VALUES ($1)", ["committed"])
      );
      await database.close();
      database = await createDatabase(url);
      expect(
        await database.sql.one("SELECT value FROM durable_marker")
      ).toEqual({ value: "committed" });
    } finally {
      await database.close();
      rmSync(root, { force: true, recursive: true });
    }
  }, 60_000);

  test.skipIf(!posix)(
    "a fresh data directory is private",
    async () => {
      const root = mkdtempSync(join(tmpdir(), "airin-db-perms-"));
      const dataDir = join(root, "data", "sqlite", "airin.pgdata");

      try {
        const database = await createDatabase(
          `file:${join(root, "data", "sqlite", "airin.sqlite")}`
        );

        await database.close();

        // PGlite creates its files with the umask; a 0700 directory keeps
        // every one of them out of other users' reach.
        expect(modeOf(dataDir)).toBe(0o700);
      } finally {
        rmSync(root, { force: true, recursive: true });
      }
    },
    60_000
  );

  test.skipIf(!posix)(
    "startup tightens a world-readable data directory",
    async () => {
      const root = mkdtempSync(join(tmpdir(), "airin-db-perms-"));
      const dataDir = join(root, "airin.pgdata");

      try {
        mkdirSync(dataDir, { recursive: true });
        chmodSync(dataDir, 0o755);

        const database = await createDatabase(
          `file:${join(root, "airin.sqlite")}`
        );

        await database.close();

        expect(modeOf(dataDir)).toBe(0o700);
      } finally {
        rmSync(root, { force: true, recursive: true });
      }
    },
    60_000
  );
});
