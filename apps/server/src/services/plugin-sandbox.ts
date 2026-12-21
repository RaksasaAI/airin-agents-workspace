import {
  getSandboxProvider,
  hasSandboxProvider,
  isTransactionControlStatement,
  type SandboxProvider,
  type SqlClient,
  splitSqlStatements,
} from "@airin/core/sql";
import { createSandboxProvider } from "@airin/db";
import { z } from "zod";

/**
 * Plugin data lives in a private Postgres schema per installed plugin (see
 * SandboxProvider). This module owns the sandbox id, the plugin migration
 * ledger inside it, and the test fallback provider.
 */

export interface PluginMigrationFile {
  checksum: string;
  id: string;
  sql: string;
}

/** Inside the plugin's own schema; plugin code can see it but not others'. */
const MIGRATION_LEDGER_TABLE = "_plugin_migrations";

export class PluginMigrationError extends Error {
  constructor(
    readonly reason: "checksum_mismatch" | "migration downgrade",
    message: string = reason
  ) {
    super(message);
    this.name = "PluginMigrationError";
  }
}

export function pluginSandboxId(orgId: string, pluginId: string): string {
  return `${orgId}/${pluginId}`;
}

// Without a registered provider (unit tests), each config dir gets its own
// in-memory provider so tests never share plugin data.
const fallbackProviders = new Map<string, SandboxProvider>();

export function pluginSandboxProvider(configDir: string): SandboxProvider {
  if (hasSandboxProvider()) {
    return getSandboxProvider();
  }

  let provider = fallbackProviders.get(configDir);

  if (!provider) {
    provider = createSandboxProvider();
    fallbackProviders.set(configDir, provider);
  }

  return provider;
}

export async function closeFallbackPluginSandboxes(): Promise<void> {
  const providers = [...fallbackProviders.values()];
  fallbackProviders.clear();
  await Promise.all(providers.map((provider) => provider.close()));
}

async function ensureLedger(tx: SqlClient): Promise<void> {
  // Plugins of one Postgres server share its advisory lock space: key on
  // the sandbox's own schema so two plugins never wait for each other.
  await tx.one(
    "SELECT pg_advisory_xact_lock(hashtextextended(current_schema(), 0))"
  );
  await tx.exec(
    `CREATE TABLE IF NOT EXISTS ${MIGRATION_LEDGER_TABLE} (
       id TEXT PRIMARY KEY NOT NULL,
       checksum TEXT NOT NULL,
       applied_at TEXT NOT NULL
     )`
  );
}

const appliedRowsSchema = z.array(
  z.object({ checksum: z.string(), id: z.string() })
);

async function readApplied(
  tx: SqlClient
): Promise<Array<{ checksum: string; id: string }>> {
  return appliedRowsSchema.parse(
    await tx.many(
      `SELECT id, checksum FROM ${MIGRATION_LEDGER_TABLE} ORDER BY applied_at ASC, id ASC`
    )
  );
}

function assertCompatible(
  applied: Array<{ checksum: string; id: string }>,
  incoming: PluginMigrationFile[]
): void {
  if (applied.length > incoming.length) {
    throw new PluginMigrationError("migration downgrade");
  }

  const incomingById = new Map(incoming.map((row) => [row.id, row]));

  for (const row of applied) {
    const expected = incomingById.get(row.id);

    if (!expected) {
      throw new PluginMigrationError("migration downgrade");
    }

    if (expected.checksum !== row.checksum) {
      throw new PluginMigrationError("checksum_mismatch");
    }
  }
}

/** Number of migrations the sandbox has not applied yet. */
export async function countPendingPluginMigrations(
  sandbox: SqlClient,
  migrations: PluginMigrationFile[]
): Promise<number> {
  return await sandbox.transaction(async (tx) => {
    await ensureLedger(tx);
    const applied = await readApplied(tx);
    assertCompatible(applied, migrations);
    const ids = new Set(applied.map((row) => row.id));

    return migrations.filter((migration) => !ids.has(migration.id)).length;
  });
}

/**
 * Applies pending migrations in one transaction: a failing one leaves the
 * sandbox as it was. A migration may not end or split that transaction.
 */
export async function applyPluginMigrations(
  sandbox: SqlClient,
  migrations: PluginMigrationFile[]
): Promise<string[]> {
  for (const migration of migrations) {
    if (splitSqlStatements(migration.sql).some(isTransactionControlStatement)) {
      throw new Error(
        `Migration ${migration.id} must not contain transaction statements (BEGIN, COMMIT, ROLLBACK, SAVEPOINT).`
      );
    }
  }

  return await sandbox.transaction(async (tx) => {
    await ensureLedger(tx);
    const applied = await readApplied(tx);
    assertCompatible(applied, migrations);
    const ids = new Set(applied.map((row) => row.id));
    const ran: string[] = [];

    for (const migration of migrations) {
      if (ids.has(migration.id)) {
        continue;
      }

      await tx.exec(migration.sql);
      await tx.run(
        `INSERT INTO ${MIGRATION_LEDGER_TABLE} (id, checksum, applied_at) VALUES ($1, $2, $3)`,
        [migration.id, migration.checksum, new Date().toISOString()]
      );
      ran.push(migration.id);
    }

    return ran;
  });
}

export interface PendingPluginMigration {
  /** Makes the migrations permanent. */
  commit(): Promise<void>;
  /** Undoes them; safe after commit or a second time. */
  rollback(): Promise<void>;
}

export const NO_PENDING_MIGRATION: PendingPluginMigration = {
  commit: async () => undefined,
  rollback: async () => undefined,
};

class RollbackSignal extends Error {}

/**
 * Applies the migrations in a transaction the caller ends: lifecycle code
 * commits only once the new release is published, so a failure in between
 * leaves the old release with the schema it knows. A crash after publishing
 * but before commit heals itself: the next open applies what is pending.
 */
export async function beginPluginMigrations(
  sandbox: SqlClient,
  migrations: PluginMigrationFile[]
): Promise<PendingPluginMigration> {
  let finish: (commit: boolean) => void = () => undefined;

  const outcome = new Promise<void>((resolve, reject) => {
    finish = (commit) => (commit ? resolve() : reject(new RollbackSignal()));
  });

  let applied: () => void = () => undefined;

  const ready = new Promise<void>((resolve) => {
    applied = resolve;
  });

  const done = sandbox.transaction(async (tx) => {
    await applyPluginMigrations(tx, migrations);
    applied();
    await outcome;
  });

  let ended = false;

  const end = async (commit: boolean) => {
    if (ended) {
      return;
    }

    ended = true;
    finish(commit);

    try {
      await done;
    } catch (error) {
      if (!(error instanceof RollbackSignal)) {
        throw error;
      }
    }
  };

  // Either the migrations ran and wait for the caller, or `done` failed.
  await Promise.race([ready, done]);

  return { commit: () => end(true), rollback: () => end(false) };
}
