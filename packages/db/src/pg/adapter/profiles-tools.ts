import type { SqlClient } from "@airin/core/sql";
import type { DatabaseAdapter } from "../../types";
import {
  encryptMcpConfig,
  toMcpServerRecord,
  toProfileRecord,
  toToolRecord,
} from "./mappers-1";
import type { McpServerRow, ProfileRow, ToolRow } from "./rows";

export type ToolAndMcpMethods = Pick<
  DatabaseAdapter,
  | "assignMcpServerToProfile"
  | "assignToolToProfile"
  | "countProfileMcpAssignments"
  | "deleteMcpServer"
  | "deleteTool"
  | "getMcpServer"
  | "getMcpServerByName"
  | "getTool"
  | "getToolByName"
  | "getToolByNameForOrg"
  | "listMcpServerProfileCounts"
  | "listMcpServers"
  | "listMcpServersForProfile"
  | "listProfilesForMcpServer"
  | "listTools"
  | "listToolsForProfile"
  | "unassignMcpServerFromProfile"
  | "unassignToolFromProfile"
  | "upsertMcpServer"
  | "upsertTool"
>;

function createToolMethods(sql: SqlClient) {
  return {
    async assignToolToProfile(profileId: string, toolId: string) {
      await sql.run(
        `INSERT INTO profile_tools (profile_id, tool_id)
        VALUES ($1, $2)
        ON CONFLICT DO NOTHING`,
        [profileId, toolId]
      );
    },

    deleteTool(id: string) {
      // Unassign + delete in one transaction so seed/admin delete cannot
      // leave partial state.
      return sql.transaction(async (tx) => {
        await tx.run("DELETE FROM profile_tools WHERE tool_id = $1", [id]);

        return (await tx.run("DELETE FROM tools WHERE id = $1", [id])) > 0;
      });
    },

    async getTool(id: string) {
      const row = await sql.one<ToolRow>("SELECT * FROM tools WHERE id = $1", [
        id,
      ]);

      return row ? toToolRecord(row) : null;
    },

    async getToolByName(name: string) {
      const row = await sql.one<ToolRow>(
        "SELECT * FROM tools WHERE name = $1",
        [name]
      );

      return row ? toToolRecord(row) : null;
    },

    async getToolByNameForOrg(orgId: string, name: string) {
      // The org's own tool wins over a global tool of the same name; tools
      // owned by another organization are never visible to name lookups.
      const row = await sql.one<ToolRow>(
        `SELECT * FROM tools
        WHERE name = $1 AND (org_id IS NULL OR org_id = $2)
        ORDER BY org_id IS NULL
        LIMIT 1`,
        [name, orgId]
      );

      return row ? toToolRecord(row) : null;
    },

    async listTools() {
      const rows = await sql.many<ToolRow>(
        "SELECT * FROM tools ORDER BY created_at ASC, id ASC"
      );

      return rows.map((row) => toToolRecord(row));
    },

    async listToolsForProfile(profileId: string) {
      const rows = await sql.many<ToolRow>(
        `SELECT tools.*
        FROM profile_tools
        INNER JOIN tools ON profile_tools.tool_id = tools.id
        WHERE profile_tools.profile_id = $1
        ORDER BY profile_tools.tool_id ASC`,
        [profileId]
      );

      return rows.map((row) => toToolRecord(row));
    },

    async unassignToolFromProfile(profileId: string, toolId: string) {
      const changes = await sql.run(
        "DELETE FROM profile_tools WHERE profile_id = $1 AND tool_id = $2",
        [profileId, toolId]
      );

      return changes > 0;
    },
  } satisfies Partial<ToolAndMcpMethods>;
}

function createMcpServerMethods(sql: SqlClient) {
  return {
    async assignMcpServerToProfile(profileId: string, serverId: string) {
      await sql.run(
        `INSERT INTO profile_mcp_servers (profile_id, server_id)
        VALUES ($1, $2)
        ON CONFLICT DO NOTHING`,
        [profileId, serverId]
      );
    },

    async countProfileMcpAssignments() {
      const row = await sql.one<{ count: number }>(
        "SELECT COUNT(*) AS count FROM profile_mcp_servers"
      );

      return row?.count ?? 0;
    },

    deleteMcpServer(id: string) {
      return sql.transaction(async (tx) => {
        await tx.run("DELETE FROM profile_mcp_servers WHERE server_id = $1", [
          id,
        ]);

        return (
          (await tx.run("DELETE FROM mcp_servers WHERE id = $1", [id])) > 0
        );
      });
    },

    async getMcpServer(id: string) {
      const row = await sql.one<McpServerRow>(
        "SELECT * FROM mcp_servers WHERE id = $1",
        [id]
      );

      return row ? await toMcpServerRecord(row) : null;
    },

    async getMcpServerByName(name: string, orgId: string | null = null) {
      const row = await sql.one<McpServerRow>(
        "SELECT * FROM mcp_servers WHERE name = $1 AND org_id IS NOT DISTINCT FROM $2::text",
        [name, orgId]
      );

      return row ? await toMcpServerRecord(row) : null;
    },

    async listMcpServerProfileCounts() {
      const counts: Record<string, number> = {};

      const rows = await sql.many<{ count: number; server_id: string }>(
        `SELECT server_id, COUNT(*) AS count
        FROM profile_mcp_servers
        GROUP BY server_id`
      );

      for (const row of rows) {
        counts[row.server_id] = row.count;
      }

      return counts;
    },

    async listMcpServers(orgId?: string | null) {
      const rows =
        orgId === undefined
          ? await sql.many<McpServerRow>(
              "SELECT * FROM mcp_servers ORDER BY created_at ASC, id ASC"
            )
          : await sql.many<McpServerRow>(
              "SELECT * FROM mcp_servers WHERE org_id = $1 ORDER BY created_at ASC, id ASC",
              [orgId]
            );

      return Promise.all(rows.map((row) => toMcpServerRecord(row)));
    },

    async listMcpServersForProfile(profileId: string) {
      const rows = await sql.many<McpServerRow>(
        `SELECT mcp_servers.*
        FROM mcp_servers
        INNER JOIN profile_mcp_servers ON profile_mcp_servers.server_id = mcp_servers.id
        WHERE profile_mcp_servers.profile_id = $1
        AND mcp_servers.enabled = 1
        ORDER BY mcp_servers.name ASC`,
        [profileId]
      );

      return Promise.all(rows.map((row) => toMcpServerRecord(row)));
    },

    async listProfilesForMcpServer(serverId: string) {
      const rows = await sql.many<ProfileRow>(
        `SELECT profiles.*
        FROM profiles
        INNER JOIN profile_mcp_servers ON profile_mcp_servers.profile_id = profiles.id
        WHERE profile_mcp_servers.server_id = $1
        ORDER BY profiles.name ASC`,
        [serverId]
      );

      return rows.map((row) => toProfileRecord(row));
    },

    async unassignMcpServerFromProfile(profileId: string, serverId: string) {
      const changes = await sql.run(
        "DELETE FROM profile_mcp_servers WHERE profile_id = $1 AND server_id = $2",
        [profileId, serverId]
      );

      return changes > 0;
    },
  } satisfies Partial<ToolAndMcpMethods>;
}

export function createToolAndMcpMethods(sql: SqlClient): ToolAndMcpMethods {
  return {
    ...createToolMethods(sql),
    ...createMcpServerMethods(sql),

    async upsertMcpServer(record) {
      await sql.run(
        `INSERT INTO mcp_servers (
          id, name, transport, config, enabled, status, last_error, cached_tools, created_at, updated_at, org_id
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          transport = EXCLUDED.transport,
          config = EXCLUDED.config,
          enabled = EXCLUDED.enabled,
          status = EXCLUDED.status,
          last_error = EXCLUDED.last_error,
          cached_tools = EXCLUDED.cached_tools,
          updated_at = EXCLUDED.updated_at`,
        [
          record.id,
          record.name,
          record.transport,
          await encryptMcpConfig(record.id, record.config),
          record.enabled ? 1 : 0,
          record.status,
          record.lastError,
          JSON.stringify(record.cachedTools ?? []),
          record.createdAt,
          record.updatedAt,
          record.orgId ?? null,
        ]
      );
    },

    async upsertTool(record) {
      await sql.run(
        `INSERT INTO tools (
          id, name, description, handler_type, handler_config, org_id, plugin_id, plugin_key, created_at, updated_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          description = EXCLUDED.description,
          handler_type = EXCLUDED.handler_type,
          handler_config = EXCLUDED.handler_config,
          org_id = EXCLUDED.org_id,
          plugin_id = EXCLUDED.plugin_id,
          plugin_key = EXCLUDED.plugin_key,
          updated_at = EXCLUDED.updated_at`,
        [
          record.id,
          record.name,
          record.description,
          record.handlerType,
          JSON.stringify(record.handlerConfig ?? {}),
          record.orgId ?? null,
          record.pluginId ?? null,
          record.pluginKey ?? null,
          record.createdAt,
          record.updatedAt,
        ]
      );
    },
  };
}
