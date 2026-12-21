/**
 * Driver-neutral Postgres client. The server talks to a Postgres cluster through
 * Bun.SQL in production and to an embedded PGlite instance on a laptop or in
 * tests; both implement this interface, so stores never see the driver.
 *
 * SQL is written for Postgres: `$1` placeholders, `ON CONFLICT`, `RETURNING`.
 * Values come back normalized: int8 as `number`, bytea as `Uint8Array`.
 * Aggregates such as `sum()` return `numeric`, which drivers hand back as a
 * string: cast them (`sum(x)::bigint`, `avg(x)::float8`).
 */

export type SqlParam =
  | string
  | number
  | bigint
  | boolean
  | null
  | undefined
  | Uint8Array;

// oxlint-disable-next-line anti-slop/no-unsafe-dictionary-type -- SQL rows are keyed by column names known only at runtime.
export type SqlRow = Record<string, unknown>;

export interface SqlResult<T> {
  rowCount: number;
  rows: T[];
}

export interface SqlClient {
  /** Runs one or more statements without parameters (DDL, scripts). */
  exec(script: string): Promise<void>;
  /** Returns every row. */
  many<T = SqlRow>(text: string, params?: readonly SqlParam[]): Promise<T[]>;
  /** Returns the first row, or undefined. */
  one<T = SqlRow>(
    text: string,
    params?: readonly SqlParam[]
  ): Promise<T | undefined>;
  query<T = SqlRow>(
    text: string,
    params?: readonly SqlParam[]
  ): Promise<SqlResult<T>>;
  /** Runs a write and returns the number of affected rows. */
  run(text: string, params?: readonly SqlParam[]): Promise<number>;
  /**
   * Runs `fn` in a transaction: commit when it resolves, roll back when it
   * throws. Inside a transaction this opens a savepoint instead.
   */
  transaction<T>(fn: (tx: SqlClient) => Promise<T>): Promise<T>;
}

export interface SqlConnection extends SqlClient {
  close(): Promise<void>;
  readonly kind: "pglite" | "postgres";
}

export interface SqlDriver {
  exec(script: string): Promise<void>;
  query(
    text: string,
    params: readonly SqlParam[]
  ): Promise<{ rowCount: number; rows: SqlRow[] }>;
  /** Opens a top-level transaction on a dedicated connection. */
  transaction<T>(fn: (driver: SqlDriver) => Promise<T>): Promise<T>;
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters, anti-slop/no-unknown-returns -- Accepts untyped SQL driver or JSON values and narrows them here.
function normalizeValue(value: unknown): unknown {
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- Database driver and JSON values are untyped; this narrows them at the SQL boundary.
  if (typeof value === "bigint") {
    return Number(value);
  }

  return value;
}

function normalizeRow(row: SqlRow): SqlRow {
  for (const key of Object.keys(row)) {
    const value = row[key];

    // oxlint-disable-next-line anti-slop/no-runtime-typeof -- Database driver and JSON values are untyped; this narrows them at the SQL boundary.
    if (typeof value === "bigint") {
      row[key] = normalizeValue(value);
    }
  }

  return row;
}

/**
 * bun:sqlite bound `true`/`false` as 1/0, and the schema keeps those flags in
 * integer columns, so booleans keep binding as integers. `undefined` binds as
 * NULL, as it did before.
 */
export function normalizeParams(
  params: readonly SqlParam[] = []
): (string | number | bigint | null | Uint8Array)[] {
  return params.map((value) => {
    if (value === undefined) {
      return null;
    }

    // oxlint-disable-next-line anti-slop/no-runtime-typeof -- Database driver and JSON values are untyped; this narrows them at the SQL boundary.
    if (typeof value === "boolean") {
      return value ? 1 : 0;
    }

    return value;
  });
}

let savepointCounter = 0;

/** Builds the full client from a driver, with savepoints for nesting. */
export function createSqlClient(
  driver: SqlDriver,
  inTransaction = false
): SqlClient {
  const query = async <T>(
    text: string,
    params?: readonly SqlParam[]
  ): Promise<SqlResult<T>> => {
    const result = await driver.query(text, normalizeParams(params));

    return {
      rowCount: result.rowCount,
      // SAFETY: SQL rows match the selected columns; the driver returns them untyped.
      rows: result.rows.map(normalizeRow) as T[],
    };
  };

  const client: SqlClient = {
    exec: (script) => driver.exec(script),
    async many<T>(text: string, params?: readonly SqlParam[]) {
      return (await query<T>(text, params)).rows;
    },
    async one<T>(text: string, params?: readonly SqlParam[]) {
      return (await query<T>(text, params)).rows[0];
    },
    query,
    async run(text, params) {
      return (await query(text, params)).rowCount;
    },
    async transaction<T>(fn: (tx: SqlClient) => Promise<T>): Promise<T> {
      if (!inTransaction) {
        return driver.transaction((txDriver) =>
          fn(createSqlClient(txDriver, true))
        );
      }

      savepointCounter += 1;
      const name = `airin_sp_${savepointCounter}`;
      await driver.exec(`SAVEPOINT ${name}`);

      try {
        const result = await fn(client);
        await driver.exec(`RELEASE SAVEPOINT ${name}`);

        return result;
      } catch (error) {
        await driver.exec(`ROLLBACK TO SAVEPOINT ${name}`);
        throw error;
      }
    },
  };

  return client;
}

/** Postgres SQLSTATE of a driver error, when it carries one. */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- Accepts untyped SQL driver or JSON values and narrows them here.
export function sqlErrorCode(error: unknown): string | undefined {
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- Database driver and JSON values are untyped; this narrows them at the SQL boundary.
  if (typeof error !== "object" || error === null) {
    return;
  }

  // SAFETY: SQL rows match the selected columns; the driver returns them untyped.
  // oxlint-disable-next-line anti-slop/no-unsafe-dictionary-type -- SQL rows are keyed by column names known only at runtime.
  const record = error as Record<string, unknown>;

  // PGlite puts the SQLSTATE in `code`; Bun.SQL in `errno`, with its own
  // ERR_POSTGRES_* name in `code`.
  for (const code of [record.errno, record.code]) {
    // oxlint-disable-next-line anti-slop/no-runtime-typeof -- Database driver and JSON values are untyped; this narrows them at the SQL boundary.
    if (typeof code === "string" && /^[0-9A-Z]{5}$/.test(code)) {
      return code;
    }
  }
}

export const SQL_UNIQUE_VIOLATION = "23505";

export const SQL_FOREIGN_KEY_VIOLATION = "23503";

export const SQL_CHECK_VIOLATION = "23514";

export const SQL_RAISE_EXCEPTION = "P0001";

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- Accepts untyped SQL driver or JSON values and narrows them here.
export function isUniqueViolation(error: unknown): boolean {
  return sqlErrorCode(error) === SQL_UNIQUE_VIOLATION;
}

export {
  getSandboxProvider,
  hasSandboxProvider,
  type OpenSandboxOptions,
  SANDBOX_SCHEMA_PREFIX,
  type SandboxKind,
  type SandboxProvider,
  sandboxSchemaName,
  setSandboxProvider,
} from "./sandbox";

export { isTransactionControlStatement, splitSqlStatements } from "./script";

export {
  getSharedSqlClient,
  hasSharedSqlClient,
  setSharedSqlClient,
} from "./shared";
