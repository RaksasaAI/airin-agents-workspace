import { LOCAL_CLIENT_USER_ID } from "@airin/core/local-auth";
import type { SqlClient } from "@airin/core/sql";
import type {
  DatabaseAdapter,
  StoredUserOrganizationRecord,
} from "../../types";
import {
  insertUser,
  readMfaFailureState,
  saveMfaFailureState,
} from "./auth-shared";
import {
  toOrganizationRecord,
  toPasskeyRecord,
  toUserRecord,
} from "./mappers-2";
import type { OrganizationRow, PasskeyRow, UserRow } from "./rows";

export type AuthUserMethods = Pick<
  DatabaseAdapter,
  | "activateUserMfa"
  | "consumeMfaBackupCode"
  | "consumeMfaTotpStep"
  | "consumePasskeyChallenge"
  | "countHumanUsers"
  | "countUnusedMfaBackupCodes"
  | "countUsers"
  | "createMfaBackupCode"
  | "createPasskey"
  | "createPasskeyChallenge"
  | "createUser"
  | "deleteMfaBackupCodes"
  | "deleteMfaFailureState"
  | "deletePasskeys"
  | "enableUser"
  | "getMfaFailureState"
  | "getPasskey"
  | "getPasskeyByCredentialId"
  | "getUserByEmail"
  | "getUserById"
  | "getUserContext"
  | "listPasskeys"
  | "listPlatformAdminUsers"
  | "listUserOrganizations"
  | "saveMfaFailureState"
  | "setPendingMfaSecret"
  | "setUserContext"
  | "updatePasskeyCounter"
  | "updateUserMfa"
  | "updateUserPassword"
  | "updateUserProfile"
>;

const PASSKEY_COLUMNS =
  "id, user_id, credential_id, public_key, counter, transports, name, created_at";

export function createAuthUserMethods(sql: SqlClient): AuthUserMethods {
  return {
    async activateUserMfa(id, totpSecretEnc, lastStep, updatedAt) {
      const changes = await sql.run(
        `UPDATE users
        SET mfa_enabled = 1,
            mfa_totp_secret_enc = $1,
            mfa_totp_pending_secret_enc = NULL,
            mfa_totp_last_step = $2,
            updated_at = $3
        WHERE id = $4 AND mfa_totp_pending_secret_enc IS NOT NULL`,
        [totpSecretEnc, lastStep, updatedAt, id]
      );

      return changes > 0;
    },

    async consumeMfaBackupCode(userId, codeHash, usedAt) {
      const changes = await sql.run(
        `UPDATE user_mfa_backup_codes
        SET used_at = $1
        WHERE user_id = $2 AND code_hash = $3 AND used_at IS NULL`,
        [usedAt, userId, codeHash]
      );

      return changes > 0;
    },

    async consumeMfaTotpStep(userId, step) {
      const changes = await sql.run(
        `UPDATE users
        SET mfa_totp_last_step = $1
        WHERE id = $2
          AND mfa_enabled = 1
          AND (mfa_totp_last_step IS NULL OR mfa_totp_last_step < $1)`,
        [step, userId]
      );

      return changes > 0;
    },

    async consumePasskeyChallenge(challenge, userId, type, consumedAt) {
      const changes = await sql.run(
        `DELETE FROM user_passkey_challenges
        WHERE challenge = $1 AND type = $2 AND expires_at > $3
          AND (user_id = $4 OR user_id IS NULL)`,
        [challenge, type, consumedAt, userId]
      );

      return changes > 0;
    },

    async countHumanUsers() {
      const row = await sql.one<{ count: number }>(
        "SELECT COUNT(*) AS count FROM users WHERE id <> $1",
        [LOCAL_CLIENT_USER_ID]
      );

      return row?.count ?? 0;
    },

    async countUnusedMfaBackupCodes(userId) {
      const row = await sql.one<{ count: number }>(
        `SELECT COUNT(*) AS count
        FROM user_mfa_backup_codes
        WHERE user_id = $1 AND used_at IS NULL`,
        [userId]
      );

      return Number(row?.count ?? 0);
    },

    async countUsers() {
      const row = await sql.one<{ count: number }>(
        "SELECT COUNT(*) AS count FROM users"
      );

      return row?.count ?? 0;
    },

    async createMfaBackupCode(record) {
      await sql.run(
        `INSERT INTO user_mfa_backup_codes (id, user_id, code_hash, used_at, created_at)
        VALUES ($1, $2, $3, $4, $5)`,
        [
          record.id,
          record.userId,
          record.codeHash,
          record.usedAt,
          record.createdAt,
        ]
      );
    },

    async createPasskey(record) {
      await sql.run(
        `INSERT INTO user_passkeys (${PASSKEY_COLUMNS})
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          record.id,
          record.userId,
          record.credentialId,
          record.publicKey,
          record.counter,
          JSON.stringify(record.transports),
          record.name,
          record.createdAt,
        ]
      );
    },

    async createPasskeyChallenge(record) {
      await sql.run(
        "DELETE FROM user_passkey_challenges WHERE expires_at <= $1",
        [record.createdAt]
      );
      await sql.run(
        `INSERT INTO user_passkey_challenges (
          challenge, user_id, type, expires_at, created_at
        )
        VALUES ($1, $2, $3, $4, $5)`,
        [
          record.challenge,
          record.userId,
          record.type,
          record.expiresAt,
          record.createdAt,
        ]
      );
    },

    async createUser(record) {
      await insertUser(sql, record);
    },

    async deleteMfaBackupCodes(userId) {
      await sql.run("DELETE FROM user_mfa_backup_codes WHERE user_id = $1", [
        userId,
      ]);
    },

    async deleteMfaFailureState(userId) {
      await sql.run("DELETE FROM user_mfa_failures WHERE user_id = $1", [
        userId,
      ]);
    },

    async deletePasskeys(userId) {
      await sql.run("DELETE FROM user_passkeys WHERE user_id = $1", [userId]);
    },

    async enableUser(id) {
      await sql.run(
        "UPDATE users SET disabled_at = NULL, updated_at = $1 WHERE id = $2",
        [new Date().toISOString(), id]
      );
    },

    getMfaFailureState(userId) {
      return readMfaFailureState(sql, userId);
    },

    async getPasskey(userId, credentialId) {
      const row = await sql.one<PasskeyRow>(
        `SELECT ${PASSKEY_COLUMNS}
        FROM user_passkeys
        WHERE user_id = $1 AND credential_id = $2`,
        [userId, credentialId]
      );

      return row ? toPasskeyRecord(row) : null;
    },

    async getPasskeyByCredentialId(credentialId) {
      const row = await sql.one<PasskeyRow>(
        `SELECT ${PASSKEY_COLUMNS}
        FROM user_passkeys
        WHERE credential_id = $1`,
        [credentialId]
      );

      return row ? toPasskeyRecord(row) : null;
    },

    async getUserByEmail(email) {
      const row = await sql.one<UserRow>(
        "SELECT * FROM users WHERE email = $1",
        [email]
      );

      return row ? toUserRecord(row) : null;
    },

    async getUserById(id) {
      const row = await sql.one<UserRow>("SELECT * FROM users WHERE id = $1", [
        id,
      ]);

      return row ? toUserRecord(row) : null;
    },

    // Per-org context lives on org_members only. users.user_context is a legacy
    // column left in place for existing installs; migrateLegacyUserContextToOrgMembers
    // copies any remaining values once, and this read path must not use it (#550).
    async getUserContext(orgId, userId) {
      const row = await sql.one<{ user_context?: string | null }>(
        `SELECT om.user_context AS user_context
        FROM org_members om
        WHERE om.org_id = $1 AND om.user_id = $2`,
        [orgId, userId]
      );

      return row?.user_context ?? null;
    },

    async listPasskeys(userId) {
      const rows = await sql.many<PasskeyRow>(
        `SELECT ${PASSKEY_COLUMNS}
        FROM user_passkeys
        WHERE user_id = $1
        ORDER BY created_at ASC`,
        [userId]
      );

      return rows.map((row) => toPasskeyRecord(row));
    },

    async listPlatformAdminUsers() {
      const rows = await sql.many<UserRow>(
        "SELECT * FROM users WHERE is_platform_admin = 1"
      );

      return rows.map(toUserRecord);
    },

    async listUserOrganizations(userId) {
      // COLLATE "C" keeps SQLite's byte-wise name order.
      const rows = await sql.many<
        OrganizationRow & { joined_at: string; role: string }
      >(
        `SELECT
          o.id,
          o.parent_org_id,
          o.name,
          o.slug,
          o.allowed_invite_domains,
          o.monthly_llm_token_limit,
          o.monthly_llm_turn_limit,
          o.monthly_llm_warning_percent,
          o.skills_write_approval,
          o.skills_post_turn_review,
          o.skills_curator_enabled,
          o.skills_curator_stale_after_days,
          o.skills_curator_archive_after_days,
          o.skills_curator_consolidate_enabled,
          o.skills_curator_last_run_at,
          o.archived_at,
          o.created_at,
          o.updated_at,
          om.role,
          om.created_at AS joined_at
        FROM org_members om
        INNER JOIN organizations o ON o.id = om.org_id
        WHERE om.user_id = $1
          AND NOT EXISTS (SELECT 1 FROM org_team_creation_requests WHERE team_org_id = o.id AND completed_at IS NULL)
          AND o.archived_at IS NULL
        ORDER BY o.name COLLATE "C" ASC`,
        [userId]
      );

      return rows.map((row) => ({
        joinedAt: row.joined_at,
        organization: toOrganizationRecord(row),
        // SAFETY: The adapter writes this row value through its typed contract.
        role: row.role as StoredUserOrganizationRecord["role"],
      }));
    },

    async saveMfaFailureState(record) {
      await saveMfaFailureState(sql, record);
    },

    async setPendingMfaSecret(id, pendingTotpSecretEnc, updatedAt) {
      await sql.run(
        `UPDATE users
        SET mfa_totp_pending_secret_enc = $1, updated_at = $2
        WHERE id = $3`,
        [pendingTotpSecretEnc, updatedAt, id]
      );
    },

    async setUserContext(orgId, userId, content, _updatedAt) {
      await sql.run(
        `UPDATE org_members
        SET user_context = $1
        WHERE org_id = $2 AND user_id = $3`,
        [content, orgId, userId]
      );
    },

    async updatePasskeyCounter(userId, credentialId, counter) {
      await sql.run(
        "UPDATE user_passkeys SET counter = $1 WHERE user_id = $2 AND credential_id = $3",
        [counter, userId, credentialId]
      );
    },

    async updateUserMfa(id, mfa, updatedAt) {
      await sql.run(
        `UPDATE users
        SET mfa_enabled = $1,
            mfa_totp_secret_enc = $2,
            mfa_totp_pending_secret_enc = $3,
            mfa_totp_last_step = $4,
            updated_at = $5
        WHERE id = $6`,
        [
          mfa.enabled ? 1 : 0,
          mfa.totpSecretEnc,
          mfa.pendingTotpSecretEnc,
          mfa.mfaTotpLastStep,
          updatedAt,
          id,
        ]
      );
    },

    async updateUserPassword(id, passwordHash, updatedAt) {
      await sql.run(
        "UPDATE users SET password_hash = $1, updated_at = $2 WHERE id = $3",
        [passwordHash, updatedAt, id]
      );
    },

    async updateUserProfile(id, profile, updatedAt) {
      await sql.run(
        `UPDATE users
        SET name = $1, phone = $2, email = COALESCE($3::text, email), updated_at = $4
        WHERE id = $5`,
        [profile.name, profile.phone, profile.email ?? null, updatedAt, id]
      );
    },
  };
}
