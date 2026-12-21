/**
 * Copies an old SQLite database into the Postgres database DATABASE_URL
 * names (or the embedded one a `file:` URL selects).
 *
 *   bun run db:import-sqlite <path/to/airin.sqlite> [--force]
 *
 * Refuses a database that already has users or an earlier import unless
 * --force is given; --force replaces that data.
 */
import { resolve } from "node:path";
import { loadConfig } from "@airin/core";
import { openSqlConnection } from "./connection";
import { resolveDatabaseTarget } from "./database";
import { importLegacySqlite } from "./legacy-import";

const args = process.argv.slice(2);

const force = args.includes("--force");

const paths = args.filter((arg) => !arg.startsWith("--"));

if (
  paths.length !== 1 ||
  args.some((arg) => arg.startsWith("--") && arg !== "--force")
) {
  console.error(
    "Usage: bun run db:import-sqlite <path/to/airin.sqlite> [--force]"
  );
  process.exit(2);
}

const target = resolveDatabaseTarget(loadConfig().databaseUrl);

if (target.connect === ":memory:") {
  console.error("DATABASE_URL is :memory:; there is nothing to import into.");
  process.exit(2);
}

const sql = await openSqlConnection(target.connect);

try {
  const result = await importLegacySqlite(sql, resolve(paths[0] ?? ""), {
    force,
  });

  const total = Object.values(result.counts).reduce((a, b) => a + b, 0);
  console.info(
    `[legacy-import] Done: ${total} rows in ${Object.keys(result.counts).length} tables.`
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await sql.close();
}
