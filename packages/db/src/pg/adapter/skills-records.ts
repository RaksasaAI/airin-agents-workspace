import type { SqlClient } from "@airin/core/sql";
import type { DatabaseAdapter } from "../../types";
import { toSkillRecord, toSkillUsageRecord } from "./mappers-1";
import { toSkillVersionRecord } from "./mappers-2";
import type { SkillRow, SkillUsageRow, SkillVersionRow } from "./rows";

export type SkillRecordMethods = Pick<
  DatabaseAdapter,
  | "assignSkillToProfile"
  | "createSkillVersion"
  | "deleteSkill"
  | "getSkill"
  | "getSkillByName"
  | "getSkillBySourcePath"
  | "getSkillUsage"
  | "getSkillVersion"
  | "incrementSkillUsage"
  | "listSkillUsageForProfile"
  | "listSkillVersions"
  | "listSkills"
  | "listSkillsForProfile"
  | "unassignSkillFromProfile"
  | "upsertSkill"
>;

const SKILL_VERSION_COLUMNS = `
  id, skill_id, version, kind, content, note, actor_user_id, source,
  created_at
`;

// SQLite ordered names with the BINARY collation; "C" keeps that order on
// Postgres servers whose default collation is locale-aware.
const ORDER_BY_NAME = 'ORDER BY name COLLATE "C" ASC';

export function createSkillRecordMethods(sql: SqlClient): SkillRecordMethods {
  return {
    async assignSkillToProfile(profileId, skillId) {
      await sql.run(
        `INSERT INTO profile_skills (profile_id, skill_id)
         VALUES ($1, $2)
         ON CONFLICT DO NOTHING`,
        [profileId, skillId]
      );
    },

    async createSkillVersion(record) {
      // Under READ COMMITTED two concurrent inserts can read the same
      // MAX(version). Locking the skill row first makes writers for one
      // skill take turns; the unique (skill_id, version) index backs it up.
      const row = await sql.transaction(async (tx) => {
        await tx.one("SELECT id FROM skills WHERE id = $1 FOR UPDATE", [
          record.skillId,
        ]);

        return await tx.one<{ version: number }>(
          `INSERT INTO skill_versions (
           id, skill_id, version, kind, content, note, actor_user_id, source,
           created_at
         )
         SELECT $1::text, $2::text, COALESCE(MAX(version), 0) + 1, $3::text,
           $4::text, $5::text, $6::text, $7::text, $8::text
         FROM skill_versions WHERE skill_id = $2::text
         RETURNING version`,
          [
            record.id,
            record.skillId,
            record.kind,
            record.content,
            record.note,
            record.actorUserId,
            record.source,
            record.createdAt,
          ]
        );
      });

      if (!row) {
        throw new Error("Created skill version is missing.");
      }

      return { ...record, version: Number(row.version) };
    },

    async deleteSkill(id) {
      return await sql.transaction(async (tx) => {
        await tx.run("DELETE FROM skill_versions WHERE skill_id = $1", [id]);
        const changes = await tx.run("DELETE FROM skills WHERE id = $1", [id]);

        return changes > 0;
      });
    },

    async getSkill(id) {
      const row = await sql.one<SkillRow>(
        "SELECT * FROM skills WHERE id = $1",
        [id]
      );

      return row ? toSkillRecord(row) : null;
    },

    async getSkillByName(name, orgId) {
      // The org's own skill wins over a global skill of the same name.
      const row = await sql.one<SkillRow>(
        `SELECT * FROM skills
         WHERE name = $1 AND (org_id IS NULL OR org_id = $2::text)
         ORDER BY org_id IS NULL
         LIMIT 1`,
        [name, orgId ?? null]
      );

      return row ? toSkillRecord(row) : null;
    },

    async getSkillBySourcePath(sourcePath) {
      const row = await sql.one<SkillRow>(
        "SELECT * FROM skills WHERE source_path = $1",
        [sourcePath]
      );

      return row ? toSkillRecord(row) : null;
    },

    async getSkillUsage(profileId, skillId) {
      const row = await sql.one<SkillUsageRow>(
        "SELECT * FROM profile_skill_usage WHERE profile_id = $1 AND skill_id = $2",
        [profileId, skillId]
      );

      return row ? toSkillUsageRecord(row) : null;
    },

    async getSkillVersion(skillId, versionId) {
      const row = await sql.one<SkillVersionRow>(
        `SELECT ${SKILL_VERSION_COLUMNS}
         FROM skill_versions
         WHERE skill_id = $1 AND id = $2`,
        [skillId, versionId]
      );

      return row ? toSkillVersionRecord(row) : null;
    },

    async incrementSkillUsage(input) {
      const now = new Date().toISOString();
      await sql.run(
        `INSERT INTO profile_skill_usage (
           org_id, profile_id, skill_id, view_count, use_count, patch_count,
           last_viewed_at, last_used_at, last_patched_at, created_at, updated_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         ON CONFLICT (profile_id, skill_id) DO UPDATE SET
           view_count = profile_skill_usage.view_count + EXCLUDED.view_count,
           use_count = profile_skill_usage.use_count + EXCLUDED.use_count,
           patch_count = profile_skill_usage.patch_count + EXCLUDED.patch_count,
           last_viewed_at = COALESCE(EXCLUDED.last_viewed_at, profile_skill_usage.last_viewed_at),
           last_used_at = COALESCE(EXCLUDED.last_used_at, profile_skill_usage.last_used_at),
           last_patched_at = COALESCE(EXCLUDED.last_patched_at, profile_skill_usage.last_patched_at),
           updated_at = EXCLUDED.updated_at`,
        [
          input.orgId,
          input.profileId,
          input.skillId,
          input.viewDelta ?? 0,
          input.useDelta ?? 0,
          input.patchDelta ?? 0,
          input.viewedAt ?? null,
          input.usedAt ?? null,
          input.patchedAt ?? null,
          now,
          now,
        ]
      );
    },

    async listSkills() {
      const rows = await sql.many<SkillRow>(
        `SELECT * FROM skills ${ORDER_BY_NAME}`
      );

      return rows.map((row) => toSkillRecord(row));
    },

    async listSkillsForProfile(profileId) {
      const rows = await sql.many<SkillRow>(
        `SELECT skills.*
         FROM skills
         INNER JOIN profile_skills ON profile_skills.skill_id = skills.id
         WHERE profile_skills.profile_id = $1
         ORDER BY skills.name COLLATE "C" ASC`,
        [profileId]
      );

      return rows.map((row) => toSkillRecord(row));
    },

    async listSkillUsageForProfile(profileId) {
      // SQLite read these through the primary-key index, i.e. by skill_id.
      const rows = await sql.many<SkillUsageRow>(
        `SELECT * FROM profile_skill_usage
         WHERE profile_id = $1
         ORDER BY skill_id COLLATE "C" ASC`,
        [profileId]
      );

      return rows.map((row) => toSkillUsageRecord(row));
    },

    async listSkillVersions(skillId, options = {}) {
      const rows = await sql.many<SkillVersionRow>(
        `SELECT ${SKILL_VERSION_COLUMNS}
         FROM skill_versions
         WHERE skill_id = $1
         ORDER BY version DESC
         LIMIT $2`,
        [skillId, options.limit ?? 50]
      );

      return rows.map(toSkillVersionRecord);
    },

    async unassignSkillFromProfile(profileId, skillId) {
      const changes = await sql.run(
        "DELETE FROM profile_skills WHERE profile_id = $1 AND skill_id = $2",
        [profileId, skillId]
      );

      return changes > 0;
    },

    async upsertSkill(record) {
      await sql.run(
        `INSERT INTO skills (
           id, name, description, source_path, has_tool,
           disable_model_invocation, enabled, created_by, org_id, plugin_id,
           plugin_key, created_at, updated_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name,
           description = EXCLUDED.description,
           source_path = EXCLUDED.source_path,
           has_tool = EXCLUDED.has_tool,
           disable_model_invocation = EXCLUDED.disable_model_invocation,
           enabled = EXCLUDED.enabled,
           created_by = EXCLUDED.created_by,
           org_id = EXCLUDED.org_id,
           plugin_id = EXCLUDED.plugin_id,
           plugin_key = EXCLUDED.plugin_key,
           updated_at = EXCLUDED.updated_at`,
        [
          record.id,
          record.name,
          record.description,
          record.sourcePath,
          record.hasTool ? 1 : 0,
          record.disableModelInvocation ? 1 : 0,
          record.enabled ? 1 : 0,
          record.createdBy,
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
