import { AirinApiError } from "@airin/core";
import type { SqlClient } from "@airin/core/sql";
import { qualifiedName, quoteIdent } from "@airin/db";
import {
  type DumpColumn,
  type DumpSchema,
  SANDBOX_SCHEMA,
} from "./data-portability-db";

/**
 * Sandbox schemas are rebuilt from a structured description, never from SQL
 * text in the archive: identifiers are quoted here, types and defaults must
 * match a short allow list, and CHECK constraints or expression indexes are
 * not restored. A setup restore runs before any login, so archive content
 * must never reach the database as SQL.
 */

const TYPE =
  /^[a-z_][a-z0-9_]*( [a-z_][a-z0-9_]*)*(\(\d{1,4}(, ?\d{1,4})?\))?( with(out)? time zone)?(\[\])?$/i;

const CAST = "(::[a-z_][a-z0-9_ ]*(\\[\\])?)?";

const SAFE_DEFAULTS = [
  new RegExp(`^'(?:[^'\\\\]|'')*'${CAST}$`, "i"),
  new RegExp(`^\\(?-?\\d+(\\.\\d+)?\\)?${CAST}$`, "i"),
  /^(true|false|null|now\(\)|current_timestamp|current_date|gen_random_uuid\(\))$/i,
];

const SERIAL_DEFAULT = /^nextval\('[^']+'::regclass\)$/;

// oxlint-disable-next-line anti-slop/no-known-value-widening -- The explicit type names the shape this helper exposes.
const SERIAL_TYPES: Record<string, string> = {
  bigint: "bigserial",
  integer: "serial",
  smallint: "smallserial",
};

// oxlint-disable-next-line anti-slop/no-known-value-widening -- The explicit type names the shape this helper exposes.
const ON_DELETE: Record<string, string> = {
  a: "NO ACTION",
  c: "CASCADE",
  d: "SET DEFAULT",
  n: "SET NULL",
  r: "RESTRICT",
};

function invalid(detail: string): never {
  throw new AirinApiError(
    `The database dump in this backup is invalid: ${detail}`,
    400
  );
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- Accepts untyped SQL driver or JSON values and narrows them here.
function identifier(value: unknown): string {
  if (
    // oxlint-disable-next-line anti-slop/no-runtime-typeof -- Database driver and JSON values are untyped; this narrows them at the SQL boundary.
    !(typeof value === "string" && value.length > 0 && value.length <= 63) ||
    value.includes("\0")
  ) {
    invalid("an identifier is empty, too long or not text.");
  }

  return value;
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- Accepts untyped SQL driver or JSON values and narrows them here.
function identifiers(value: unknown): string[] {
  if (!(Array.isArray(value) && value.length > 0)) {
    invalid("a column list is empty.");
  }

  return value.map(identifier);
}

/** Throws a 400 unless every part of the schema description is safe. */
export function validateSandboxSchema(schema: DumpSchema): void {
  if (!SANDBOX_SCHEMA.test(schema.name)) {
    invalid(`schema ${schema.name} is not a SQL sandbox schema.`);
  }

  if (!Array.isArray(schema.tables)) {
    invalid(`tables of ${schema.name} must be a list.`);
  }

  const tables = new Set<string>();

  for (const table of schema.tables) {
    tables.add(identifier(table.name));
  }

  for (const table of schema.tables) {
    if (
      !(
        Array.isArray(table.columns) &&
        Array.isArray(table.primaryKey) &&
        Array.isArray(table.indexes) &&
        Array.isArray(table.foreignKeys)
      )
    ) {
      invalid(`table ${table.name} has an invalid shape.`);
    }

    for (const column of table.columns) {
      identifier(column.name);

      if (
        !(
          // oxlint-disable-next-line anti-slop/no-runtime-typeof -- Database driver and JSON values are untyped; this narrows them at the SQL boundary.
          typeof column.identity === "boolean" &&
          // oxlint-disable-next-line anti-slop/no-runtime-typeof -- Database driver and JSON values are untyped; this narrows them at the SQL boundary.
          typeof column.notNull === "boolean" &&
          // oxlint-disable-next-line anti-slop/no-runtime-typeof -- Database driver and JSON values are untyped; this narrows them at the SQL boundary.
          (column.default === null || typeof column.default === "string")
        )
      ) {
        invalid(`column ${column.name} has an invalid shape.`);
      }

      if (!TYPE.test(String(column.type))) {
        invalid(`column type ${String(column.type)} is not allowed.`);
      }
    }

    const names = new Set(table.columns.map((column) => column.name));

    const known = (list: string[]) => {
      for (const name of list) {
        if (!names.has(name)) {
          invalid(`column ${name} is not in ${table.name}.`);
        }
      }
    };

    if (table.primaryKey.length > 0) {
      known(identifiers(table.primaryKey));
    }

    for (const index of table.indexes) {
      identifier(index.name);
      known(identifiers(index.columns));
    }

    for (const key of table.foreignKeys) {
      known(identifiers(key.columns));
      identifiers(key.parentColumns);

      if (
        !(
          tables.has(key.parentTable) &&
          ON_DELETE[key.onDelete] &&
          key.parentColumns.length === key.columns.length
        )
      ) {
        invalid(`a foreign key of ${table.name} is not allowed.`);
      }
    }
  }
}

function columnSql(column: DumpColumn): string {
  const serial =
    column.default && SERIAL_DEFAULT.test(column.default)
      ? SERIAL_TYPES[column.type]
      : undefined;

  let sql = `${quoteIdent(column.name)} ${serial ?? column.type}`;

  if (column.identity) {
    sql += " GENERATED BY DEFAULT AS IDENTITY";
  } else if (
    !serial &&
    column.default &&
    SAFE_DEFAULTS.some((pattern) => pattern.test(column.default ?? ""))
  ) {
    sql += ` DEFAULT ${column.default}`;
  }

  return column.notNull ? `${sql} NOT NULL` : sql;
}

/**
 * Creates the schema and its tables, runs `load` to insert the rows, then
 * adds indexes and foreign keys. The schema stays owned by the app's user
 * until the sandbox provider provisions it again.
 */
export async function createSandboxSchema(
  tx: SqlClient,
  schema: DumpSchema,
  load: () => Promise<void>
): Promise<void> {
  const name = quoteIdent(schema.name);
  await tx.exec(`CREATE SCHEMA ${name}`);

  for (const table of schema.tables) {
    const parts = table.columns.map(columnSql);

    if (table.primaryKey.length > 0) {
      parts.push(
        `PRIMARY KEY (${table.primaryKey.map(quoteIdent).join(", ")})`
      );
    }

    await tx.exec(
      `CREATE TABLE ${qualifiedName(schema.name, table.name)} (${parts.join(", ")})`
    );
  }

  await load();

  for (const table of schema.tables) {
    const target = qualifiedName(schema.name, table.name);

    for (const index of table.indexes) {
      await tx.exec(
        `CREATE ${index.unique ? "UNIQUE " : ""}INDEX ${quoteIdent(index.name)} ON ${target} (${index.columns.map(quoteIdent).join(", ")})`
      );
    }

    for (const key of table.foreignKeys) {
      await tx.exec(
        `ALTER TABLE ${target} ADD FOREIGN KEY (${key.columns.map(quoteIdent).join(", ")}) REFERENCES ${qualifiedName(schema.name, key.parentTable)} (${key.parentColumns.map(quoteIdent).join(", ")}) ON DELETE ${ON_DELETE[key.onDelete]}`
      );
    }
  }
}
