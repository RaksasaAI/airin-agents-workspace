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
  type DatabaseDumpManifest,
  DATABASE_DUMP_VERSION,
  type DumpSchema,
  type DumpTable,
  dumpTablePath,
  SANDBOX_SCHEMA,
  UNDUMPED_TABLES,
} from "./data-portability-db";
import { createSandboxSchema, validateSandboxSchema } from "./data-portability-db-sandbox";

const MAX_DUMP_MANIFEST_BYTES = 16 * 1024 * 1024;

function invalidDump(detail: string): never {
  throw new AirinApiError(`The database dump in this backup is invalid: ${detail}`, 400);
}

function isRecord(value: unknown): value is Record<string, unknown> {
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
      manifest.migrations.every((id) => typeof id === "string") &&
      Array.isArray(manifest.schemas)
    )
  ) {
    invalidDump("schema.json has an invalid shape.");
  }

  if (manifest.version !== DATABASE_DUMP_VERSION) {
    invalidDump(`unsupported dump version ${String(manifest.version)}.`);
  }

  const dump = manifest as unknown as DatabaseDumpManifest;
  const names = new Set<string>();

  for (const schema of dump.schemas) {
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
          typeof table.name === "string" &&
          Array.isArray(table.columns) &&
          table.columns.every(
            (column) => isRecord(column) && typeof column.name === "string"
          )
        )
      ) {
        invalidDump(`a table in ${schema.name} has an invalid shape.`);
      }

      if (!(await pathExists(join(stagedRoot, dumpTablePath(schema.name, table.name))))) {
        invalidDump(`rows of ${schema.name}.${table.name} are missing.`);
      }
    }
  }

  return dump;
}

async function* readLines(path: string): AsyncGenerator<string> {
  const decoder = new TextDecoder();
  let pending = "";

  for await (const chunk of Bun.file(path).stream()) {
    pending += decoder.decode(chunk, { stream: true });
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

type JsonRow = Record<string, unknown>;

/** Rows of a self-referencing table, each after the row it points at. */
function parentsFirst(rows: JsonRow[], keys: { columns: string[]; parentColumns: string[] }[]): JsonRow[] {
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
 * Replaces the live database with the dump, inside the caller's transaction:
 * clears `public`, drops and recreates plugin sandbox schemas, inserts every
 * row parents first and moves sequences past the restored ids. Without a
 * dump the database ends up empty, as a restored root without a database
 * file did before.
 */
export async function restoreDatabaseDump(
  tx: SqlClient,
  stagedRoot: string,
  dump: DatabaseDumpManifest | null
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

  const liveSandboxes = await tx.many<{ name: string }>(
    "SELECT nspname AS name FROM pg_namespace WHERE nspname LIKE 'airin\\_sbx\\_%'"
  );

  for (const { name } of liveSandboxes) {
    await tx.exec(`DROP SCHEMA ${quoteIdent(name)} CASCADE`);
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
      await restoreSandboxSchema(tx, stagedRoot, schema);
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

/** Publications the live install allows now, read before it is replaced. */
export async function readPermittedPublications(
  sql: SqlClient
): Promise<Set<string>> {
  const rows = await sql.many<{
    id: string;
    org_id: string;
    resource_id: string;
    resource_kind: string;
  }>("SELECT id, org_id, resource_kind, resource_id FROM org_shared_resources");

  return new Set(
    rows.map((row) =>
      JSON.stringify([row.id, row.org_id, row.resource_kind, row.resource_id])
    )
  );
}

/**
 * A backup must not bring back a publication revoked since it was taken,
 * and restored plugins stay disabled until an admin enables them again.
 */
export async function sanitizeRestoredDatabase(
  tx: SqlClient,
  permittedPublications: ReadonlySet<string>
): Promise<void> {
  const publications = await tx.many<{
    id: string;
    org_id: string;
    resource_id: string;
    resource_kind: string;
  }>("SELECT id, org_id, resource_kind, resource_id FROM org_shared_resources");

  for (const publication of publications) {
    const key = JSON.stringify([
      publication.id,
      publication.org_id,
      publication.resource_kind,
      publication.resource_id,
    ]);

    if (!permittedPublications.has(key)) {
      await tx.run("DELETE FROM org_shared_resources WHERE id = $1", [
        publication.id,
      ]);
    }
  }

  await tx.run(
    `UPDATE org_plugins
        SET lifecycle_state = 'disabled', pending_operation = NULL,
            revision = revision + 1, updated_at = $1
      WHERE lifecycle_state <> 'retained'`,
    [new Date().toISOString()]
  );
}
