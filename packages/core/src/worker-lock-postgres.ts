import { resolve } from "node:path";

/**
 * Cross-process single-worker lock on a Postgres server. A session-level
 * advisory lock lives as long as its connection, so it is released when the
 * worker process dies, including SIGKILL, like SQLite's OS file lock.
 */

export function isPostgresUrl(url: string | undefined): url is string {
  return url !== undefined && /^postgres(ql)?:\/\//i.test(url);
}

/** A stable signed 64-bit key for one worker's lock directory. */
export function advisoryLockKey(lockDir: string): string {
  const hash = BigInt(Bun.hash.wyhash(`airin-worker-lock:${resolve(lockDir)}`));

  return BigInt.asIntN(64, hash).toString();
}

function connect(url: string): Bun.SQL {
  // One connection that never idles out: the lock belongs to its session.
  return new Bun.SQL(url, { idleTimeout: 0, max: 1, maxLifetime: 0 });
}

/** The open connection that holds the lock, or null when another holds it. */
export async function tryAcquireAdvisoryLock(
  url: string,
  key: string
): Promise<Bun.SQL | null> {
  const sql = connect(url);

  try {
    const [row] = await sql.unsafe<{ locked: boolean }[]>(
      "SELECT pg_try_advisory_lock($1::bigint) AS locked",
      [key]
    );

    if (row?.locked) {
      return sql;
    }
  } catch (error) {
    await sql.close();
    throw error;
  }

  await sql.close();

  return null;
}

/** True while any session holds the lock; reads pg_locks without taking it. */
export async function isAdvisoryLockHeld(
  url: string,
  key: string
): Promise<boolean> {
  const sql = connect(url);

  try {
    // A single bigint key is stored as classid (high half), objid (low half).
    const [row] = await sql.unsafe<{ held: boolean }[]>(
      `SELECT EXISTS (SELECT 1 FROM pg_locks
        WHERE locktype = 'advisory' AND granted AND objsubid = 1
          AND database = (SELECT oid FROM pg_database WHERE datname = current_database())
          AND classid::bigint = (($1::bigint >> 32) & 4294967295)
          AND objid::bigint = ($1::bigint & 4294967295)) AS held`,
      [key]
    );

    return row?.held === true;
  } finally {
    await sql.close();
  }
}
