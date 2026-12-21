import { Database } from "bun:sqlite";
import { copyFileSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { migrateDatabase } from "../migrate";
import type {
  ColumnLayout,
  ForeignKeyLayout,
  SchemaLayout,
  TableLayout,
} from "./table-layout";

/**
 * A private, fully migrated copy of an old SQLite database. The original
 * file (and its WAL) is copied first and never opened, so the import cannot
 * change it.
 */
export function openMigratedCopy(sqlitePath: string): {
  close: () => void;
  db: Database;
} {
  const dir = mkdtempSync(join(tmpdir(), "airin-legacy-import-"));
  const copy = join(dir, basename(sqlitePath));

  try {
    copyFileSync(sqlitePath, copy);

    // Committed pages can still sit in the WAL; the copy replays them.
    if (existsSync(`${sqlitePath}-wal`)) {
      copyFileSync(`${sqlitePath}-wal`, `${copy}-wal`);
    }

    // The old migrations expect plain numbers; reading then needs bigints
    // so millisecond values and large ids keep every digit.
    const migrating = new Database(copy);

    try {
      migrateDatabase(migrating);
    } finally {
      migrating.close();
    }

    const db = new Database(copy, { safeIntegers: true });

    try {
      // Orphans are cleaned below with the Postgres foreign keys, which can
      // be stricter than the ones an old SQLite table was created with.
      db.exec("PRAGMA foreign_keys = OFF");
    } catch (error) {
      db.close();
      throw error;
    }

    // oxlint-disable-next-line anti-slop/no-known-value-widening -- The explicit type names the shape this helper exposes.
    return {
      close: () => {
        db.close();
        rmSync(dir, { force: true, recursive: true });
      },
      db,
    };
  } catch (error) {
    rmSync(dir, { force: true, recursive: true });
    throw error;
  }
}

const quote = (name: string) => `"${name.replaceAll('"', '""')}"`;

/** Column names of every table in the SQLite file. */
export function sqliteTables(db: Database): Map<string, Set<string>> {
  const tables = new Map<string, Set<string>>();

  const names = db
    .query<{ name: string }, []>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'"
    )
    .all();

  for (const { name } of names) {
    const columns = db
      .query<{ name: string }, []>(`PRAGMA table_info(${quote(name)})`)
      .all();

    tables.set(name, new Set(columns.map((column) => column.name)));
  }

  return tables;
}

function orphanCondition(
  key: ForeignKeyLayout,
  tables: Map<string, Set<string>>
): string | null {
  const child = tables.get(key.table);

  if (!(child && key.columns.every((column) => child.has(column)))) {
    return null;
  }

  const set = key.columns
    .map((column) => `c.${quote(column)} IS NOT NULL`)
    .join(" AND ");

  const parent = tables.get(key.parentTable);

  // Without the parent table the Postgres parent stays empty: every
  // reference is an orphan.
  if (!(parent && key.parentColumns.every((column) => parent.has(column)))) {
    return set;
  }

  const match = key.columns
    .map(
      (column, index) =>
        `p.${quote(key.parentColumns[index] ?? column)} = c.${quote(column)}`
    )
    .join(" AND ");

  return `${set} AND NOT EXISTS (SELECT 1 FROM ${quote(key.parentTable)} AS p WHERE ${match})`;
}

/**
 * Rows whose parent is gone cannot be inserted with foreign keys checked.
 * SQLite only enforced keys on connections that turned them on, so old
 * files can hold such rows. They get what ON DELETE would have done:
 * SET NULL clears the reference, anything else drops the row, repeated
 * until a pass changes nothing (a dropped row can orphan its children).
 */
export function removeOrphans(
  db: Database,
  layout: SchemaLayout
): Map<string, number> {
  const tables = sqliteTables(db);
  const removed = new Map<string, number>();

  const nullable = new Map(
    layout.tables.map((table) => [
      table.name,
      new Set(
        table.columns
          .filter((column) => !column.notNull)
          .map((column) => column.name)
      ),
    ])
  );

  for (let pass = 0; pass < 50; pass += 1) {
    let changed = 0;

    for (const key of layout.foreignKeys) {
      const condition = orphanCondition(key, tables);

      if (!condition) {
        continue;
      }

      const target = quote(key.table);

      const setNull =
        key.onDelete === "n" &&
        key.columns.every((column) => nullable.get(key.table)?.has(column));

      const where = `rowid IN (SELECT c.rowid FROM ${target} AS c WHERE ${condition})`;

      const result = setNull
        ? db.run(
            `UPDATE ${target} SET ${key.columns.map((column) => `${quote(column)} = NULL`).join(", ")} WHERE ${where}`
          )
        : db.run(`DELETE FROM ${target} WHERE ${where}`);

      if (result.changes > 0) {
        changed += result.changes;
        removed.set(key.table, (removed.get(key.table) ?? 0) + result.changes);
      }
    }

    if (changed === 0) {
      break;
    }
  }

  return removed;
}

const INTEGER_TYPES = new Set(["bigint", "integer", "smallint"]);

const NUL = /\u0000/g;

function hex(bytes: Uint8Array): string {
  return `\\x${Buffer.from(bytes).toString("hex")}`;
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- Accepts untyped SQL driver or JSON values and narrows them here.
function invalid(table: string, column: ColumnLayout, value: unknown): never {
  throw new Error(
    `Legacy import: ${table}.${column.name} holds ${JSON.stringify(String(value))}, which is not a ${column.type}.`
  );
}

/**
 * SQLite stores any value in any column. Converts one to what the Postgres
 * column accepts, as JSON-safe text or number.
 */
export function coerceValue(
  table: string,
  column: ColumnLayout,
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- Accepts untyped SQL driver or JSON values and narrows them here.
  value: unknown
  // oxlint-disable-next-line anti-slop/no-unknown-returns -- Returns untyped SQL or JSON values that the caller decodes.
): unknown {
  if (value === null || value === undefined) {
    // oxlint-disable-next-line anti-slop/no-known-value-widening -- The explicit type names the shape this helper exposes.
    return null;
  }

  const type = column.type;

  if (INTEGER_TYPES.has(type)) {
    // oxlint-disable-next-line anti-slop/no-runtime-typeof -- Database driver and JSON values are untyped; this narrows them at the SQL boundary.
    if (typeof value === "bigint") {
      return value.toString();
    }

    const number =
      // oxlint-disable-next-line anti-slop/no-runtime-typeof -- Database driver and JSON values are untyped; this narrows them at the SQL boundary.
      typeof value === "number" ? value : Number(String(value).trim());

    if (!Number.isFinite(number)) {
      return column.notNull ? invalid(table, column, value) : null;
    }

    return Math.round(number);
  }

  if (
    type === "double precision" ||
    type === "real" ||
    type.startsWith("numeric")
  ) {
    // oxlint-disable-next-line anti-slop/no-runtime-typeof -- Database driver and JSON values are untyped; this narrows them at the SQL boundary.
    const number = Number(typeof value === "bigint" ? value : String(value));

    if (!Number.isFinite(number)) {
      return column.notNull ? invalid(table, column, value) : null;
    }

    // oxlint-disable-next-line anti-slop/no-runtime-typeof -- Database driver and JSON values are untyped; this narrows them at the SQL boundary.
    return typeof value === "bigint" ? value.toString() : number;
  }

  if (type === "boolean") {
    // oxlint-disable-next-line anti-slop/no-known-value-widening -- The explicit type names the shape this helper exposes.
    return !(value === 0 || value === 0n || value === "0" || value === "");
  }

  if (type === "bytea") {
    return hex(
      value instanceof Uint8Array ? value : Buffer.from(String(value), "utf8")
    );
  }

  const text =
    value instanceof Uint8Array
      ? Buffer.from(value).toString("utf8")
      : String(value);

  // Postgres text cannot hold NUL; SQLite can.
  return text.replace(NUL, "");
}

// oxlint-disable-next-line anti-slop/no-unsafe-dictionary-type -- SQL rows are keyed by column names known only at runtime.
type SqliteRow = Record<string, unknown>;

/** Self-referencing rows must follow the row they point at. */
function parentsFirst(rows: SqliteRow[], keys: ForeignKeyLayout[]) {
  const id = (row: SqliteRow, columns: string[]) =>
    JSON.stringify(columns.map((column) => String(row[column] ?? "")));

  const ordered: SqliteRow[] = [];
  const placed = new Set<SqliteRow>();

  const byKey = keys.map(
    (key) => new Map(rows.map((row) => [id(row, key.parentColumns), row]))
  );

  const place = (row: SqliteRow, depth: number) => {
    if (placed.has(row)) {
      return;
    }

    placed.add(row);

    for (const [index, key] of keys.entries()) {
      const parent = key.columns.every((column) => row[column] != null)
        ? byKey[index]?.get(id(row, key.columns))
        : undefined;

      if (parent && parent !== row && depth < 10_000) {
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

/**
 * Reads one table's rows as JSON objects for `json_populate_recordset`, in
 * an order its own foreign keys accept.
 */
export function* readTableRows(
  db: Database,
  table: TableLayout,
  columns: ColumnLayout[],
  selfKeys: ForeignKeyLayout[]
): Generator<string> {
  const query = db.query<SqliteRow, []>(
    `SELECT ${columns.map((column) => quote(column.name)).join(", ")} FROM ${quote(table.name)}`
  );

  const toJson = (row: SqliteRow) => {
    // oxlint-disable-next-line anti-slop/no-unsafe-dictionary-type -- SQL rows are keyed by column names known only at runtime.
    const out: Record<string, unknown> = {};

    for (const column of columns) {
      out[column.name] = coerceValue(table.name, column, row[column.name]);
    }

    return JSON.stringify(out);
  };

  if (selfKeys.length === 0) {
    for (const row of query.iterate()) {
      yield toJson(row);
    }

    return;
  }

  for (const row of parentsFirst(query.all(), selfKeys)) {
    yield toJson(row);
  }
}
