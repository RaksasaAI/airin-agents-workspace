import type { SqlConnection } from "@airin/core/sql";
import { openPglite } from "./connection";
import { quoteIdent } from "./sandbox-client";

/**
 * Without a Postgres server, each sandbox is its own embedded PGlite cluster
 * (on disk beside the SQLite file it replaces, or in memory in tests). Code
 * in one cluster cannot reach another or the main database at all, the same
 * isolation one SQLite file per plugin gave. The data still lives in the
 * sandbox's `airin_sbx_*` schema, so it has the same layout as on a server.
 */
export async function openPgliteSandbox(
  schema: string,
  dataDir: string | undefined
): Promise<SqlConnection> {
  const sql = await openPglite(dataDir ? { dataDir } : {});

  try {
    // PGlite is one session, so the search_path holds for every later call.
    await sql.exec(
      `CREATE SCHEMA IF NOT EXISTS ${quoteIdent(schema)}; SET search_path TO ${quoteIdent(schema)}`
    );
  } catch (error) {
    await sql.close();
    throw error;
  }

  return sql;
}
