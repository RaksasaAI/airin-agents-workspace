import type { SqlClient } from "@airin/core/sql";
import type { DatabaseAdapter } from "../../types";
import {
  toComposioToolkitRecord,
  toComposioUserConnectionRecord,
  toProfileComposioToolkitRecord,
} from "./mappers-2";
import type {
  ComposioToolkitRow,
  ComposioUserConnectionRow,
  ProfileComposioToolkitRow,
} from "./rows";

export type ComposioMethods = Pick<
  DatabaseAdapter,
  | "deleteComposioToolkit"
  | "deleteComposioUserConnection"
  | "getComposioToolkit"
  | "getComposioToolkitBySlug"
  | "getComposioUserConnection"
  | "getComposioUserConnectionById"
  | "listComposioToolkitsForOrg"
  | "listComposioUserConnectionsForUser"
  | "listProfileComposioToolkits"
  | "replaceProfileComposioToolkits"
  | "upsertComposioToolkit"
  | "upsertComposioUserConnection"
>;

const TOOLKIT_SELECT = `
  SELECT
    id,
    org_id,
    toolkit_slug,
    display_name,
    status,
    connected_account_id,
    session_id_enc,
    oauth_state_hash,
    cached_tools,
    last_error,
    created_at,
    updated_at
  FROM composio_toolkits
`;

const USER_CONNECTION_SELECT = `
  SELECT
    id,
    org_id,
    user_id,
    toolkit_id,
    status,
    connected_account_id,
    session_id_enc,
    oauth_state_hash,
    last_error,
    created_at,
    updated_at
  FROM composio_user_connections
`;

function createToolkitMethods(sql: SqlClient) {
  return {
    async deleteComposioToolkit(id: string) {
      const changes = await sql.run(
        "DELETE FROM composio_toolkits WHERE id = $1",
        [id]
      );

      return changes > 0;
    },

    async getComposioToolkit(id: string) {
      const row = await sql.one<ComposioToolkitRow>(
        `${TOOLKIT_SELECT} WHERE id = $1`,
        [id]
      );

      return row ? toComposioToolkitRecord(row) : null;
    },

    async getComposioToolkitBySlug(orgId: string, toolkitSlug: string) {
      const row = await sql.one<ComposioToolkitRow>(
        `${TOOLKIT_SELECT} WHERE org_id = $1 AND toolkit_slug = $2`,
        [orgId, toolkitSlug]
      );

      return row ? toComposioToolkitRecord(row) : null;
    },

    async listComposioToolkitsForOrg(orgId: string) {
      const rows = await sql.many<ComposioToolkitRow>(
        `${TOOLKIT_SELECT} WHERE org_id = $1 ORDER BY display_name ASC`,
        [orgId]
      );

      return rows.map((row) => toComposioToolkitRecord(row));
    },

    async listProfileComposioToolkits(profileId: string) {
      const rows = await sql.many<ProfileComposioToolkitRow>(
        `SELECT profile_id, toolkit_id, allowed_actions
        FROM profile_composio_toolkits
        WHERE profile_id = $1
        ORDER BY toolkit_id ASC`,
        [profileId]
      );

      return rows.map((row) => toProfileComposioToolkitRecord(row));
    },
  } satisfies Partial<ComposioMethods>;
}

function createUserConnectionMethods(sql: SqlClient) {
  return {
    async deleteComposioUserConnection(id: string) {
      const changes = await sql.run(
        "DELETE FROM composio_user_connections WHERE id = $1",
        [id]
      );

      return changes > 0;
    },

    async getComposioUserConnection(userId: string, toolkitId: string) {
      const row = await sql.one<ComposioUserConnectionRow>(
        `${USER_CONNECTION_SELECT} WHERE user_id = $1 AND toolkit_id = $2`,
        [userId, toolkitId]
      );

      return row ? toComposioUserConnectionRecord(row) : null;
    },

    async getComposioUserConnectionById(id: string) {
      const row = await sql.one<ComposioUserConnectionRow>(
        `${USER_CONNECTION_SELECT} WHERE id = $1`,
        [id]
      );

      return row ? toComposioUserConnectionRecord(row) : null;
    },

    async listComposioUserConnectionsForUser(orgId: string, userId: string) {
      const rows = await sql.many<ComposioUserConnectionRow>(
        `${USER_CONNECTION_SELECT} WHERE org_id = $1 AND user_id = $2 ORDER BY updated_at DESC`,
        [orgId, userId]
      );

      return rows.map((row) => toComposioUserConnectionRecord(row));
    },
  } satisfies Partial<ComposioMethods>;
}

export function createComposioMethods(sql: SqlClient): ComposioMethods {
  return {
    ...createToolkitMethods(sql),
    ...createUserConnectionMethods(sql),

    async replaceProfileComposioToolkits(profileId, assignments) {
      await sql.transaction(async (tx) => {
        await tx.run(
          "DELETE FROM profile_composio_toolkits WHERE profile_id = $1",
          [profileId]
        );

        for (const assignment of assignments) {
          await tx.run(
            `INSERT INTO profile_composio_toolkits (profile_id, toolkit_id, allowed_actions)
            VALUES ($1, $2, $3)`,
            [
              assignment.profileId,
              assignment.toolkitId,
              assignment.allowedActions
                ? JSON.stringify(assignment.allowedActions)
                : null,
            ]
          );
        }
      });
    },

    async upsertComposioToolkit(record) {
      await sql.run(
        `INSERT INTO composio_toolkits (
          id,
          org_id,
          toolkit_slug,
          display_name,
          status,
          connected_account_id,
          session_id_enc,
          oauth_state_hash,
          cached_tools,
          last_error,
          created_at,
          updated_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        ON CONFLICT (id) DO UPDATE SET
          org_id = EXCLUDED.org_id,
          toolkit_slug = EXCLUDED.toolkit_slug,
          display_name = EXCLUDED.display_name,
          status = EXCLUDED.status,
          connected_account_id = EXCLUDED.connected_account_id,
          session_id_enc = EXCLUDED.session_id_enc,
          oauth_state_hash = EXCLUDED.oauth_state_hash,
          cached_tools = EXCLUDED.cached_tools,
          last_error = EXCLUDED.last_error,
          created_at = EXCLUDED.created_at,
          updated_at = EXCLUDED.updated_at`,
        [
          record.id,
          record.orgId,
          record.toolkitSlug,
          record.displayName,
          record.status,
          null,
          null,
          null,
          JSON.stringify(record.cachedTools),
          record.lastError,
          record.createdAt,
          record.updatedAt,
        ]
      );
    },

    async upsertComposioUserConnection(record) {
      await sql.run(
        `INSERT INTO composio_user_connections (
          id,
          org_id,
          user_id,
          toolkit_id,
          status,
          connected_account_id,
          session_id_enc,
          oauth_state_hash,
          last_error,
          created_at,
          updated_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        ON CONFLICT (id) DO UPDATE SET
          org_id = EXCLUDED.org_id,
          user_id = EXCLUDED.user_id,
          toolkit_id = EXCLUDED.toolkit_id,
          status = EXCLUDED.status,
          connected_account_id = EXCLUDED.connected_account_id,
          session_id_enc = EXCLUDED.session_id_enc,
          oauth_state_hash = EXCLUDED.oauth_state_hash,
          last_error = EXCLUDED.last_error,
          created_at = EXCLUDED.created_at,
          updated_at = EXCLUDED.updated_at`,
        [
          record.id,
          record.orgId,
          record.userId,
          record.toolkitId,
          record.status,
          record.connectedAccountId,
          record.sessionIdEnc,
          record.oauthStateHash,
          record.lastError,
          record.createdAt,
          record.updatedAt,
        ]
      );
    },
  };
}
