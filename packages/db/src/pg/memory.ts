import {
  createSqlClient,
  type SqlClient,
  type SqlConnection,
  type SqlParam,
} from "@airin/core/sql";
import { PGlite } from "@electric-sql/pglite";
import { openPglite } from "./connection";
import { pgliteDriver } from "./drivers";
import { migratePostgres } from "./migrations";

let template: Promise<Blob> | undefined;

/**
 * Migrating a fresh cluster takes about a second; loading a dump of one that
 * is already migrated takes a fifth of that. Every in-memory database of the
 * process starts from the same dump.
 */
function migratedTemplate(): Promise<Blob> {
  template ??= (async () => {
    const db = new PGlite();

    try {
      await db.waitReady;
      await migratePostgres(createSqlClient(pgliteDriver(db)));

      return await db.dumpDataDir("none");
    } finally {
      await db.close();
    }
  })();

  return template;
}

export interface MemoryDatabaseOptions {
  /**
   * Tests insert children without parents, as they could on the SQLite test
   * adapter; true keeps foreign keys checked as in production.
   */
  foreignKeys?: boolean;
}

/** A migrated, empty in-memory Postgres for tests and `:memory:` URLs. */
export async function openMemoryDatabase(
  options: MemoryDatabaseOptions = {}
): Promise<SqlConnection> {
  const sql = await openPglite({ loadDataDir: await migratedTemplate() });

  if (!options.foreignKeys) {
    await sql.exec("SET session_replication_role = replica");
  }

  return sql;
}

/**
 * A client usable synchronously: the database opens on first use. Lets the
 * old synchronous test factory keep its signature.
 */
export function lazySqlClient(open: () => Promise<SqlConnection>): {
  client: SqlClient;
  close: () => Promise<void>;
} {
  let pending: Promise<SqlConnection> | undefined;

  const ready = () => {
    pending ??= open();

    return pending;
  };

  const client: SqlClient = {
    exec: async (script) => (await ready()).exec(script),
    many: async (text, params?: readonly SqlParam[]) =>
      (await ready()).many(text, params),
    one: async (text, params?: readonly SqlParam[]) =>
      (await ready()).one(text, params),
    query: async (text, params?: readonly SqlParam[]) =>
      (await ready()).query(text, params),
    run: async (text, params?: readonly SqlParam[]) =>
      (await ready()).run(text, params),
    transaction: async (fn) => (await ready()).transaction(fn),
  };

  // oxlint-disable-next-line anti-slop/no-known-value-widening -- The explicit type names the shape this helper exposes.
  return {
    client,
    async close() {
      if (pending) {
        await (await pending).close();
      }
    },
  };
}
