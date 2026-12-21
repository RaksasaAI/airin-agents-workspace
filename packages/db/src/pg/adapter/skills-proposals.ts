import type { SqlClient } from "@airin/core/sql";
import type { DatabaseAdapter } from "../../types";
import { toSkillProposalRecord, toSkillSuggestionRecord } from "./mappers-2";
import type { SkillProposalRow, SkillSuggestionRow } from "./rows";

export type SkillProposalMethods = Pick<
  DatabaseAdapter,
  | "countPendingSkillProposals"
  | "createSkillProposal"
  | "createSkillSuggestion"
  | "getPendingSkillProposalForCreate"
  | "getPendingSkillProposalForPatch"
  | "getPendingSkillProposalForSkill"
  | "getSkillProposal"
  | "getSkillSuggestion"
  | "listSkillProposals"
  | "listSkillSuggestions"
  | "markSkillSuggestionApplied"
  | "reopenSkillProposal"
  | "updateSkillProposalStatus"
>;

const PROPOSAL_SELECT = `
  SELECT
    id, org_id, profile_id, session_id, proposed_by_user_id,
    action, skill_name, content, patch_old_string, patch_new_string, relative_path,
    consolidate_loser_skill_names, supporting_files,
    status, reviewer_user_id, reviewed_at, created_at
  FROM skill_proposals
`;

const SUGGESTION_SELECT = `
  SELECT
    id, org_id, profile_id, session_id, proposed_by_user_id,
    action, skill_name, content, patch_old_string, patch_new_string,
    status, source, warnings, created_at, applied_at
  FROM skill_suggestions
`;

export function createSkillProposalMethods(
  sql: SqlClient
): SkillProposalMethods {
  async function oneProposal(where: string, params: (string | null)[]) {
    const row = await sql.one<SkillProposalRow>(
      `${PROPOSAL_SELECT} WHERE ${where} LIMIT 1`,
      params
    );

    return row ? toSkillProposalRecord(row) : null;
  }

  return {
    async countPendingSkillProposals(orgId, profileId) {
      const row = profileId
        ? await sql.one<{ count: number }>(
            `SELECT COUNT(*) AS count
             FROM skill_proposals
             WHERE org_id = $1 AND profile_id = $2 AND status = 'pending'`,
            [orgId, profileId]
          )
        : await sql.one<{ count: number }>(
            `SELECT COUNT(*) AS count
             FROM skill_proposals
             WHERE org_id = $1 AND status = 'pending'`,
            [orgId]
          );

      return Number(row?.count ?? 0);
    },

    async createSkillProposal(record) {
      await sql.run(
        `INSERT INTO skill_proposals (
           id, org_id, profile_id, session_id, proposed_by_user_id,
           action, skill_name, content, patch_old_string, patch_new_string,
           relative_path, consolidate_loser_skill_names, supporting_files,
           status, reviewer_user_id, reviewed_at, created_at
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13,
           $14, $15, $16, $17)`,
        [
          record.id,
          record.orgId,
          record.profileId,
          record.sessionId,
          record.proposedByUserId,
          record.action,
          record.skillName,
          record.content,
          record.patchOldString,
          record.patchNewString,
          record.relativePath,
          record.consolidateLoserSkillNames
            ? JSON.stringify(record.consolidateLoserSkillNames)
            : null,
          record.supportingFiles
            ? JSON.stringify(record.supportingFiles)
            : null,
          record.status,
          record.reviewerUserId,
          record.reviewedAt,
          record.createdAt,
        ]
      );
    },

    async createSkillSuggestion(record) {
      await sql.run(
        `INSERT INTO skill_suggestions (
           id, org_id, profile_id, session_id, proposed_by_user_id,
           action, skill_name, content, patch_old_string, patch_new_string,
           status, source, warnings, created_at, applied_at
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13,
           $14, $15)`,
        [
          record.id,
          record.orgId,
          record.profileId,
          record.sessionId,
          record.proposedByUserId,
          record.action,
          record.skillName,
          record.content,
          record.patchOldString,
          record.patchNewString,
          record.status,
          record.source,
          record.warnings ? JSON.stringify(record.warnings) : null,
          record.createdAt,
          record.appliedAt,
        ]
      );
    },

    async getPendingSkillProposalForCreate(orgId, profileId, skillName) {
      return await oneProposal(
        `org_id = $1 AND profile_id = $2 AND skill_name = $3
         AND action = 'create' AND status = 'pending'`,
        [orgId, profileId, skillName]
      );
    },

    async getPendingSkillProposalForPatch(
      orgId,
      profileId,
      skillName,
      patchOldString,
      patchNewString
    ) {
      return await oneProposal(
        `org_id = $1 AND profile_id = $2 AND skill_name = $3
         AND action = 'patch' AND patch_old_string = $4
         AND patch_new_string = $5 AND status = 'pending'`,
        [orgId, profileId, skillName, patchOldString, patchNewString]
      );
    },

    async getPendingSkillProposalForSkill(orgId, profileId, skillName) {
      return await oneProposal(
        `org_id = $1 AND profile_id = $2 AND skill_name = $3
         AND status = 'pending'`,
        [orgId, profileId, skillName]
      );
    },

    async getSkillProposal(orgId, id) {
      return await oneProposal("org_id = $1 AND id = $2", [orgId, id]);
    },

    async getSkillSuggestion(orgId, id) {
      const row = await sql.one<SkillSuggestionRow>(
        `${SUGGESTION_SELECT} WHERE org_id = $1 AND id = $2 LIMIT 1`,
        [orgId, id]
      );

      return row ? toSkillSuggestionRecord(row) : null;
    },

    async listSkillProposals(orgId, options = {}) {
      const { status, profileId, sessionId } = options;
      const params: string[] = [orgId];
      let where = "org_id = $1";

      if (status) {
        params.push(status);
        where += ` AND status = $${params.length}`;
      }

      if (profileId) {
        params.push(profileId);
        where += ` AND profile_id = $${params.length}`;
      }

      const rows = await sql.many<SkillProposalRow>(
        `${PROPOSAL_SELECT} WHERE ${where} ORDER BY created_at DESC`,
        params
      );

      const records = rows.map(toSkillProposalRecord);

      if (!sessionId) {
        return records;
      }

      return records.filter((proposal) => proposal.sessionId === sessionId);
    },

    async listSkillSuggestions(orgId, options = {}) {
      const rows = await sql.many<SkillSuggestionRow>(
        `${SUGGESTION_SELECT}
         WHERE org_id = $1
           AND ($2::text IS NULL OR session_id = $2::text)
           AND ($3::text IS NULL OR status = $3::text)
           AND ($4::text IS NULL OR profile_id = $4::text)
         ORDER BY created_at DESC`,
        [
          orgId,
          options.sessionId ?? null,
          options.status ?? null,
          options.profileId ?? null,
        ]
      );

      return rows.map(toSkillSuggestionRecord);
    },

    async markSkillSuggestionApplied(orgId, id, appliedAt) {
      const changes = await sql.run(
        `UPDATE skill_suggestions
         SET status = 'applied', applied_at = $1
         WHERE org_id = $2 AND id = $3`,
        [appliedAt, orgId, id]
      );

      return changes > 0;
    },

    async reopenSkillProposal(orgId, id) {
      await sql.run(
        `UPDATE skill_proposals
         SET status = 'pending', reviewer_user_id = NULL, reviewed_at = NULL
         WHERE org_id = $1 AND id = $2 AND status = 'approved'`,
        [orgId, id]
      );
    },

    async updateSkillProposalStatus(orgId, id, update) {
      // Only a pending proposal is reviewed: the reviewer that changes the row
      // wins, and a second (concurrent) review changes nothing.
      const changes = await sql.run(
        `UPDATE skill_proposals
         SET status = $1, reviewer_user_id = $2, reviewed_at = $3
         WHERE org_id = $4 AND id = $5 AND status = 'pending'`,
        [update.status, update.reviewerUserId, update.reviewedAt, orgId, id]
      );

      return changes > 0;
    },
  };
}
