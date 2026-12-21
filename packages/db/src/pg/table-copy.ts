import type { SqlClient } from "@airin/core/sql";
import { qualifiedName, quoteIdent, type TableLayout } from "./table-layout";

/** A batch stays well under the 1 GB protocol limit and keeps memory flat. */
const MAX_BATCH_ROWS = 1000;

const MAX_BATCH_BYTES = 8 * 1024 * 1024;

/**
 * Inserts rows given as JSON object text. Postgres converts every value to
 * its column type (`json_populate_recordset`), so bytea, numeric, arrays
 * and timestamps round-trip through their text forms.
 */
export async function insertJsonRows(
  sql: SqlClient,
  schema: string,
  table: TableLayout,
  columnNames: readonly string[],
  rowsJson: readonly string[]
): Promise<number> {
  if (rowsJson.length === 0 || columnNames.length === 0) {
    return 0;
  }

  const target = qualifiedName(schema, table.name);
  const list = columnNames.map(quoteIdent).join(", ");

  const identity = table.columns.some(
    (column) => column.identity && columnNames.includes(column.name)
  );

  return await sql.run(
    `INSERT INTO ${target} (${list}) ${identity ? "OVERRIDING SYSTEM VALUE " : ""}SELECT ${list} FROM json_populate_recordset(NULL::${target}, $1::text::json)`,
    [`[${rowsJson.join(",")}]`]
  );
}

/** Collects JSON rows and flushes them in bounded batches. */
export class JsonRowBatcher {
  #bytes = 0;
  #rows: string[] = [];
  #flush: (rows: string[]) => Promise<void>;

  constructor(flush: (rows: string[]) => Promise<void>) {
    this.#flush = flush;
  }

  async add(rowJson: string): Promise<void> {
    this.#rows.push(rowJson);
    this.#bytes += rowJson.length;

    if (this.#rows.length >= MAX_BATCH_ROWS || this.#bytes >= MAX_BATCH_BYTES) {
      await this.finish();
    }
  }

  async finish(): Promise<void> {
    if (this.#rows.length === 0) {
      return;
    }

    const rows = this.#rows;
    this.#rows = [];
    this.#bytes = 0;
    await this.#flush(rows);
  }
}

/**
 * Moves identity and serial sequences past the highest copied value, so the
 * next generated id does not collide with a copied row.
 */
export async function resetSequences(
  sql: SqlClient,
  schema: string,
  table: TableLayout
): Promise<void> {
  const target = qualifiedName(schema, table.name);

  for (const column of table.columns) {
    if (!(column.identity || column.default?.startsWith("nextval("))) {
      continue;
    }

    const sequence = await sql.one<{ name: string | null }>(
      "SELECT pg_get_serial_sequence($1, $2) AS name",
      [target, column.name]
    );

    if (!sequence?.name) {
      continue;
    }

    await sql.one(
      `SELECT setval($1::regclass, COALESCE(m, 1), m IS NOT NULL)
         FROM (SELECT max(${quoteIdent(column.name)})::bigint AS m FROM ${target}) AS x`,
      [sequence.name]
    );
  }
}
