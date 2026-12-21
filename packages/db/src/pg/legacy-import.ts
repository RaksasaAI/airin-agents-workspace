import type { SqlClient } from "@airin/core/sql";

/**
 * Copies a pre-Postgres SQLite database into an empty Postgres database, once.
 * Placeholder: the importer lands with the legacy-import work.
 */
export async function importLegacySqliteIfPresent(
  _sql: SqlClient,
  _sqlitePath: string
): Promise<void> {
  // Implemented in the legacy-import change.
}
