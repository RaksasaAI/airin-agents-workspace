import type { SqlClient } from "@airin/core/sql";
import type { DatabaseAdapter } from "../../types";
import { toOrgInviteRecord, toOrgMemoryProposalRecord } from "./mappers-2";
import {
  getOrgMemberRow,
  type OrgMemberRow,
  toOrgMemberRecord,
  upsertOrgMemberRow,
} from "./orgs-sql";
import type { OrgInviteRow, OrgMemoryProposalRow } from "./rows";

export type OrgMemberMethods = Pick<
  DatabaseAdapter,
  | "countOrgMemoryProposals"
  | "createOrgInvite"
  | "createOrgMemoryProposal"
  | "deleteOrgMember"
  | "getOrgInviteByTokenHash"
  | "getOrgMember"
  | "getOrgMemoryProposal"
  | "getPendingOrgInvite"
  | "getPendingOrgMemoryProposalByBullet"
  | "listOrgMembers"
  | "listOrgMemoryProposals"
  | "listPendingOrgInvites"
  | "markOrgInviteAccepted"
  | "releaseOrgInviteAcceptance"
  | "revokeOrgInvite"
  | "updateOrgMemberRole"
  | "updateOrgMemoryProposalStatus"
  | "upsertOrgMember"
>;

const SELECT_INVITES = `SELECT
  id, org_id, email, role, token_hash, invited_by_user_id,
  expires_at, accepted_at, revoked_at, created_at
FROM org_invites`;

const SELECT_PROPOSALS = `SELECT
  id, org_id, profile_id, session_id, proposed_by_user_id,
  bullet, source_document_ids, status, pinned, reviewer_user_id, reviewed_at, created_at
FROM org_memory_proposals`;

// The last-admin guard lives in the statement so a removal cannot leave the
// org with no admin. disabled_at lives on users and never touches
// org_members, so a disabled admin row must not count as usable coverage.
const OTHER_ACTIVE_ADMINS = `(SELECT COUNT(*) FROM org_members m
  JOIN users u ON u.id = m.user_id
  WHERE m.org_id = $1 AND m.role = 'admin'
    AND u.disabled_at IS NULL) > 1`;

/**
 * Serializes admin-coverage writes: under READ COMMITTED two concurrent
 * removals (or a removal and a user disable/erase) could otherwise both count
 * the other admin and both succeed.
 */
// Same key as lockAdminCoverage in auth-shared.ts; dedupe after merge.
async function lockAdminCoverage(tx: SqlClient): Promise<void> {
  await tx.one("SELECT pg_advisory_xact_lock(hashtext($1::text))", [
    "airin:auth:admin-coverage",
  ]);
}

export function createOrgMemberMethods(sql: SqlClient): OrgMemberMethods {
  return {
    async countOrgMemoryProposals(orgId, status) {
      const row = await sql.one<{ count: number }>(
        "SELECT COUNT(*) AS count FROM org_memory_proposals WHERE org_id = $1 AND status = $2",
        [orgId, status]
      );

      return row?.count ?? 0;
    },

    async createOrgInvite(record) {
      await sql.run(
        `INSERT INTO org_invites (
          id, org_id, email, role, token_hash, invited_by_user_id,
          expires_at, accepted_at, revoked_at, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          record.id,
          record.orgId,
          record.email,
          record.role,
          record.tokenHash,
          record.invitedByUserId,
          record.expiresAt,
          record.acceptedAt,
          record.revokedAt,
          record.createdAt,
        ]
      );
    },

    async createOrgMemoryProposal(record) {
      await sql.run(
        `INSERT INTO org_memory_proposals (
          id, org_id, profile_id, session_id, proposed_by_user_id,
          bullet, source_document_ids, status, pinned, reviewer_user_id, reviewed_at, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          record.id,
          record.orgId,
          record.profileId,
          record.sessionId,
          record.proposedByUserId,
          record.bullet,
          record.sourceDocumentIds.length > 0
            ? JSON.stringify(record.sourceDocumentIds)
            : null,
          record.status,
          record.pinned ? 1 : 0,
          record.reviewerUserId,
          record.reviewedAt,
          record.createdAt,
        ]
      );
    },

    deleteOrgMember(orgId, userId) {
      return sql.transaction(async (tx) => {
        await lockAdminCoverage(tx);

        return (
          (await tx.run(
            `DELETE FROM org_members
            WHERE org_id = $1 AND user_id = $2
              AND (role != 'admin' OR ${OTHER_ACTIVE_ADMINS})`,
            [orgId, userId]
          )) > 0
        );
      });
    },

    async getOrgInviteByTokenHash(tokenHash) {
      const row = await sql.one<OrgInviteRow>(
        `${SELECT_INVITES} WHERE token_hash = $1 LIMIT 1`,
        [tokenHash]
      );

      return row ? toOrgInviteRecord(row) : null;
    },

    async getOrgMember(orgId, userId) {
      const row = await getOrgMemberRow(sql, orgId, userId);

      return row ? toOrgMemberRecord(row) : null;
    },

    async getOrgMemoryProposal(orgId, id) {
      const row = await sql.one<OrgMemoryProposalRow>(
        `${SELECT_PROPOSALS} WHERE org_id = $1 AND id = $2 LIMIT 1`,
        [orgId, id]
      );

      return row ? toOrgMemoryProposalRecord(row) : null;
    },

    async getPendingOrgInvite(orgId, email) {
      const row = await sql.one<OrgInviteRow>(
        `${SELECT_INVITES} WHERE org_id = $1 AND email = $2 AND accepted_at IS NULL AND revoked_at IS NULL LIMIT 1`,
        [orgId, email.trim().toLowerCase()]
      );

      return row ? toOrgInviteRecord(row) : null;
    },

    async getPendingOrgMemoryProposalByBullet(orgId, bullet) {
      const row = await sql.one<OrgMemoryProposalRow>(
        `${SELECT_PROPOSALS} WHERE org_id = $1 AND bullet = $2 AND status = 'pending' LIMIT 1`,
        [orgId, bullet]
      );

      return row ? toOrgMemoryProposalRecord(row) : null;
    },

    async listOrgMembers(orgId) {
      const rows = await sql.many<OrgMemberRow>(
        `SELECT org_id, user_id, role, user_context, created_at
        FROM org_members WHERE org_id = $1 ORDER BY created_at ASC`,
        [orgId]
      );

      return rows.map(toOrgMemberRecord);
    },

    async listOrgMemoryProposals(orgId, status) {
      const rows = status
        ? await sql.many<OrgMemoryProposalRow>(
            `${SELECT_PROPOSALS} WHERE org_id = $1 AND status = $2 ORDER BY created_at DESC`,
            [orgId, status]
          )
        : await sql.many<OrgMemoryProposalRow>(
            `${SELECT_PROPOSALS} WHERE org_id = $1 ORDER BY created_at DESC`,
            [orgId]
          );

      return rows.map(toOrgMemoryProposalRecord);
    },

    async listPendingOrgInvites(orgId, now) {
      const rows = await sql.many<OrgInviteRow>(
        `${SELECT_INVITES} WHERE org_id = $1 AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at > $2 ORDER BY created_at DESC`,
        [orgId, now]
      );

      return rows.map(toOrgInviteRecord);
    },

    // Only an open invite is accepted: the first caller to change the row wins.
    async markOrgInviteAccepted(id, acceptedAt) {
      return (
        (await sql.run(
          "UPDATE org_invites SET accepted_at = $1 WHERE id = $2 AND accepted_at IS NULL AND revoked_at IS NULL",
          [acceptedAt, id]
        )) > 0
      );
    },

    async releaseOrgInviteAcceptance(id, acceptedAt) {
      await sql.run(
        "UPDATE org_invites SET accepted_at = NULL WHERE id = $1 AND accepted_at = $2",
        [id, acceptedAt]
      );
    },

    async revokeOrgInvite(orgId, id, revokedAt) {
      return (
        (await sql.run(
          "UPDATE org_invites SET revoked_at = $1 WHERE id = $2 AND org_id = $3 AND accepted_at IS NULL AND revoked_at IS NULL",
          [revokedAt, id, orgId]
        )) > 0
      );
    },

    updateOrgMemberRole(orgId, userId, role) {
      return sql.transaction(async (tx) => {
        await lockAdminCoverage(tx);

        return (
          (await tx.run(
            `UPDATE org_members SET role = $3
            WHERE org_id = $1 AND user_id = $2
              AND ($3 = 'admin' OR role != 'admin' OR ${OTHER_ACTIVE_ADMINS})`,
            [orgId, userId, role]
          )) > 0
        );
      });
    },

    async updateOrgMemoryProposalStatus(orgId, id, update) {
      return (
        (await sql.run(
          `UPDATE org_memory_proposals
          SET status = $1, reviewer_user_id = $2, reviewed_at = $3, pinned = $4
          WHERE org_id = $5 AND id = $6`,
          [
            update.status,
            update.reviewerUserId,
            update.reviewedAt,
            update.pinned ? 1 : 0,
            orgId,
            id,
          ]
        )) > 0
      );
    },

    async upsertOrgMember(record) {
      await upsertOrgMemberRow(sql, record);
    },
  };
}
