import { randomUUID } from "node:crypto";
import {
  isTransactionControlStatement,
  type SqlClient,
  type SqlParam,
  splitSqlStatements,
  sqlErrorCode,
} from "@airin/core/sql";
import { z } from "zod";

/**
 * Plugin actions run in a child process; `context.db` there forwards each
 * call over IPC to the host, which runs it on the plugin's sandbox client.
 * The child never holds database credentials. plugin-runner.js holds the
 * other half of this protocol.
 */

const BYTES_TAG = "__airinSqlBytes";

const BIGINT_TAG = "__airinSqlBigint";

const MAX_OPEN_TRANSACTIONS = 8;

const wireParamSchema = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.null(),
  z.object({ [BYTES_TAG]: z.string() }).strict(),
  z.object({ [BIGINT_TAG]: z.string().regex(/^-?\d+$/) }).strict(),
]);

export const pluginDbRequestSchema = z.discriminatedUnion("op", [
  z.object({
    op: z.enum(["exec", "query", "run"]),
    params: z.array(wireParamSchema).max(65_535).optional(),
    sql: z.string().min(1),
    tx: z.string().optional(),
  }),
  z.object({ op: z.literal("begin"), tx: z.string().optional() }),
  z.object({ op: z.enum(["commit", "rollback"]), tx: z.string() }),
]);

export type PluginDbRequest = z.infer<typeof pluginDbRequestSchema>;

function decodeParam(value: z.infer<typeof wireParamSchema>): SqlParam {
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- Database driver and JSON values are untyped; this narrows them at the SQL boundary.
  if (value !== null && typeof value === "object") {
    return BYTES_TAG in value
      ? new Uint8Array(Buffer.from(value[BYTES_TAG], "base64"))
      : BigInt(value[BIGINT_TAG]);
  }

  return value;
}

/** Row values the IPC channel (JSON) can carry. */
// oxlint-disable-next-line anti-slop/no-unknown-parameters, anti-slop/no-unknown-returns -- Accepts untyped SQL driver or JSON values and narrows them here.
export function encodePluginDbValue(value: unknown): unknown {
  if (value instanceof Uint8Array) {
    // oxlint-disable-next-line anti-slop/no-known-value-widening -- The explicit type names the shape this helper exposes.
    return { [BYTES_TAG]: Buffer.from(value).toString("base64") };
  }

  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- Database driver and JSON values are untyped; this narrows them at the SQL boundary.
  if (typeof value === "bigint") {
    // oxlint-disable-next-line anti-slop/no-known-value-widening -- The explicit type names the shape this helper exposes.
    return { [BIGINT_TAG]: value.toString() };
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  return value;
}

// oxlint-disable-next-line anti-slop/no-unsafe-dictionary-type -- SQL rows are keyed by column names known only at runtime.
function encodeRow(row: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(row).map(([key, value]) => [key, encodePluginDbValue(value)])
  );
}

function assertNoTransactionControl(sql: string): void {
  // A pooled connection left inside BEGIN would leak into the next caller.
  if (splitSqlStatements(sql).some(isTransactionControlStatement)) {
    throw new Error(
      "Use context.db.transaction() instead of BEGIN/COMMIT/ROLLBACK/SAVEPOINT."
    );
  }
}

class RollbackSignal extends Error {}

interface OpenTransaction {
  finish: (commit: boolean) => void;
  holder: { done: Promise<unknown> };
  parent?: string;
  tx: SqlClient;
}

export interface PluginDbSession {
  /** Rolls back whatever the child left open. */
  close(): Promise<void>;
  // oxlint-disable-next-line anti-slop/no-unknown-returns -- Returns untyped SQL or JSON values that the caller decodes.
  handle(request: PluginDbRequest): Promise<unknown>;
}

export function createPluginDbSession(client: SqlClient): PluginDbSession {
  const open = new Map<string, OpenTransaction>();
  let closed = false;

  const target = (tx: string | undefined): SqlClient => {
    if (!tx) {
      return client;
    }

    const entry = open.get(tx);

    if (!entry) {
      throw new Error("The transaction is already finished.");
    }

    return entry.tx;
  };

  const begin = async (parent: string | undefined): Promise<string> => {
    if (open.size >= MAX_OPEN_TRANSACTIONS) {
      throw new Error("Too many open transactions.");
    }

    const base = target(parent);
    const id = randomUUID();

    return await new Promise<string>((resolveBegin, rejectBegin) => {
      let finish: (commit: boolean) => void = () => undefined;

      const outcome = new Promise<void>((resolve, reject) => {
        finish = (commit) =>
          commit ? resolve() : reject(new RollbackSignal());
      });

      // oxlint-disable-next-line anti-slop/no-known-value-widening -- The explicit type names the shape this helper exposes.
      const holder: { done: Promise<unknown> } = { done: Promise.resolve() };
      holder.done = base.transaction(async (tx) => {
        open.set(id, { finish, holder, parent, tx });
        resolveBegin(id);
        await outcome;
      });
      holder.done.catch((error) => {
        open.delete(id);

        if (!(error instanceof RollbackSignal)) {
          rejectBegin(error);
        }
      });
    });
  };

  const end = async (id: string, commit: boolean): Promise<void> => {
    const entry = open.get(id);

    if (!entry) {
      throw new Error("The transaction is already finished.");
    }

    for (const [childId, child] of open) {
      if (child.parent === id) {
        await end(childId, false);
      }
    }

    entry.finish(commit);

    try {
      await entry.holder.done;
    } catch (error) {
      if (!(error instanceof RollbackSignal)) {
        throw error;
      }
    } finally {
      open.delete(id);
    }
  };

  return {
    async close() {
      closed = true;
      const roots = [...open.entries()].filter(([, entry]) => !entry.parent);

      for (const [id] of roots) {
        await end(id, false).catch(() => undefined);
      }
    },

    async handle(request) {
      if (closed) {
        throw new Error("The plugin call has finished.");
      }

      switch (request.op) {
        case "begin":
          return await begin(request.tx);
        case "commit":
          await end(request.tx, true);

          return null;
        case "rollback":
          await end(request.tx, false);

          return null;
        default:
          break;
      }

      assertNoTransactionControl(request.sql);
      const sql = target(request.tx);
      const params = (request.params ?? []).map(decodeParam);

      if (request.op === "exec") {
        await sql.exec(request.sql);

        return null;
      }

      if (request.op === "run") {
        return await sql.run(request.sql, params);
      }

      // oxlint-disable-next-line anti-slop/no-unsafe-dictionary-type -- SQL rows are keyed by column names known only at runtime.
      return (await sql.many<Record<string, unknown>>(request.sql, params)).map(
        encodeRow
      );
    },
  };
}

/** What the child sees when a call fails: the message and SQLSTATE only. */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- Accepts untyped SQL driver or JSON values and narrows them here.
export function pluginDbError(error: unknown): {
  code?: string;
  message: string;
} {
  const message = error instanceof Error ? error.message : String(error);
  const code = sqlErrorCode(error);

  return code ? { code, message } : { message };
}
