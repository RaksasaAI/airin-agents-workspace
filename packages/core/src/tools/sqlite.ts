import { join } from "node:path";
import { z } from "zod";
import type {
  ToolContext,
  ToolDefinition,
  WorkflowSqliteInspectResponse,
  WorkflowSqlitePreview,
  WorkflowSqliteTableInfo,
} from "../contract";
import { assertConfigPathSegment } from "../soul/resolve";
import type { SqlClient } from "../sql/client";
import { getSandboxProvider, sandboxSchemaName } from "../sql/sandbox";
import {
  isTransactionControlStatement,
  splitSqlStatements,
} from "../sql/script";
import { getUserConfigDir } from "../user-config";
import {
  jsonSchemaFromZod,
  parseToolInput,
  requiredTrimmedString,
} from "./schema";

// The tool keeps its name: saved profiles, workflows and automations refer to
// "sqlite". Since the move to Postgres it runs Postgres SQL in the org's own
// sandbox schema (see SandboxProvider), never in the product database.

export const sqliteInputSchema = z
  .object({
    params: z.array(z.union([z.string(), z.number(), z.boolean(), z.null()])),
    sql: requiredTrimmedString("sql"),
  })
  .partial({ params: true })
  .strict();

type SqliteInput = z.infer<typeof sqliteInputSchema>;

type SqlRowValue = z.infer<typeof JsonValueSchema>;

const JsonValueSchema = z.json();

/** Postgres values as JSON: bytea as a byte array, timestamps as ISO text. */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- Accepts untyped SQL driver or JSON values and narrows them here.
function toJsonValue(value: unknown): SqlRowValue {
  if (value instanceof Uint8Array) {
    return Array.from(value);
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- Database driver and JSON values are untyped; this narrows them at the SQL boundary.
  if (typeof value === "bigint") {
    return value.toString();
  }

  if (value === undefined) {
    return null;
  }

  return JsonValueSchema.parse(JSON.parse(JSON.stringify(value)));
}

// oxlint-disable-next-line anti-slop/no-unsafe-dictionary-type -- SQL rows are keyed by column names known only at runtime.
function toJsonRow(row: Record<string, unknown>): Record<string, SqlRowValue> {
  return Object.fromEntries(
    Object.entries(row).map(([key, value]) => [key, toJsonValue(value)])
  );
}

interface SqliteRowsResult {
  columns: string[];
  rows: Record<string, SqlRowValue>[];
  /** More rows matched than the row or size limit lets through. */
  truncated?: boolean;
}

/** One tool call must not be able to pull a whole table into server memory. */
const MAX_RESULT_ROWS = 1000;

const MAX_RESULT_CHARS = 1_000_000;

const FETCH_BATCH = 50;

interface SqliteRunResult {
  changes: number;
}

export type SqliteToolOutput = SqliteRowsResult | SqliteRunResult;

/** Where the pre-Postgres version kept this org's data; imported once. */
export function getOrgWorkflowSqlitePath(orgId: string): string {
  return join(
    getUserConfigDir(),
    "orgs",
    assertConfigPathSegment(orgId, "orgId"),
    "workflow-data.sqlite"
  );
}

export const sqliteTool: ToolDefinition = {
  description:
    "Run one Postgres SQL statement in this organization's private workflow database (its own schema, not the product database). Use $1, $2 placeholders with params.",
  name: "sqlite",
  parameters: jsonSchemaFromZod(sqliteInputSchema),
  run: runSqliteTool,
};

function requireOrgId(orgId: string | undefined): string {
  const trimmed = orgId?.trim();

  if (!trimmed) {
    throw new Error("orgId is required.");
  }

  return trimmed;
}

function openOrgSandbox(orgId: string): Promise<SqlClient> {
  return getSandboxProvider().openSandbox("org", orgId, {
    legacySqlitePath: getOrgWorkflowSqlitePath(orgId),
  });
}

export async function runSqliteTool(
  input: SqliteInput,
  context: ToolContext,
  options: { sandbox?: SqlClient } = {}
): Promise<SqliteToolOutput> {
  const parsed = parseToolInput(sqliteInputSchema, input);
  const sql = assertSafeSql(parsed.sql);
  const params = parsed.params ?? [];

  const sandbox =
    options.sandbox ?? (await openOrgSandbox(requireOrgId(context.orgId)));

  if (isCursorStatement(sql)) {
    try {
      return await readThroughCursor(sandbox, sql, params);
    } catch (error) {
      // A WITH that writes cannot back a cursor; run it as it is.
      if (!/data-modifying/i.test(String(error))) {
        throw error;
      }
    }
  }

  // oxlint-disable-next-line anti-slop/no-unsafe-dictionary-type -- SQL rows are keyed by column names known only at runtime.
  const result = await sandbox.query<Record<string, unknown>>(sql, params);

  if (result.rows.length > 0 || isRowsStatement(sql)) {
    return capRows(result.rows);
  }

  return { changes: result.rowCount };
}

/** Reads in batches, so a huge result stops at the limits on the server. */
async function readThroughCursor(
  sandbox: SqlClient,
  sql: string,
  params: readonly (string | number | boolean | null)[]
): Promise<SqliteRowsResult> {
  return await sandbox.transaction(async (tx) => {
    await tx.query(
      `DECLARE airin_tool_rows NO SCROLL CURSOR FOR ${sql}`,
      params
    );
    // oxlint-disable-next-line anti-slop/no-unsafe-dictionary-type -- SQL rows are keyed by column names known only at runtime.
    const rows: Record<string, unknown>[] = [];
    let chars = 0;

    for (;;) {
      // oxlint-disable-next-line anti-slop/no-unsafe-dictionary-type -- SQL rows are keyed by column names known only at runtime.
      const batch = await tx.many<Record<string, unknown>>(
        `FETCH ${FETCH_BATCH} FROM airin_tool_rows`
      );

      rows.push(...batch);
      chars += JSON.stringify(batch.map(toJsonRow)).length;

      if (
        batch.length < FETCH_BATCH ||
        rows.length > MAX_RESULT_ROWS ||
        chars > MAX_RESULT_CHARS
      ) {
        break;
      }
    }

    return capRows(rows, rows.length > MAX_RESULT_ROWS);
  });
}

function capRows(
  // oxlint-disable-next-line anti-slop/no-unsafe-dictionary-type -- SQL rows are keyed by column names known only at runtime.
  source: Record<string, unknown>[],
  more = false
): SqliteRowsResult {
  const rows: Record<string, SqlRowValue>[] = [];
  let chars = 0;
  let truncated = more;

  for (const row of source) {
    const cells = toJsonRow(row);
    chars += JSON.stringify(cells).length;

    if (rows.length >= MAX_RESULT_ROWS || chars > MAX_RESULT_CHARS) {
      truncated = true;
      break;
    }

    rows.push(cells);
  }

  const columns = Object.keys(source[0] ?? {});

  return truncated ? { columns, rows, truncated } : { columns, rows };
}

function assertSafeSql(sql: string): string {
  const statements = splitSqlStatements(sql);

  if (statements.length !== 1) {
    throw new Error("Only one SQL statement is allowed.");
  }

  const statement = (statements[0] ?? "").replace(/;\s*$/, "");

  // A pooled sandbox connection must not be left inside a transaction.
  if (isTransactionControlStatement(statement)) {
    throw new Error("Transaction statements are not allowed.");
  }

  return statement;
}

function isCursorStatement(sql: string): boolean {
  return /^(WITH|SELECT|VALUES|TABLE)\b/i.test(sql);
}

function isRowsStatement(sql: string): boolean {
  return /^(WITH|SELECT|EXPLAIN|SHOW|VALUES|TABLE)\b/i.test(sql);
}

const WORKFLOW_SQLITE_PREVIEW_LIMIT = 50;

export async function inspectWorkflowSqlite(
  orgId: string,
  options: { limit?: number; sandbox?: SqlClient; table?: string } = {}
): Promise<WorkflowSqliteInspectResponse> {
  let sandbox = options.sandbox;

  if (!sandbox) {
    const provider = getSandboxProvider();

    const exists =
      (await provider.hasSandbox("org", orgId)) ||
      (await Bun.file(getOrgWorkflowSqlitePath(orgId)).exists());

    if (!exists) {
      if (options.table) {
        throw new Error("Table not found.");
      }

      return { preview: null, tables: [] };
    }

    sandbox = await openOrgSandbox(orgId);
  }

  const schema = sandboxSchemaName("org", orgId);
  const tables = await listTables(sandbox, schema);
  const requested = options.table?.trim();

  if (!requested) {
    return { preview: null, tables };
  }

  if (!tables.some((entry) => entry.name === requested)) {
    throw new Error("Table not found.");
  }

  return {
    preview: await previewTable(sandbox, schema, requested, options.limit),
    tables,
  };
}

function qualified(schema: string, table: string): string {
  return `"${schema.replaceAll('"', '""')}"."${table.replaceAll('"', '""')}"`;
}

async function listTables(
  sandbox: SqlClient,
  schema: string
): Promise<WorkflowSqliteTableInfo[]> {
  const names = await sandbox.many<{ name: string }>(
    `SELECT table_name AS name FROM information_schema.tables
      WHERE table_schema = $1 AND table_type = 'BASE TABLE' ORDER BY table_name`,
    [schema]
  );

  return await Promise.all(
    names.map(async ({ name }) => ({
      name,
      rowCount: Number(
        (
          await sandbox.one<{ count: number }>(
            `SELECT count(*) AS count FROM ${qualified(schema, name)}`
          )
        )?.count ?? 0
      ),
    }))
  );
}

async function previewTable(
  sandbox: SqlClient,
  schema: string,
  table: string,
  limit = WORKFLOW_SQLITE_PREVIEW_LIMIT
): Promise<WorkflowSqlitePreview> {
  const ident = qualified(schema, table);

  const total = Number(
    (
      await sandbox.one<{ count: number }>(
        `SELECT count(*) AS count FROM ${ident}`
      )
    )?.count ?? 0
  );

  const capped = Math.min(
    Math.max(1, Math.trunc(limit)),
    WORKFLOW_SQLITE_PREVIEW_LIMIT
  );

  const columns = await sandbox.many<{ name: string }>(
    `SELECT column_name AS name FROM information_schema.columns
      WHERE table_schema = $1 AND table_name = $2 ORDER BY ordinal_position`,
    [schema, table]
  );

  // oxlint-disable-next-line anti-slop/no-unsafe-dictionary-type -- SQL rows are keyed by column names known only at runtime.
  const rows = await sandbox.many<Record<string, unknown>>(
    `SELECT * FROM ${ident} LIMIT ${capped}`
  );

  return {
    columns: columns.map((column) => column.name),
    rows: rows.map(toJsonRow),
    table,
    total,
  };
}
