import { Database } from "bun:sqlite";
import { existsSync, renameSync } from "node:fs";
import type { SqlClient, SqlParam } from "@airin/core/sql";
import { quoteIdent } from "./sandbox-client";

/**
 * One-time move of a pre-Postgres sandbox (one SQLite file per plugin, one
 * per org for the agent SQL tool) into its Postgres schema. Generic: every
 * table is copied. A table the sandbox already has (a plugin's migrations
 * created it) receives the rows of the columns both share; any other table
 * is created with mapped types (INTEGER → bigint, REAL → double precision,
 * BLOB → bytea, anything else → text) and its primary key. The file is then
 * renamed to `<file>.migrated`. Failures roll the copy back, are logged, and
 * leave the file in place for the next attempt.
 */

// The old host's migration ledger; the Postgres sandbox keeps its own.
const SKIPPED_TABLES = new Set(["_airin_plugin_migrations"]);

const ROWS_PER_INSERT = 200;

interface ColumnInfo {
  name: string;
  pk: number;
  type: string;
}

function mapSqliteType(declared: string): string {
  const type = declared.toUpperCase();

  if (type.includes("INT")) {
    return "BIGINT";
  }

  if (type.includes("REAL") || type.includes("FLOA") || type.includes("DOUB")) {
    return "DOUBLE PRECISION";
  }

  if (type.includes("BLOB")) {
    return "BYTEA";
  }

  return "TEXT";
}

/** Parents before children, so foreign keys hold while rows go in. */
function orderByForeignKeys(source: Database, tables: string[]): string[] {
  const parents = new Map(
    tables.map((table) => [
      table,

      // SAFETY: SQL rows match the selected columns; the driver returns them untyped.
      (
        source
          .query(`PRAGMA foreign_key_list(${quoteIdent(table)})`)
          .all() as Array<{ table: string }>
      )
        .map((row) => row.table)
        .filter((parent) => parent !== table && tables.includes(parent)),
    ])
  );

  const ordered: string[] = [];

  const visit = (table: string, path: Set<string>) => {
    if (ordered.includes(table) || path.has(table)) {
      return;
    }

    path.add(table);

    for (const parent of parents.get(table) ?? []) {
      visit(parent, path);
    }

    ordered.push(table);
  };

  for (const table of tables) {
    visit(table, new Set());
  }

  return ordered;
}

async function copyTable(
  source: Database,
  tx: SqlClient,
  table: string
): Promise<number> {
  // SAFETY: SQL rows match the selected columns; the driver returns them untyped.
  const columns = source
    .query(`PRAGMA table_info(${quoteIdent(table)})`)
    .all() as ColumnInfo[];

  const targetTypes = new Map(
    (
      await tx.many<{ name: string; type: string }>(
        `SELECT column_name AS name, udt_name AS type FROM information_schema.columns
          WHERE table_schema = current_schema() AND table_name = $1`,
        [table]
      )
    ).map((row) => [row.name, row.type])
  );

  const existing = new Set(targetTypes.keys());

  if (existing.size === 0) {
    const keys = columns
      .filter((column) => column.pk > 0)
      .sort((a, b) => a.pk - b.pk)
      .map((column) => quoteIdent(column.name));

    const definitions = columns.map(
      (column) => `${quoteIdent(column.name)} ${mapSqliteType(column.type)}`
    );

    if (keys.length > 0) {
      definitions.push(`PRIMARY KEY (${keys.join(", ")})`);
    }

    await tx.exec(
      `CREATE TABLE ${quoteIdent(table)} (${definitions.join(", ")})`
    );

    for (const column of columns) {
      existing.add(column.name);
    }
  }

  const shared = columns
    .map((column) => column.name)
    .filter((name) => existing.has(name));

  if (shared.length === 0) {
    return 0;
  }

  const select = source.query(
    `SELECT ${shared.map(quoteIdent).join(", ")} FROM ${quoteIdent(table)}`
  );

  // Bun.SQL JSON-encodes a string bound straight to json/jsonb: go via text.
  const casts = shared.map((name) => {
    const type = targetTypes.get(name);

    return type === "json" || type === "jsonb" ? `::text::${type}` : "";
  });

  const head = `INSERT INTO ${quoteIdent(table)} (${shared.map(quoteIdent).join(", ")}) VALUES `;
  let batch: SqlParam[][] = [];
  let copied = 0;

  const flush = async () => {
    if (batch.length === 0) {
      return;
    }

    const params = batch.flat();

    const tuples = batch.map(
      (_row, rowIndex) =>
        `(${shared.map((_name, column) => `$${rowIndex * shared.length + column + 1}${casts[column]}`).join(", ")})`
    );

    copied += await tx.run(
      `${head}${tuples.join(", ")} ON CONFLICT DO NOTHING`,
      params
    );
    batch = [];
  };

  // SAFETY: SQL rows match the selected columns; the driver returns them untyped.
  for (const row of select.iterate() as Iterable<Record<string, SqlParam>>) {
    batch.push(shared.map((name) => row[name] ?? null));

    if (batch.length >= ROWS_PER_INSERT) {
      await flush();
    }
  }

  await flush();

  return copied;
}

function retire(path: string): void {
  renameSync(path, `${path}.migrated`);

  for (const suffix of ["-wal", "-shm"]) {
    if (existsSync(`${path}${suffix}`)) {
      renameSync(`${path}${suffix}`, `${path}.migrated${suffix}`);
    }
  }
}

/** Copies the SQLite file into the sandbox once. Returns true when it did. */
export async function importLegacySandboxFile(
  sandbox: SqlClient,
  path: string
): Promise<boolean> {
  if (!existsSync(path)) {
    return false;
  }

  try {
    const source = new Database(path);

    try {
      const tables =
        // SAFETY: SQL rows match the selected columns; the driver returns them untyped.
        (
          source
            .query(
              "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
            )
            .all() as Array<{ name: string }>
        )
          .map((row) => row.name)
          .filter((name) => !SKIPPED_TABLES.has(name));

      const ordered = orderByForeignKeys(source, tables);
      let rows = 0;

      await sandbox.transaction(async (tx) => {
        for (const table of ordered) {
          rows += await copyTable(source, tx, table);
        }
      });
      console.info(
        `[sql-sandbox] imported ${ordered.length} table(s), ${rows} row(s) from ${path}`
      );
    } finally {
      source.close();
    }

    retire(path);

    return true;
  } catch (error) {
    console.warn(
      `[sql-sandbox] could not import legacy SQLite file ${path}; it is kept for the next attempt:`,
      error instanceof Error ? error.message : error
    );

    return false;
  }
}
