import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import type { SqlClient } from "@airin/core/sql";
import {
  qualifiedName,
  readSchemaLayout,
  type TableLayout,
} from "@airin/db";

/** Top-level archive folder that holds the database dump. */
export const DATABASE_DUMP_DIR = "airin-db";

export const DATABASE_DUMP_MANIFEST = `${DATABASE_DUMP_DIR}/schema.json`;

export const DATABASE_DUMP_VERSION = 1;

/** Bookkeeping that describes this database, not the data in it. */
export const UNDUMPED_TABLES = new Set([
  "schema_migrations",
  "legacy_sqlite_imports",
]);

/** Plugin sandboxes live in their own schemas (see plugin-service). */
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

export interface DumpGrant {
  grantee: string;
  privilege: string;
}

export interface DumpTable {
  columns: DumpColumn[];
  /** Plain column indexes and unique constraints (sandbox schemas only). */
  indexes: DumpIndex[];
  foreignKeys: DumpForeignKey[];
  grants: DumpGrant[];
  name: string;
  primaryKey: string[];
  rows: number;
}

export interface DumpSchema {
  grants: DumpGrant[];
  name: string;
  owner: string;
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
      columns: JSON.parse(row.columns ?? "[]") as string[],
      name: row.name,
      unique: row.unique,
    });
    byTable.set(row.table_name, list);
  }

  return byTable;
}

async function readGrants(
  tx: SqlClient,
  schema: string
): Promise<{ schema: DumpGrant[]; tables: Map<string, DumpGrant[]> }> {
  const rows = await tx.many<{
    grantee: string;
    privilege: string;
    table_name: string | null;
  }>(
    `SELECT NULL AS table_name, g.grantee::regrole::text AS grantee,
            g.privilege_type AS privilege
       FROM pg_namespace n, aclexplode(n.nspacl) AS g
      WHERE n.nspname = $1 AND g.grantee <> 0 AND g.grantee <> n.nspowner
     UNION ALL
     SELECT c.relname, g.grantee::regrole::text, g.privilege_type
       FROM pg_class c
       JOIN pg_namespace n ON n.oid = c.relnamespace,
            aclexplode(c.relacl) AS g
      WHERE n.nspname = $1 AND c.relkind IN ('r', 'p')
        AND g.grantee <> 0 AND g.grantee <> c.relowner`,
    [schema]
  );
  const tables = new Map<string, DumpGrant[]>();
  const schemaGrants: DumpGrant[] = [];

  for (const row of rows) {
    const grant = { grantee: row.grantee, privilege: row.privilege };

    if (row.table_name === null) {
      schemaGrants.push(grant);
    } else {
      tables.set(row.table_name, [
        ...(tables.get(row.table_name) ?? []),
        grant,
      ]);
    }
  }

  return { schema: schemaGrants, tables };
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
  const grants = withDdl
    ? await readGrants(tx, schema)
    : { schema: [], tables: new Map<string, DumpGrant[]>() };
  const owner = await tx.one<{ owner: string }>(
    "SELECT nspowner::regrole::text AS owner FROM pg_namespace WHERE nspname = $1",
    [schema]
  );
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
      join(dir, encodeURIComponent(schema), `${encodeURIComponent(table.name)}.jsonl`)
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
      grants: grants.tables.get(table.name) ?? [],
      indexes: indexes.get(table.name) ?? [],
      name: table.name,
      primaryKey: withDdl ? primaryKeyOf(table) : [],
      rows,
    });
  }

  return {
    grants: grants.schema,
    name: schema,
    owner: owner?.owner ?? "",
    tables,
  };
}

/**
 * Writes a consistent dump of `public` and every plugin sandbox schema to
 * `<parent>/airin-db/`. One repeatable-read snapshot covers every table.
 * Returns the archive paths it wrote.
 */
export async function writeDatabaseDump(
  sql: SqlClient,
  parent: string
): Promise<string[]> {
  const dir = join(parent, DATABASE_DUMP_DIR);
  await mkdir(dir, { mode: 0o700, recursive: true });

  const manifest = await sql.transaction(async (tx) => {
    await tx.exec(
      "SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY"
    );
    const migrations = (
      await tx.many<{ id: string }>(
        "SELECT id FROM schema_migrations ORDER BY id"
      )
    ).map((row) => row.id);
    const sandboxes = (
      await tx.many<{ name: string }>(
        "SELECT nspname AS name FROM pg_namespace WHERE nspname LIKE 'airin\\_sbx\\_%' ORDER BY nspname"
      )
    )
      .map((row) => row.name)
      .filter((name) => SANDBOX_SCHEMA.test(name));
    const schemas = [await dumpSchema(tx, "public", dir, false)];

    for (const name of sandboxes) {
      schemas.push(await dumpSchema(tx, name, dir, true));
    }

    return {
      kind: "airin-postgres-dump",
      migrations,
      schemas,
      version: DATABASE_DUMP_VERSION,
    } satisfies DatabaseDumpManifest;
  });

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
