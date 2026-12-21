import { join } from "node:path";
import {
  assertConfigPathSegment,
  getOrgPluginDataDir,
  getUserConfigDir,
} from "@airin/core";
import type { SandboxProvider, SqlClient } from "@airin/core/sql";
import { createSandboxProvider } from "@airin/db";

/**
 * The server's SQL sandboxes (plugin data and the agent `sqlite` tool). On a
 * Postgres server they are schemas with their own login roles; with embedded
 * PGlite each one is a cluster next to the SQLite file it replaces.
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
