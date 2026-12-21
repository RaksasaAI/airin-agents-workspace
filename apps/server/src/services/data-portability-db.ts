import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import type { SqlClient } from "@airin/core/sql";
import { qualifiedName, readSchemaLayout, type TableLayout } from "@airin/db";

/** Top-level archive folder that holds the database dump. */
export const DATABASE_DUMP_DIR = "airin-db";

export const DATABASE_DUMP_MANIFEST = `${DATABASE_DUMP_DIR}/schema.json`;

export const DATABASE_DUMP_VERSION = 1;

/** Bookkeeping that describes this database, not the data in it. */
export const UNDUMPED_TABLES = new Set([
  "schema_migrations",
  "legacy_sqlite_imports",
]);

/** SQL sandboxes (plugin data, the agent `sqlite` tool) live in these. */
export const SANDBOX_SCHEMA = /^airin_sbx_[a-z0-9_]{1,50}$/;

export interface DumpColumn {
  default: string | null;
  identity: boolean;
  name: string;
  notNull: boolean;
  type: string;
}

export interface DumpIndex {
  columns: string[];
  name: string;
  unique: boolean;
}

export interface DumpForeignKey {
  columns: string[];
  onDelete: string;
  parentColumns: string[];
  parentTable: string;
}

export interface DumpTable {
  columns: DumpColumn[];
  foreignKeys: DumpForeignKey[];
  /** Plain column indexes and unique constraints (sandbox schemas only). */
  indexes: DumpIndex[];
  name: string;
  primaryKey: string[];
  rows: number;
}

/**
 * A sandbox schema is recreated owned by the app's database user; the
 * sandbox provider hands it (and its tables) to the sandbox's own role the
 * next time a plugin or the agent opens it (provisionPostgresSandbox).
 */
export interface DumpSchema {
  name: string;
  tables: DumpTable[];
}

/**
 * The database part of an export: what `schema.json` describes. Every table
 * has a `<schema>/<table>.jsonl` file beside it, one `row_to_json` per line.
 */
export interface DatabaseDumpManifest {
  kind: "airin-postgres-dump";
  migrations: string[];
  schemas: DumpSchema[];
  version: number;
}

export function dumpTablePath(schema: string, table: string): string {
  return `${DATABASE_DUMP_DIR}/${encodeURIComponent(schema)}/${encodeURIComponent(table)}.jsonl`;
}

const PAGE_ROWS = 1000;

/** Rows in physical order, paged by ctid: no sort, no OFFSET rescans. */
async function writeTableRows(
  tx: SqlClient,
  schema: string,
  table: string,
  path: string
): Promise<number> {
  const writer = Bun.file(path).writer();
  const target = qualifiedName(schema, table);
  let after = "(0,0)";
  let rows = 0;

  try {
    for (;;) {
      const page = await tx.many<{ c: string; j: string }>(
        `SELECT ctid::text AS c, row_to_json(t)::text AS j FROM ${target} AS t WHERE ctid > $1::tid ORDER BY ctid LIMIT ${PAGE_ROWS}`,
        [after]
      );

      for (const row of page) {
        writer.write(`${row.j}\n`);
      }

      rows += page.length;
      await writer.flush();

      if (page.length < PAGE_ROWS) {
        return rows;
      }

      after = page.at(-1)?.c ?? after;
    }
  } finally {
    await writer.end();
  }
}

async function readIndexes(
  tx: SqlClient,
  schema: string
): Promise<Map<string, DumpIndex[]>> {
  const rows = await tx.many<{
    columns: string | null;
    name: string;
    table_name: string;
    unique: boolean;
  }>(
    `SELECT t.relname AS table_name, ic.relname AS name, i.indisunique AS unique,
            (SELECT json_agg(a.attname ORDER BY k.ord)
               FROM unnest(i.indkey::int2[]) WITH ORDINALITY AS k(attnum, ord)
               JOIN pg_attribute a ON a.attrelid = i.indrelid
                AND a.attnum = k.attnum)::text AS columns
       FROM pg_index i
       JOIN pg_class t ON t.oid = i.indrelid
       JOIN pg_class ic ON ic.oid = i.indexrelid
       JOIN pg_namespace n ON n.oid = t.relnamespace
      WHERE n.nspname = $1 AND NOT i.indisprimary
        AND i.indexprs IS NULL AND i.indpred IS NULL
        AND NOT (0 = ANY (i.indkey::int2[]))
      ORDER BY t.relname, ic.relname`,
    [schema]
  );

  const byTable = new Map<string, DumpIndex[]>();

  for (const row of rows) {
    const list = byTable.get(row.table_name) ?? [];
    list.push({
      // SAFETY: SQL rows match the selected columns; the driver returns them untyped.
      columns: JSON.parse(row.columns ?? "[]") as string[],
      name: row.name,
      unique: row.unique,
    });
    byTable.set(row.table_name, list);
  }

  return byTable;
}

function primaryKeyOf(table: TableLayout): string[] {
  const definition = table.constraints.find((c) => c.type === "p")?.definition;
  const match = definition?.match(/^PRIMARY KEY \((.+)\)$/);

  return (
    match?.[1]?.split(",").map((part) => part.trim().replace(/^"|"$/g, "")) ??
    []
  );
}

async function dumpSchema(
  tx: SqlClient,
  schema: string,
  dir: string,
  withDdl: boolean
): Promise<DumpSchema> {
  const layout = await readSchemaLayout(tx, schema);
  const indexes = withDdl ? await readIndexes(tx, schema) : new Map();
  await mkdir(join(dir, encodeURIComponent(schema)), {
    mode: 0o700,
    recursive: true,
  });
  const tables: DumpTable[] = [];

  for (const table of layout.tables) {
    if (schema === "public" && UNDUMPED_TABLES.has(table.name)) {
      continue;
    }

    const rows = await writeTableRows(
      tx,
      schema,
      table.name,
      join(
        dir,
        encodeURIComponent(schema),
        `${encodeURIComponent(table.name)}.jsonl`
      )
    );

    tables.push({
      columns: table.columns
        .filter((column) => !column.generated)
        .map((column) => ({
          default: column.default,
          identity: column.identity !== "",
          name: column.name,
          notNull: column.notNull,
          type: column.type,
        })),
      foreignKeys: withDdl
        ? layout.foreignKeys
            .filter((key) => key.table === table.name)
            .map(({ columns, onDelete, parentColumns, parentTable }) => ({
              columns,
              onDelete,
              parentColumns,
              parentTable,
            }))
        : [],
      indexes: indexes.get(table.name) ?? [],
      name: table.name,
      primaryKey: withDdl ? primaryKeyOf(table) : [],
      rows,
    });
  }

  return { name: schema, tables };
}

const LIST_SANDBOX_SCHEMAS =
  "SELECT nspname AS name FROM pg_namespace WHERE nspname LIKE 'airin\\_sbx\\_%' ORDER BY nspname";

async function dumpSandboxSchemas(
  tx: SqlClient,
  dir: string
): Promise<DumpSchema[]> {
  const names = (await tx.many<{ name: string }>(LIST_SANDBOX_SCHEMAS))
    .map((row) => row.name)
    .filter((name) => SANDBOX_SCHEMA.test(name));

  const schemas: DumpSchema[] = [];

  for (const name of names) {
    schemas.push(await dumpSchema(tx, name, dir, true));
  }

  return schemas;
}

/**
 * Writes a consistent dump of `public` and every SQL sandbox schema to
 * `<parent>/airin-db/`. One repeatable-read snapshot covers every table.
 * With a separate sandbox database (SANDBOX_DATABASE_URL) the sandbox
 * schemas are read from it in a second snapshot: Postgres has no snapshot
 * across databases. Returns the archive paths it wrote.
 */
export async function writeDatabaseDump(
  sql: SqlClient,
  parent: string,
  sandboxSql?: SqlClient
): Promise<string[]> {
  const dir = join(parent, DATABASE_DUMP_DIR);
  await mkdir(dir, { mode: 0o700, recursive: true });

  const manifest = await sql.transaction(async (tx) => {
    await tx.exec("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY");

    const migrations = (
      await tx.many<{ id: string }>(
        "SELECT id FROM schema_migrations ORDER BY id"
      )
    ).map((row) => row.id);

    const schemas = [await dumpSchema(tx, "public", dir, false)];

    if (!sandboxSql) {
      schemas.push(...(await dumpSandboxSchemas(tx, dir)));
    }

    return {
      kind: "airin-postgres-dump",
      migrations,
      schemas,
      version: DATABASE_DUMP_VERSION,
    } satisfies DatabaseDumpManifest;
  });

  if (sandboxSql) {
    manifest.schemas.push(
      ...(await sandboxSql.transaction(async (tx) => {
        await tx.exec(
          "SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY"
        );

        return await dumpSandboxSchemas(tx, dir);
      }))
    );
  }

  await Bun.write(
    join(parent, DATABASE_DUMP_MANIFEST),
    JSON.stringify(manifest, null, 2)
  );

  return [
    DATABASE_DUMP_MANIFEST,
    ...manifest.schemas.flatMap((schema) =>
      schema.tables.map((table) => dumpTablePath(schema.name, table.name))
    ),
  ];
}
