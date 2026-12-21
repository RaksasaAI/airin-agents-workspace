import { existsSync } from "node:fs";
import { rm } from "node:fs/promises";
import {
  type OpenSandboxOptions,
  type SandboxKind,
  type SandboxProvider,
  type SqlClient,
  sandboxSchemaName,
} from "@airin/core/sql";
import { isPostgresUrl } from "./connection";
import { type ManagedClient, managedClient } from "./sandbox-client";
import { importLegacySandboxFile } from "./sandbox-legacy";
import { openPgliteSandbox } from "./sandbox-pglite";
import {
  dropPostgresSandbox,
  openPostgresSandboxPool,
  provisionPostgresSandbox,
} from "./sandbox-postgres";

export interface SandboxProviderOptions {
  /**
   * Admin client on the main database. Required with a postgres:// URL: it
   * provisions sandbox roles and schemas.
   */
  admin?: SqlClient;
  /** The app's DATABASE_URL; postgres:// selects server sandboxes. */
  databaseUrl?: string;
  /** Close an embedded sandbox after this long unused (default 5 min). */
  idleMs?: number;
  /**
   * Embedded mode: the PGlite data directory of a sandbox. Return undefined
   * (or omit) for an in-memory sandbox, as tests do.
   */
  pgliteDataDir?: (kind: SandboxKind, id: string) => string | undefined;
}

interface OpenSandbox extends ManagedClient {
  legacy?: Promise<unknown>;
}

const DEFAULT_IDLE_MS = 5 * 60_000;

/**
 * Opens SQL sandboxes (see SandboxProvider in @airin/core/sql). On a Postgres
 * server: one schema + login role each, provisioned on first use. Otherwise:
 * one embedded PGlite cluster each.
 */
export function createSandboxProvider(
  options: SandboxProviderOptions = {}
): SandboxProvider {
  const server =
    options.databaseUrl && isPostgresUrl(options.databaseUrl)
      ? options.databaseUrl
      : undefined;

  if (server && !options.admin) {
    throw new Error("A Postgres sandbox provider needs the admin client.");
  }

  const open = new Map<string, OpenSandbox>();

  const dataDir = (kind: SandboxKind, id: string) =>
    server ? undefined : options.pgliteDataDir?.(kind, id);

  const sandboxFor = (kind: SandboxKind, id: string): OpenSandbox => {
    const schema = sandboxSchemaName(kind, id);
    const cached = open.get(schema);

    if (cached) {
      return cached;
    }

    const directory = dataDir(kind, id);

    const created: OpenSandbox = server
      ? managedClient(async () =>
          openPostgresSandboxPool(
            server,
            await provisionPostgresSandbox(options.admin!, kind, id, schema)
          )
        )
      : managedClient(
          () => openPgliteSandbox(schema, directory),
          // An in-memory sandbox is its data: never close it while in use.
          directory ? (options.idleMs ?? DEFAULT_IDLE_MS) : undefined
        );

    open.set(schema, created);

    return created;
  };

  return {
    async close() {
      const sandboxes = [...open.values()];
      open.clear();
      await Promise.all(sandboxes.map((sandbox) => sandbox.close()));
    },

    async dropSandbox(kind, id) {
      const schema = sandboxSchemaName(kind, id);
      const sandbox = open.get(schema);
      open.delete(schema);
      await sandbox?.close();

      if (server) {
        await dropPostgresSandbox(options.admin!, schema);

        return;
      }

      const directory = dataDir(kind, id);

      if (directory) {
        await rm(directory, { force: true, recursive: true });
      }
    },

    async hasSandbox(kind, id) {
      const schema = sandboxSchemaName(kind, id);

      if (server) {
        return Boolean(
          await options.admin!.one(
            "SELECT 1 FROM pg_namespace WHERE nspname = $1",
            [schema]
          )
        );
      }

      const directory = dataDir(kind, id);

      return directory ? existsSync(directory) : open.has(schema);
    },

    async openSandbox(kind, id, openOptions: OpenSandboxOptions = {}) {
      const sandbox = sandboxFor(kind, id);
      // Opening provisions the role and schema (or the PGlite cluster).
      await sandbox.client.one("SELECT 1");
      const legacy = openOptions.legacySqlitePath;

      if (legacy && existsSync(legacy)) {
        // One import at a time per sandbox; a failed one retries next open.
        const previous = sandbox.legacy ?? Promise.resolve();
        sandbox.legacy = previous.then(() =>
          importLegacySandboxFile(sandbox.client, legacy)
        );
        await sandbox.legacy;
      }

      return sandbox.client;
    },
  };
}
