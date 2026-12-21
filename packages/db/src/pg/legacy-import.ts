import { existsSync } from "node:fs";
import { resolve } from "node:path";
import type { SqlClient } from "@airin/core/sql";
import {
  openMigratedCopy,
  readTableRows,
  removeOrphans,
  sqliteTables,
} from "./legacy-import-sqlite";
import { insertJsonRows, JsonRowBatcher, resetSequences } from "./table-copy";
import {
  qualifiedName,
  readSchemaLayout,
  writableColumns,
} from "./table-layout";

/** Bookkeeping tables an import never copies or clears. */
const KEPT_TABLES = new Set(["schema_migrations", "legacy_sqlite_imports"]);

export interface LegacyImportResult {
  /** Rows copied per Postgres table. */
  counts: Record<string, number>;
  /** Rows dropped or detached because their parent row was missing. */
  orphans: Record<string, number>;
  /** SQLite tables with no Postgres table of the same name. */
  skippedTables: string[];
}

export interface LegacyImportOptions {
  /** Replace data in a database that already has users or an import. */
  force?: boolean;
  log?: (message: string) => void;
}

/** Why a database must not receive an import, or null when it may. */
export async function legacyImportBlocker(
  sql: SqlClient
): Promise<string | null> {
  const marker = await sql.one<{ source_path: string; imported_at: string }>(
    "SELECT source_path, imported_at FROM legacy_sqlite_imports ORDER BY imported_at LIMIT 1"
  );

  if (marker) {
    return `It already holds an import of ${marker.source_path} (${marker.imported_at}).`;
  }

  if (await sql.one("SELECT 1 FROM users LIMIT 1")) {
    return "It already has users.";
  }

  return null;
}

/**
 * Copies a pre-Postgres SQLite database into an empty Postgres database,
 * once. Runs on every open: does nothing when the file is gone, the database
 * already has users, or an earlier import left its marker row.
 */
export async function importLegacySqliteIfPresent(
  sql: SqlClient,
  sqlitePath: string,
  options: Pick<LegacyImportOptions, "log"> = {}
): Promise<LegacyImportResult | null> {
  if (!existsSync(sqlitePath) || (await legacyImportBlocker(sql))) {
    return null;
  }

  return await importLegacySqlite(sql, sqlitePath, options);
}

/**
 * Copies every SQLite table that exists in Postgres (shared columns only)
 * in one transaction: clears the target tables, inserts parents before
 * children, moves sequences past the copied ids and writes the marker row.
 */
export async function importLegacySqlite(
  sql: SqlClient,
  sqlitePath: string,
  options: LegacyImportOptions = {}
): Promise<LegacyImportResult> {
  const log = options.log ?? ((message) => console.info(message));
  const source = resolve(sqlitePath);

  if (!existsSync(source)) {
    throw new Error(`Legacy import: ${source} does not exist.`);
  }

  log(`[legacy-import] Importing SQLite database ${source}`);
  const copy = openMigratedCopy(source);

  try {
    return await sql.transaction(async (tx) => {
      const blocker = await legacyImportBlocker(tx);

      if (blocker && !options.force) {
        throw new Error(
          `Legacy import refused: ${blocker} Use --force to replace its data.`
        );
      }

      const layout = await readSchemaLayout(tx, "public");
      const sourceTables = sqliteTables(copy.db);

      // Only tables the SQLite file has: newer ones (agent groups, Google
      // Meet, KB index, SQL sandboxes) are filled by their own importers.
      const tables = layout.tables.filter(
        (table) => !KEPT_TABLES.has(table.name) && sourceTables.has(table.name)
      );

      const orphans = Object.fromEntries(removeOrphans(copy.db, layout));

      if (tables.length > 0) {
        await tx.exec(
          `TRUNCATE ${tables.map((table) => qualifiedName("public", table.name)).join(", ")} RESTART IDENTITY`
        );
      }

      const counts: Record<string, number> = {};

      for (const table of tables) {
        const available = sourceTables.get(table.name);

        if (!available) {
          continue;
        }

        const columns = writableColumns(table).filter((column) =>
          available.has(column.name)
        );

        const names = columns.map((column) => column.name);

        const selfKeys = layout.foreignKeys.filter(
          (key) =>
            key.table === table.name &&
            key.parentTable === table.name &&
            key.columns.every((column) => names.includes(column))
        );

        let count = 0;

        const batcher = new JsonRowBatcher(async (rows) => {
          count += await insertJsonRows(tx, "public", table, names, rows);
        });

        for (const row of readTableRows(copy.db, table, columns, selfKeys)) {
          await batcher.add(row);
        }

        await batcher.finish();
        await resetSequences(tx, "public", table);
        counts[table.name] = count;

        if (count > 0) {
          log(`[legacy-import] ${table.name}: ${count} rows`);
        }
      }

      for (const [table, count] of Object.entries(orphans)) {
        log(
          `[legacy-import] ${table}: ${count} orphaned rows dropped or detached`
        );
      }

      const known = new Set(layout.tables.map((table) => table.name));

      const skippedTables = [...sourceTables.keys()]
        .filter((name) => !(known.has(name) || name === "schema_version"))
        .sort();

      if (skippedTables.length > 0) {
        log(
          `[legacy-import] Not in Postgres, skipped: ${skippedTables.join(", ")}`
        );
      }

      await tx.run(
        "INSERT INTO legacy_sqlite_imports (id, source_path, imported_at, table_counts) VALUES ($1, $2, $3, $4)",
        [
          crypto.randomUUID(),
          source,
          new Date().toISOString(),
          JSON.stringify(counts),
        ]
      );

      return { counts, orphans, skippedTables };
    });
  } finally {
    copy.close();
  }
}
