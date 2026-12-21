import { join } from "node:path";
import { AirinApiError, pathExists } from "@airin/core";
import type { SqlClient } from "@airin/core/sql";
import {
  insertJsonRows,
  JsonRowBatcher,
  orderByDependencies,
  qualifiedName,
  quoteIdent,
  readSchemaLayout,
  resetSequences,
  type TableLayout,
} from "@airin/db";
import {
  DATABASE_DUMP_MANIFEST,
  DATABASE_DUMP_VERSION,
  type DatabaseDumpManifest,
  type DumpSchema,
  type DumpTable,
  dumpTablePath,
  SANDBOX_SCHEMA,
  UNDUMPED_TABLES,
} from "./data-portability-db";
import {
  createSandboxSchema,
  validateSandboxSchema,
} from "./data-portability-db-sandbox";

const MAX_DUMP_MANIFEST_BYTES = 16 * 1024 * 1024;

function invalidDump(detail: string): never {
  throw new AirinApiError(
    `The database dump in this backup is invalid: ${detail}`,
    400
  );
}

// oxlint-disable-next-line anti-slop/no-unsafe-dictionary-type -- SQL rows are keyed by column names known only at runtime.
function isRecord(value: unknown): value is Record<string, unknown> {
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- Database driver and JSON values are untyped; this narrows them at the SQL boundary.
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Reads and checks `airin-db/schema.json` in a staged archive, if present. */
export async function readDatabaseDump(
  stagedRoot: string
): Promise<DatabaseDumpManifest | null> {
  const file = Bun.file(join(stagedRoot, DATABASE_DUMP_MANIFEST));

  if (!(await file.exists())) {
    return null;
  }

  if (file.size > MAX_DUMP_MANIFEST_BYTES) {
    invalidDump("schema.json is too large.");
  }

  let manifest: unknown;

  try {
    manifest = JSON.parse(await file.text());
  } catch {
    invalidDump("schema.json is not valid JSON.");
  }

  if (
    !(
      isRecord(manifest) &&
      manifest.kind === "airin-postgres-dump" &&
      Array.isArray(manifest.migrations) &&
      // oxlint-disable-next-line anti-slop/no-runtime-typeof -- Database driver and JSON values are untyped; this narrows them at the SQL boundary.
      manifest.migrations.every((id) => typeof id === "string") &&
      Array.isArray(manifest.schemas)
    )
  ) {
    invalidDump("schema.json has an invalid shape.");
  }

  if (manifest.version !== DATABASE_DUMP_VERSION) {
    invalidDump(`unsupported dump version ${String(manifest.version)}.`);
  }

  // SAFETY: SQL rows match the selected columns; the driver returns them untyped.
  // oxlint-disable-next-line anti-slop/no-chained-type-assertions -- Untyped SQL rows need a narrow compatibility cast.
  const dump = manifest as unknown as DatabaseDumpManifest;
  const names = new Set<string>();

  for (const schema of dump.schemas) {
    // oxlint-disable-next-line anti-slop/no-runtime-typeof -- Database driver and JSON values are untyped; this narrows them at the SQL boundary.
    if (!(isRecord(schema) && typeof schema.name === "string")) {
      invalidDump("a schema entry has an invalid shape.");
    }

    if (names.has(schema.name)) {
      invalidDump(`schema ${schema.name} appears twice.`);
    }

    names.add(schema.name);

    if (schema.name !== "public") {
      validateSandboxSchema(schema);
    }

    for (const table of schema.tables) {
      if (
        !(
          // oxlint-disable-next-line anti-slop/no-runtime-typeof -- Database driver and JSON values are untyped; this narrows them at the SQL boundary.
          typeof table.name === "string" &&
          Array.isArray(table.columns) &&
          table.columns.every(
            // oxlint-disable-next-line anti-slop/no-runtime-typeof -- Database driver and JSON values are untyped; this narrows them at the SQL boundary.
            (column) => isRecord(column) && typeof column.name === "string"
          )
        )
      ) {
        invalidDump(`a table in ${schema.name} has an invalid shape.`);
      }

      if (
        !(await pathExists(
          join(stagedRoot, dumpTablePath(schema.name, table.name))
        ))
      ) {
        invalidDump(`rows of ${schema.name}.${table.name} are missing.`);
      }
    }
  }

  return dump;
}

async function* readLines(path: string): AsyncGenerator<string> {
  const decoder = new TextDecoder();
  let pending = "";

  const reader = Bun.file(path).stream().getReader();

  for (;;) {
    const { done, value } = await reader.read();

    if (done) {
      break;
    }

    pending += decoder.decode(value, { stream: true });
    let index = pending.indexOf("\n");

    while (index >= 0) {
      const line = pending.slice(0, index);
      pending = pending.slice(index + 1);

      if (line) {
        yield line;
      }

      index = pending.indexOf("\n");
    }
  }

  pending += decoder.decode();

  if (pending) {
    yield pending;
  }
}

// oxlint-disable-next-line anti-slop/no-unsafe-dictionary-type -- SQL rows are keyed by column names known only at runtime.
type JsonRow = Record<string, unknown>;

/** Rows of a self-referencing table, each after the row it points at. */
function parentsFirst(
  rows: JsonRow[],
  keys: { columns: string[]; parentColumns: string[] }[]
): JsonRow[] {
  const id = (row: JsonRow, columns: string[]) =>
    JSON.stringify(columns.map((column) => row[column] ?? null));

  const byKey = keys.map(
    (key) => new Map(rows.map((row) => [id(row, key.parentColumns), row]))
  );

  const placed = new Set<JsonRow>();
  const ordered: JsonRow[] = [];

  const place = (row: JsonRow, depth: number) => {
    if (placed.has(row)) {
      return;
    }

    placed.add(row);

    for (const [index, key] of keys.entries()) {
      const parent = key.columns.every((column) => row[column] != null)
        ? byKey[index]?.get(id(row, key.columns))
        : undefined;

      if (parent && depth < 10_000) {
        place(parent, depth + 1);
      }
    }

    ordered.push(row);
  };

  for (const row of rows) {
    place(row, 0);
  }

  return ordered;
}

async function loadTable(
  tx: SqlClient,
  stagedRoot: string,
  schema: string,
  live: TableLayout,
  dumped: DumpTable,
  selfKeys: { columns: string[]; parentColumns: string[] }[]
): Promise<void> {
  const dumpedColumns = new Set(dumped.columns.map((column) => column.name));

  const names = live.columns
    .filter((column) => !column.generated && dumpedColumns.has(column.name))
    .map((column) => column.name);

  const path = join(stagedRoot, dumpTablePath(schema, dumped.name));

  const batcher = new JsonRowBatcher(async (rows) => {
    await insertJsonRows(tx, schema, live, names, rows);
  });

  const parse = (line: string, number: number): JsonRow => {
    let row: unknown;

    try {
      row = JSON.parse(line);
    } catch {
      // oxlint-disable-next-line anti-slop/no-known-value-widening -- The explicit type names the shape this helper exposes.
      row = null;
    }

    return isRecord(row)
      ? row
      : invalidDump(`line ${number} of ${schema}.${dumped.name} is not a row.`);
  };

  let number = 0;

  if (selfKeys.length === 0) {
    for await (const line of readLines(path)) {
      number += 1;
      parse(line, number);
      await batcher.add(line);
    }
  } else {
    const rows: JsonRow[] = [];

    for await (const line of readLines(path)) {
      number += 1;
      rows.push(parse(line, number));
    }

    for (const row of parentsFirst(rows, selfKeys)) {
      await batcher.add(JSON.stringify(row));
    }
  }

  await batcher.finish();
  await resetSequences(tx, schema, live);
}

/**
 * Inserts the dumped rows of the named `public` tables into an empty
 * database (the secrets pre-check loads its tables into a scratch one).
 */
export async function loadPublicTables(
  tx: SqlClient,
  stagedRoot: string,
  dump: DatabaseDumpManifest,
  names: readonly string[]
): Promise<void> {
  const layout = await readSchemaLayout(tx, "public");

  const dumped = new Map(
    (dump.schemas.find((schema) => schema.name === "public")?.tables ?? []).map(
      (table) => [table.name, table]
    )
  );

  for (const table of layout.tables) {
    const rows = dumped.get(table.name);

    if (rows && names.includes(table.name)) {
      await loadTable(tx, stagedRoot, "public", table, rows, []);
    }
  }
}

/**
 * Replaces the live database with the dump, inside the caller's transaction:
 * clears `public`, drops and recreates plugin sandbox schemas, inserts every
 * row parents first and moves sequences past the restored ids. Without a
 * dump the database ends up empty, as a restored root without a database
 * file did before. Sandbox schemas go through `sandboxTx`: a transaction on
 * the separate sandbox database when SANDBOX_DATABASE_URL is set.
 */
export async function restoreDatabaseDump(
  tx: SqlClient,
  stagedRoot: string,
  dump: DatabaseDumpManifest | null,
  sandboxTx: SqlClient = tx
): Promise<void> {
  const applied = new Set(
    (await tx.many<{ id: string }>("SELECT id FROM schema_migrations")).map(
      (row) => row.id
    )
  );

  const newer = dump?.migrations.filter((id) => !applied.has(id)) ?? [];

  if (newer.length > 0) {
    throw new AirinApiError(
      `This backup comes from a newer Airin version (database migrations ${newer.join(", ")}). Update Airin, then restore it.`,
      400
    );
  }

  const layout = await readSchemaLayout(tx, "public");
  const liveTables = new Map(layout.tables.map((table) => [table.name, table]));
  const publicDump = dump?.schemas.find((schema) => schema.name === "public");

  for (const table of publicDump?.tables ?? []) {
    if (!liveTables.has(table.name) || UNDUMPED_TABLES.has(table.name)) {
      invalidDump(`table ${table.name} does not exist in this version.`);
    }
  }

  const liveSandboxes = await sandboxTx.many<{ name: string }>(
    "SELECT nspname AS name FROM pg_namespace WHERE nspname LIKE 'airin\\_sbx\\_%'"
  );

  for (const { name } of liveSandboxes) {
    await sandboxTx.exec(`DROP SCHEMA ${quoteIdent(name)} CASCADE`);
  }

  const cleared = layout.tables.filter(
    (table) => !UNDUMPED_TABLES.has(table.name)
  );

  if (cleared.length > 0) {
    await tx.exec(
      `TRUNCATE ${cleared.map((table) => qualifiedName("public", table.name)).join(", ")} RESTART IDENTITY`
    );
  }

  const dumpedPublic = new Map(
    (publicDump?.tables ?? []).map((table) => [table.name, table])
  );

  for (const table of layout.tables) {
    const dumped = dumpedPublic.get(table.name);

    if (dumped) {
      const selfKeys = layout.foreignKeys.filter(
        (key) => key.table === table.name && key.parentTable === table.name
      );

      await loadTable(tx, stagedRoot, "public", table, dumped, selfKeys);
    }
  }

  for (const schema of dump?.schemas ?? []) {
    if (schema.name !== "public" && SANDBOX_SCHEMA.test(schema.name)) {
      await restoreSandboxSchema(sandboxTx, stagedRoot, schema);
    }
  }
}

async function restoreSandboxSchema(
  tx: SqlClient,
  stagedRoot: string,
  schema: DumpSchema
): Promise<void> {
  await createSandboxSchema(tx, schema, async () => {
    const layout = await readSchemaLayout(tx, schema.name);
    const live = new Map(layout.tables.map((table) => [table.name, table]));

    const dumped = orderByDependencies(
      schema.tables,
      schema.tables.flatMap((table) =>
        table.foreignKeys.map((key) => ({ ...key, table: table.name }))
      )
    );

    for (const table of dumped) {
      const target = live.get(table.name);

      if (target) {
        await loadTable(
          tx,
          stagedRoot,
          schema.name,
          target,
          table,
          table.foreignKeys.filter((key) => key.parentTable === table.name)
        );
      }
    }
  });
}
