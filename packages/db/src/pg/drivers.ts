import type { SqlDriver, SqlParam, SqlRow } from "@airin/core/sql";
import type { PGlite, Transaction } from "@electric-sql/pglite";

type PgliteQueryable = Pick<PGlite | Transaction, "exec" | "query">;

function pgliteQueries(target: PgliteQueryable) {
  return {
    async exec(script: string) {
      await target.exec(script);
    },
    async query(text: string, params: readonly SqlParam[]) {
      const result = await target.query<SqlRow>(text, [...params]);

      return {
        rowCount: result.affectedRows ?? result.rows.length,
        rows: result.rows,
      };
    },
  };
}

/** Driver over an embedded PGlite instance (single connection). */
export function pgliteDriver(db: PGlite): SqlDriver {
  const transactionDriver = (tx: Transaction): SqlDriver => ({
    ...pgliteQueries(tx),
    transaction() {
      throw new Error("Nested top-level transaction on a PGlite transaction");
    },
  });

  return {
    ...pgliteQueries(db),
    transaction: (fn) => db.transaction((tx) => fn(transactionDriver(tx))),
  };
}

type BunSqlQueryable = Pick<Bun.SQL, "unsafe">;

function bunSqlQueries(target: BunSqlQueryable) {
  return {
    async exec(script: string) {
      await target.unsafe(script).simple();
    },
    async query(text: string, params: readonly SqlParam[]) {
      // SAFETY: SQL rows match the selected columns; the driver returns them untyped.
      const result = (await target.unsafe(text, [...params])) as SqlRow[] & {
        count?: number | null;
        command?: string;
      };

      const rows = [...result];

      const rowCount =
        result.command === "SELECT"
          ? rows.length
          : (result.count ?? rows.length);

      return { rowCount, rows };
    },
  };
}

/** Driver over a Bun.SQL connection pool to a Postgres server. */
export function bunSqlDriver(sql: Bun.SQL): SqlDriver {
  return {
    ...bunSqlQueries(sql),
    transaction: (fn) =>
      // SAFETY: SQL rows match the selected columns; the driver returns them untyped.
      sql.begin((tx) =>
        fn({
          ...bunSqlQueries(tx),
          transaction() {
            throw new Error("Nested top-level transaction on a Bun.SQL tx");
          },
        })
      ) as ReturnType<typeof fn>,
  };
}
