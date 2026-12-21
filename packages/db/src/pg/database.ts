import type { SqlClient, SqlConnection } from "@airin/core/sql";
import {
  type ResolveDatabasePathOptions,
  resolveDatabasePath,
} from "../database-url";
import type { DatabaseAdapter } from "../types";
import { createPostgresAdapter } from "./adapter";
import { isPostgresUrl, openSqlConnection } from "./connection";
import { importLegacySqliteIfPresent } from "./legacy-import";
import { lazySqlClient, openMemoryDatabase } from "./memory";

export interface Database {
  adapter: DatabaseAdapter;
  close(): Promise<void>;
  readonly kind: SqlConnection["kind"];
  /** Same as close(); kept for callers written against the SQLite handle. */
  release(): Promise<void>;
  /** Closes and reconnects, e.g. after a restore replaced the data. */
  reopen(): Promise<void>;
  /** Stable client: keeps working across reopen(). */
  sql: SqlClient;
}

const LEGACY_SQLITE_FILE = /\.(sqlite3?|db)$/i;

export interface DatabaseTarget {
  /** postgres:// URL, absolute PGlite data directory, or ":memory:". */
  connect: string;
  /** SQLite file to import once into an empty database, when there is one. */
  legacySqlitePath?: string;
}

/**
 * Where a DATABASE_URL points:
 * - `postgres://…` → that server; `LEGACY_SQLITE_PATH` names a SQLite file to
 *   import into it once.
 * - `file:…/airin.sqlite` (the old default) → an embedded PGlite cluster in
 *   `…/airin.pgdata` beside it, seeded once from the SQLite file.
 * - any other `file:` path → a PGlite data directory.
 */
export function resolveDatabaseTarget(
  databaseUrl: string,
  options: ResolveDatabasePathOptions = {}
): DatabaseTarget {
  if (isPostgresUrl(databaseUrl)) {
    const legacy = process.env.LEGACY_SQLITE_PATH?.trim();

    return {
      connect: databaseUrl.trim(),
      legacySqlitePath: legacy
        ? resolveDatabasePath(legacy, options)
        : undefined,
    };
  }

  const path = resolveDatabasePath(databaseUrl, options);

  if (path === ":memory:") {
    return { connect: path };
  }

  if (LEGACY_SQLITE_FILE.test(path)) {
    return {
      connect: path.replace(LEGACY_SQLITE_FILE, ".pgdata"),
      legacySqlitePath: path,
    };
  }

  return { connect: path };
}

export async function createDatabase(
  databaseUrl: string,
  options: ResolveDatabasePathOptions = {}
): Promise<Database> {
  const target = resolveDatabaseTarget(databaseUrl, options);

  const open = async (): Promise<SqlConnection> => {
    const connection =
      target.connect === ":memory:"
        ? await openMemoryDatabase({ foreignKeys: true })
        : await openSqlConnection(target.connect);

    if (target.legacySqlitePath) {
      await importLegacySqliteIfPresent(connection, target.legacySqlitePath);
    }

    return connection;
  };

  let current = await open();

  const sql: SqlClient = {
    exec: (script) => current.exec(script),
    many: (text, params) => current.many(text, params),
    one: (text, params) => current.one(text, params),
    query: (text, params) => current.query(text, params),
    run: (text, params) => current.run(text, params),
    transaction: (fn) => current.transaction(fn),
  };

  let isOpen = true;

  const close = async () => {
    if (isOpen) {
      isOpen = false;
      await current.close();
    }
  };

  return {
    adapter: createPostgresAdapter(sql),
    close,
    get kind() {
      return current.kind;
    },
    release: close,
    // Closes first: two embedded instances must never share a data directory.
    async reopen() {
      await close();
      current = await open();
      isOpen = true;
    },
    sql,
  };
}

/**
 * In-memory adapter for tests. Synchronous like the SQLite one it replaces:
 * the embedded database opens on the first call. Foreign keys stay off.
 */
export function createInMemoryDatabaseAdapter(): DatabaseAdapter {
  return createInMemoryDatabase().adapter;
}

/** Same as createInMemoryDatabaseAdapter, with the client and close(). */
export function createInMemoryDatabase(
  options: { foreignKeys?: boolean } = {}
): {
  adapter: DatabaseAdapter;
  close: () => Promise<void>;
  sql: SqlClient;
} {
  const lazy = lazySqlClient(() => openMemoryDatabase(options));

  // oxlint-disable-next-line anti-slop/no-known-value-widening -- The explicit type names the shape this helper exposes.
  return {
    adapter: createPostgresAdapter(lazy.client),
    close: lazy.close,
    sql: lazy.client,
  };
}
