import type {
  SqlClient,
  SqlConnection,
  SqlParam,
  SqlResult,
} from "@airin/core/sql";

export interface ManagedClient {
  client: SqlClient;
  close(): Promise<void>;
}

/**
 * A client that opens its connection on first use and, when `idleMs` is set,
 * closes it again after that long without a query or open transaction. An
 * embedded PGlite sandbox holds tens of megabytes; most sit unused.
 */
export function managedClient(
  open: () => Promise<SqlConnection>,
  idleMs?: number
): ManagedClient {
  let connection: Promise<SqlConnection> | undefined;
  let active = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let closed = false;

  const closeConnection = async () => {
    const current = connection;
    connection = undefined;

    if (current) {
      await (await current).close();
    }
  };

  const release = () => {
    active -= 1;

    if (active > 0 || idleMs === undefined) {
      return;
    }

    clearTimeout(timer);
    timer = setTimeout(() => {
      if (active === 0) {
        // oxlint-disable-next-line anti-slop/no-unknown-parameters -- Accepts untyped SQL driver or JSON values and narrows them here.
        closeConnection().catch((error: unknown) => {
          console.warn("[sql-sandbox] idle close failed", error);
        });
      }
    }, idleMs);
    timer.unref?.();
  };

  const use = async <T>(work: (sql: SqlConnection) => Promise<T>) => {
    if (closed) {
      throw new Error("SQL sandbox is closed.");
    }

    active += 1;
    clearTimeout(timer);

    try {
      connection ??= open();

      // oxlint-disable-next-line anti-slop/no-unknown-parameters -- Accepts untyped SQL driver or JSON values and narrows them here.
      const sql = await connection.catch((error: unknown) => {
        connection = undefined;
        throw error;
      });

      return await work(sql);
    } finally {
      release();
    }
  };

  const client: SqlClient = {
    exec: (script) => use((sql) => sql.exec(script)),
    many: <T>(text: string, params?: readonly SqlParam[]) =>
      use((sql) => sql.many<T>(text, params)),
    one: <T>(text: string, params?: readonly SqlParam[]) =>
      use((sql) => sql.one<T>(text, params)),
    query: <T>(
      text: string,
      params?: readonly SqlParam[]
    ): Promise<SqlResult<T>> => use((sql) => sql.query<T>(text, params)),
    run: (text, params) => use((sql) => sql.run(text, params)),
    transaction: (fn) => use((sql) => sql.transaction(fn)),
  };

  return {
    client,
    async close() {
      closed = true;
      clearTimeout(timer);
      await closeConnection();
    },
  };
}

/** Double-quotes an identifier the sandbox code generated itself. */
export function quoteIdent(name: string): string {
  return `"${name.replaceAll('"', '""')}"`;
}
