import { chmodSync, mkdirSync } from "node:fs";
import { PRIVATE_DIR_MODE } from "@airin/core";
import {
  createSqlClient,
  type SqlClient,
  type SqlConnection,
} from "@airin/core/sql";
import { PGlite } from "@electric-sql/pglite";
import { bunSqlDriver, pgliteDriver } from "./drivers";
import { migratePostgres } from "./migrations";

export function isPostgresUrl(databaseUrl: string): boolean {
  return /^postgres(ql)?:\/\//i.test(databaseUrl.trim());
}

/** The URL without its password, for logs. Non-URLs come back unchanged. */
export function redactDatabaseUrl(databaseUrl: string): string {
  if (!isPostgresUrl(databaseUrl)) {
    return databaseUrl;
  }

  try {
    const url = new URL(databaseUrl.trim());

    if (url.password) {
      url.password = "***";
    }

    return url.toString();
  } catch {
    return "postgres://(unparsable URL)";
  }
}

function connection(
  client: SqlClient,
  kind: SqlConnection["kind"],
  close: () => Promise<void>
): SqlConnection {
  return { ...client, close, kind };
}

/** Connects to a Postgres server through a Bun.SQL pool. */
export function openPostgresServer(databaseUrl: string): SqlConnection {
  const sql = new Bun.SQL({
    bigint: true,
    max: Number(process.env.DATABASE_POOL_MAX ?? 10),
    url: databaseUrl.trim(),
  });

  return connection(createSqlClient(bunSqlDriver(sql)), "postgres", () =>
    sql.close()
  );
}

/**
 * Opens embedded Postgres (PGlite). `dataDir` keeps the cluster on disk;
 * omit it for a throwaway in-memory database. `loadDataDir` starts from a
 * dumped template instead of an empty cluster.
 */
export async function openPglite(
  options: { dataDir?: string; loadDataDir?: Blob | File } = {}
): Promise<SqlConnection> {
  if (options.dataDir) {
    mkdirSync(options.dataDir, { mode: PRIVATE_DIR_MODE, recursive: true });
    // mkdir leaves an existing directory's mode alone and applies the umask
    // to a new one: the cluster holds every transcript, so tighten it.
    chmodSync(options.dataDir, PRIVATE_DIR_MODE);
  }

  const db = new PGlite({
    dataDir: options.dataDir,
    loadDataDir: options.loadDataDir,
  });

  await db.waitReady;

  return connection(createSqlClient(pgliteDriver(db)), "pglite", () =>
    db.close()
  );
}

/**
 * `postgres://` → server; anything else is a PGlite data directory (already
 * resolved to an absolute path by the caller) or `:memory:`.
 */
export async function openSqlConnection(
  target: string
): Promise<SqlConnection> {
  const sql = isPostgresUrl(target)
    ? openPostgresServer(target)
    : await openPglite(target === ":memory:" ? {} : { dataDir: target });

  try {
    await migratePostgres(sql);
  } catch (error) {
    await sql.close();
    throw error;
  }

  return sql;
}
