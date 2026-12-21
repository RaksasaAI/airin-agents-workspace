import type { SqlConnection } from "@airin/core/sql";
import { isPostgresUrl, openPostgresServer } from "./connection";

/**
 * The sandbox database's own bookkeeping: the same table as migration 0005
 * in the main database. It lives beside the schemas and roles it describes
 * so provisioning and dropping a sandbox stay one transaction.
 */
const SANDBOX_BOOKKEEPING_SQL = `
CREATE TABLE IF NOT EXISTS sql_sandboxes (
  schema_name TEXT PRIMARY KEY NOT NULL,
  kind TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  role_name TEXT,
  password_encrypted TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_sql_sandboxes_owner ON sql_sandboxes (kind, owner_id);
`;

/**
 * Opens the optional separate sandbox database (SANDBOX_DATABASE_URL) as the
 * app's admin user and creates its bookkeeping table. Advisory locks are per
 * database, so sandbox roles that only ever log in here cannot hold the main
 * database's migration or auth locks.
 *
 * `mainDatabase` is the main database's name: the two must differ, or the
 * separation would be a no-op.
 */
export async function openSandboxDatabase(
  url: string,
  mainDatabase: string
): Promise<SqlConnection> {
  if (!isPostgresUrl(url)) {
    throw new Error("SANDBOX_DATABASE_URL must be a postgres:// URL.");
  }

  const sql = openPostgresServer(url);

  try {
    const name = (
      await sql.one<{ name: string }>("SELECT current_database() AS name")
    )?.name;

    if (name === mainDatabase) {
      throw new Error(
        "SANDBOX_DATABASE_URL must name a different database than DATABASE_URL."
      );
    }

    try {
      await sql.exec(SANDBOX_BOOKKEEPING_SQL);
    } catch (error) {
      // Two servers starting together can race on CREATE ... IF NOT EXISTS.
      // No advisory lock here: sandbox roles live in this database and could
      // hold it.
      const ready = await sql.one(
        "SELECT 1 FROM pg_indexes WHERE schemaname = current_schema() AND indexname = 'idx_sql_sandboxes_owner'"
      );

      if (!ready) {
        throw error;
      }
    }
  } catch (error) {
    await sql.close();
    throw error;
  }

  return sql;
}
