import { mkdir, readdir } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { AirinApiError, pathExists } from "@airin/core";
import {
  getSandboxProvider,
  hasSandboxProvider,
  type SqlClient,
} from "@airin/core/sql";
import {
  createInMemoryDatabase,
  createPostgresAdapter,
  importLegacySqlite,
} from "@airin/db";
import type { DatabaseDumpManifest } from "./data-portability-db";
import {
  loadPublicTables,
  readDatabaseDump,
  restoreDatabaseDump,
} from "./data-portability-db-restore";
import { ManagedSecrets } from "./managed-secrets";

/**
 * Where format-1 archives (before Postgres) kept the main SQLite file: the
 * server default (`data/sqlite/airin.sqlite`), the desktop app
 * (`sqlite/airin.sqlite`) and older flat layouts.
 */
const LEGACY_DATABASE_LAYOUTS: readonly string[] = [
  "data/sqlite/airin.sqlite",
  "sqlite/airin.sqlite",
  "airin.sqlite",
  "airin.db",
];

/** The database part of a staged archive. */
export interface StagedDatabase {
  /** Format 2: the Postgres dump under `airin-db/`. */
  dump: DatabaseDumpManifest | null;
  /** Format 1: the SQLite file it carried, imported by the legacy importer. */
  legacySqlite: string | null;
  /** Archive paths that hold database data, never copied into the root. */
  paths: string[];
}

export async function readStagedDatabase(
  stagedRoot: string,
  formatVersion: number
): Promise<StagedDatabase> {
  if (formatVersion >= 2) {
    return {
      dump: await readDatabaseDump(stagedRoot),
      legacySqlite: null,
      paths: [],
    };
  }

  const paths: string[] = [];
  let legacySqlite: string | null = null;

  for (const layout of LEGACY_DATABASE_LAYOUTS) {
    if (await pathExists(join(stagedRoot, layout))) {
      legacySqlite ??= join(stagedRoot, layout);
      paths.push(layout, `${layout}-wal`, `${layout}-shm`);
    }
  }

  return { dump: null, legacySqlite, paths };
}

export function hasDatabaseData(staged: StagedDatabase): boolean {
  return Boolean(staged.legacySqlite || staged.dump);
}

/** Publications the live install allows now, read before it is replaced. */
export async function readPermittedPublications(
  sql: SqlClient
): Promise<Set<string>> {
  const rows = await sql.many<{
    id: string;
    org_id: string;
    resource_id: string;
    resource_kind: string;
  }>("SELECT id, org_id, resource_kind, resource_id FROM org_shared_resources");

  return new Set(
    rows.map((row) =>
      JSON.stringify([row.id, row.org_id, row.resource_kind, row.resource_id])
    )
  );
}

/**
 * A backup must not bring back a publication revoked since it was taken,
 * and restored plugins stay disabled until an admin enables them again.
 */
async function sanitizeRestoredDatabase(
  tx: SqlClient,
  permittedPublications: ReadonlySet<string>
): Promise<void> {
  const publications = await tx.many<{
    id: string;
    org_id: string;
    resource_id: string;
    resource_kind: string;
  }>("SELECT id, org_id, resource_kind, resource_id FROM org_shared_resources");

  for (const publication of publications) {
    const key = JSON.stringify([
      publication.id,
      publication.org_id,
      publication.resource_kind,
      publication.resource_id,
    ]);

    if (!permittedPublications.has(key)) {
      await tx.run("DELETE FROM org_shared_resources WHERE id = $1", [
        publication.id,
      ]);
    }
  }

  await tx.run(
    `UPDATE org_plugins
        SET lifecycle_state = 'disabled', pending_operation = NULL,
            revision = revision + 1, updated_at = $1
      WHERE lifecycle_state <> 'retained'`,
    [new Date().toISOString()]
  );
}

/**
 * Replaces every row inside the caller's transaction: the dump (or a
 * format-1 SQLite file through the legacy importer), then publication and
 * plugin sanitation, then the secrets check and the move of file-kept
 * secrets into the restored rows. Throwing rolls all of it back.
 */
export async function replaceDatabase(
  tx: SqlClient,
  stagedRoot: string,
  staged: StagedDatabase,
  permittedPublications: ReadonlySet<string>,
  sandboxTx: SqlClient = tx
): Promise<void> {
  await restoreDatabaseDump(tx, stagedRoot, staged.dump, sandboxTx);

  if (staged.legacySqlite) {
    await importLegacySqlite(tx, staged.legacySqlite, { force: true });
  }

  await sanitizeRestoredDatabase(tx, permittedPublications);
  const secrets = new ManagedSecrets(createPostgresAdapter(tx));
  await checkSecrets(secrets);
  await secrets.migrateLegacyFiles(stagedRoot);
}

/**
 * Named check: migrateLegacyFiles re-runs it, but its plain Error would
 * reach restore clients as a generic "unexpected server error".
 */
async function checkSecrets(secrets: ManagedSecrets): Promise<void> {
  try {
    await secrets.checkIntegrity();
  } catch (error) {
    // formatServerError only logs non-AirinApiError causes; log here so the
    // underlying failure stays diagnosable.
    console.error("Restored secrets integrity check failed:", error);
    throw new AirinApiError(
      "Saved secrets in this backup cannot be decrypted with this install's AIRIN_SECRETS_KEY. Re-enter provider keys after restore, or remove saved secrets from the backup.",
      400
    );
  }
}

const SECRET_TABLES = ["managed_secrets", "automation_webhook_secrets"];

/**
 * Checks, before anything live is touched, that this install's key opens
 * the secrets in the dump: their two tables are loaded into a scratch
 * in-memory database. A format-1 archive is checked inside the restore.
 */
export async function checkStagedSecrets(
  stagedRoot: string,
  staged: StagedDatabase
): Promise<void> {
  const dumped = new Set(
    staged.dump?.schemas
      .find((schema) => schema.name === "public")
      ?.tables.filter((table) => table.rows > 0)
      .map((table) => table.name) ?? []
  );

  const tables = SECRET_TABLES.filter((name) => dumped.has(name));

  if (!(staged.dump && tables.length > 0)) {
    return;
  }

  const dump = staged.dump;
  const scratch = createInMemoryDatabase();

  try {
    await scratch.sql.transaction((tx) =>
      loadPublicTables(tx, stagedRoot, dump, tables)
    );
    await checkSecrets(new ManagedSecrets(scratch.adapter));
  } finally {
    await scratch.close();
  }
}

/**
 * Closes every open SQL sandbox. Embedded sandboxes are data directories in
 * the root that a restore replaces and an export copies; server sandboxes
 * are provisioned again (owner, role, password) on their next open.
 */
export async function closeSqlSandboxes(): Promise<void> {
  if (hasSandboxProvider()) {
    await getSandboxProvider().close();
  }
}

/**
 * Directories a Postgres data directory needs that start out empty. A ZIP
 * archive keeps files only, so an embedded sandbox (a PGlite data directory
 * copied as files) comes back without them and would not start.
 */
const EMPTY_POSTGRES_DIRS = [
  "pg_commit_ts",
  "pg_dynshmem",
  "pg_logical/mappings",
  "pg_logical/snapshots",
  "pg_notify",
  "pg_replslot",
  "pg_serial",
  "pg_snapshots",
  "pg_stat",
  "pg_stat_tmp",
  "pg_tblspc",
  "pg_twophase",
  "pg_wal/archive_status",
  "pg_wal/summaries",
];

/** Recreates the empty directories of every data directory in a staged root. */
export async function restoreEmptyPostgresDirs(
  stagedRoot: string
): Promise<void> {
  const entries = await readdir(stagedRoot, { recursive: true });

  for (const entry of entries) {
    if (basename(entry) === "PG_VERSION") {
      const dataDir = join(stagedRoot, dirname(entry));

      for (const name of EMPTY_POSTGRES_DIRS) {
        await mkdir(join(dataDir, name), { mode: 0o700, recursive: true });
      }
    }
  }
}
