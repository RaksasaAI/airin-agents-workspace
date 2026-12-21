import { join } from "node:path";
import {
  assertConfigPathSegment,
  getOrgPluginDataDir,
  getUserConfigDir,
} from "@airin/core";
import type { SandboxProvider, SqlClient } from "@airin/core/sql";
import {
  createSandboxProvider,
  isPostgresUrl,
  openSandboxDatabase,
} from "@airin/db";

let sandboxDatabase: SqlClient | undefined;

/**
 * The separate sandbox database (SANDBOX_DATABASE_URL) when one is
 * configured, for exports and restores of `airin_sbx_*` schemas. Undefined:
 * the schemas live in the main database.
 */
export function getSandboxDatabase(): SqlClient | undefined {
  return sandboxDatabase;
}

/**
 * Opens SANDBOX_DATABASE_URL when set and returns the admin client and URL
 * that sandboxes are provisioned with: that database, or the main one.
 */
export async function openServerSandboxDatabase(
  main: SqlClient,
  databaseUrl: string,
  sandboxDatabaseUrl: string | undefined
): Promise<{ admin: SqlClient; databaseUrl: string }> {
  if (!sandboxDatabaseUrl) {
    sandboxDatabase = undefined;

    return { admin: main, databaseUrl };
  }

  if (!isPostgresUrl(databaseUrl)) {
    throw new Error(
      "SANDBOX_DATABASE_URL needs DATABASE_URL to be a postgres:// URL too."
    );
  }

  const mainDatabase = (
    await main.one<{ name: string }>("SELECT current_database() AS name")
  )?.name;

  sandboxDatabase = await openSandboxDatabase(
    sandboxDatabaseUrl,
    mainDatabase ?? ""
  );

  return { admin: sandboxDatabase, databaseUrl: sandboxDatabaseUrl };
}

/**
 * The server's SQL sandboxes (plugin data and the agent `sqlite` tool). On a
 * Postgres server they are schemas with their own login roles (in the
 * SANDBOX_DATABASE_URL database when one is set, see
 * openServerSandboxDatabase); with embedded PGlite each one is a cluster next
 * to the SQLite file it replaces.
 */
export function createServerSandboxProvider(
  admin: SqlClient,
  databaseUrl: string,
  configDir = getUserConfigDir()
): SandboxProvider {
  return createSandboxProvider({
    admin,
    databaseUrl,
    pgliteDataDir: (kind, id) => {
      if (kind === "plugin") {
        const [orgId = "", pluginId = ""] = id.split("/");

        return join(
          getOrgPluginDataDir(orgId, pluginId, configDir),
          "db",
          "pglite"
        );
      }

      if (kind === "org") {
        return join(
          configDir,
          "orgs",
          assertConfigPathSegment(id, "orgId"),
          "workflow-data.pglite"
        );
      }

      return join(
        configDir,
        "sql-sandboxes",
        "profiles",
        assertConfigPathSegment(id, "profileId")
      );
    },
  });
}
