import type { SqlClient } from "@airin/core/sql";
import type { DatabaseAdapter } from "../../types";
import { toProfileRecord } from "./mappers-1";
import { toProfileChangeEventRecord } from "./mappers-2";
import { moveProfile } from "./profiles-move";
import {
  INSERT_PROFILE_IF_ABSENT_SQL,
  profileInsertArgs,
  runUpsertProfile,
  upsertDefaultProfile,
} from "./profiles-records";
import type { ProfileChangeEventRow, ProfileRow } from "./rows";

export type ProfileRecordMethods = Pick<
  DatabaseAdapter,
  | "createProfileChangeEvent"
  | "createProfileIfAbsent"
  | "deleteProfile"
  | "deleteProfileAndPromoteDefault"
  | "deleteProfileForOrg"
  | "getDefaultProfileForOrg"
  | "getProfile"
  | "getProfileForOrg"
  | "listProfileChangeEvents"
  | "listProfiles"
  | "listProfilesForOrg"
  | "moveProfile"
  | "upsertProfile"
>;

const GET_DEFAULT_PROFILE_SQL =
  "SELECT * FROM profiles WHERE org_id = $1 AND is_default = 1 LIMIT 1";

function deleteProfileAndPromoteDefault(
  sql: SqlClient,
  id: string,
  orgId: string,
  successorId?: string
): Promise<boolean> {
  return sql.transaction(async (tx) => {
    const current = await tx.one<ProfileRow>(
      "SELECT * FROM profiles WHERE id = $1 AND org_id = $2 FOR UPDATE",
      [id, orgId]
    );

    if (current?.is_default && !successorId) {
      throw new Error("Default profile changed during deletion.");
    }

    const deleted =
      (await tx.run("DELETE FROM profiles WHERE id = $1 AND org_id = $2", [
        id,
        orgId,
      ])) > 0;

    if (
      deleted &&
      successorId &&
      !(await tx.one(GET_DEFAULT_PROFILE_SQL, [orgId])) &&
      (await tx.run(
        "UPDATE profiles SET is_default = 1, updated_at = $1 WHERE id = $2 AND org_id = $3",
        [new Date().toISOString(), successorId, orgId]
      )) !== 1
    ) {
      throw new Error("Successor profile not found.");
    }

    return deleted;
  });
}

export function createProfileRecordMethods(
  sql: SqlClient
): ProfileRecordMethods {
  return {
    async createProfileChangeEvent(record) {
      await sql.run(
        `INSERT INTO profile_change_events (
          id, org_id, profile_id, actor_user_id, source, field,
          before_value, after_value, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          record.id,
          record.orgId,
          record.profileId,
          record.actorUserId,
          record.source,
          record.field,
          record.beforeValue,
          record.afterValue,
          record.createdAt,
        ]
      );
    },

    async createProfileIfAbsent(record) {
      const changes = await sql.run(
        INSERT_PROFILE_IF_ABSENT_SQL,
        profileInsertArgs(record)
      );

      return changes > 0;
    },

    async deleteProfile(id) {
      return (await sql.run("DELETE FROM profiles WHERE id = $1", [id])) > 0;
    },

    deleteProfileAndPromoteDefault(id, orgId, successorId) {
      return deleteProfileAndPromoteDefault(sql, id, orgId, successorId);
    },

    async deleteProfileForOrg(id, orgId) {
      const changes = await sql.run(
        "DELETE FROM profiles WHERE id = $1 AND org_id = $2",
        [id, orgId]
      );

      return changes > 0;
    },

    async getDefaultProfileForOrg(orgId) {
      const row = await sql.one<ProfileRow>(GET_DEFAULT_PROFILE_SQL, [orgId]);

      return row ? toProfileRecord(row) : null;
    },

    async getProfile(id) {
      const row = await sql.one<ProfileRow>(
        "SELECT * FROM profiles WHERE id = $1",
        [id]
      );

      return row ? toProfileRecord(row) : null;
    },

    async getProfileForOrg(id, orgId) {
      const row = await sql.one<ProfileRow>(
        "SELECT * FROM profiles WHERE id = $1 AND org_id = $2",
        [id, orgId]
      );

      return row ? toProfileRecord(row) : null;
    },

    async listProfileChangeEvents(orgId, profileId, options = {}) {
      const rows = await sql.many<ProfileChangeEventRow>(
        `SELECT
          id, org_id, profile_id, actor_user_id, source, field,
          before_value, after_value, created_at
        FROM profile_change_events
        WHERE org_id = $1 AND profile_id = $2
        ORDER BY created_at DESC, id DESC
        LIMIT $3 OFFSET $4`,
        [orgId, profileId, options.limit ?? 100, options.offset ?? 0]
      );

      return rows.map(toProfileChangeEventRecord);
    },

    async listProfiles() {
      const rows = await sql.many<ProfileRow>(
        "SELECT * FROM profiles ORDER BY created_at ASC, id ASC"
      );

      return rows.map((row) => toProfileRecord(row));
    },

    async listProfilesForOrg(orgId) {
      const rows = await sql.many<ProfileRow>(
        "SELECT * FROM profiles WHERE org_id = $1 ORDER BY is_default DESC, name ASC",
        [orgId]
      );

      return rows.map((row) => toProfileRecord(row));
    },

    moveProfile(
      profileId,
      sourceOrgId,
      targetOrgId,
      workspaceFrom,
      workspaceTo
    ) {
      return moveProfile(sql, {
        profileId,
        sourceOrgId,
        targetOrgId,
        workspaceFrom,
        workspaceTo,
      });
    },

    async upsertProfile(record) {
      if (record.isDefault && record.orgId) {
        await upsertDefaultProfile(sql, { ...record, orgId: record.orgId });

        return;
      }

      await runUpsertProfile(sql, record);
    },
  };
}
