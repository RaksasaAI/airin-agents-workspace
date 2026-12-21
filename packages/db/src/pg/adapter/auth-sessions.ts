import type { SqlClient } from "@airin/core/sql";
import type { DatabaseAdapter } from "../../types";
import { REVOKE_BROWSER_SESSIONS_FOR_USER_SQL } from "./auth-shared";
import { capSessionUserAgent, toBrowserSessionRecord } from "./mappers-3";
import type { BrowserSessionRow } from "./rows";

export type AuthSessionMethods = Pick<
  DatabaseAdapter,
  | "cancelEmailChangeTokens"
  | "createBrowserSession"
  | "createPasswordResetToken"
  | "getBrowserSessionBySessionTokenHash"
  | "listBrowserSessionsForUser"
  | "revokeBrowserSessionBySessionTokenHash"
  | "revokeBrowserSessionForUser"
  | "revokeBrowserSessionsForUser"
  | "revokeBrowserSessionsForUserExcept"
  | "updateBrowserSessionActiveOrgId"
  | "updateBrowserSessionLastUsedAt"
>;

export function createAuthSessionMethods(sql: SqlClient): AuthSessionMethods {
  return {
    async cancelEmailChangeTokens(userId, consumedAt) {
      await sql.run(
        `UPDATE email_change_tokens
        SET consumed_at = $1
        WHERE user_id = $2 AND consumed_at IS NULL`,
        [consumedAt, userId]
      );
    },

    async createBrowserSession(record) {
      await sql.run(
        `INSERT INTO browser_sessions (
          id,
          user_id,
          session_token_hash,
          csrf_token_hash,
          created_at,
          expires_at,
          revoked_at,
          last_used_at,
          active_org_id,
          user_agent
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          record.id,
          record.userId,
          record.sessionTokenHash,
          record.csrfTokenHash,
          record.createdAt,
          record.expiresAt,
          record.revokedAt,
          record.lastUsedAt,
          record.activeOrgId ?? null,
          capSessionUserAgent(record.userAgent),
        ]
      );
    },

    async createPasswordResetToken(record) {
      await sql.run(
        `INSERT INTO password_reset_tokens (
          id, user_id, token_hash, expires_at, consumed_at, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          record.id,
          record.userId,
          record.tokenHash,
          record.expiresAt,
          record.consumedAt,
          record.createdAt,
        ]
      );
    },

    async getBrowserSessionBySessionTokenHash(sessionTokenHash) {
      const row = await sql.one<BrowserSessionRow>(
        `SELECT * FROM browser_sessions
        WHERE session_token_hash = $1
        LIMIT 1`,
        [sessionTokenHash]
      );

      return row ? toBrowserSessionRecord(row) : null;
    },

    async listBrowserSessionsForUser(userId, now) {
      const rows = await sql.many<BrowserSessionRow>(
        `SELECT * FROM browser_sessions
        WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > $2
        ORDER BY COALESCE(last_used_at, created_at) DESC, id DESC`,
        [userId, now]
      );

      return rows.map(toBrowserSessionRecord);
    },

    async revokeBrowserSessionBySessionTokenHash(sessionTokenHash, revokedAt) {
      const changes = await sql.run(
        `UPDATE browser_sessions
        SET revoked_at = $1
        WHERE session_token_hash = $2 AND revoked_at IS NULL`,
        [revokedAt, sessionTokenHash]
      );

      return changes > 0;
    },

    async revokeBrowserSessionForUser(id, userId, revokedAt) {
      const changes = await sql.run(
        `UPDATE browser_sessions
        SET revoked_at = $1
        WHERE id = $2 AND user_id = $3 AND revoked_at IS NULL`,
        [revokedAt, id, userId]
      );

      return changes > 0;
    },

    revokeBrowserSessionsForUser(userId, revokedAt) {
      return sql.run(REVOKE_BROWSER_SESSIONS_FOR_USER_SQL, [revokedAt, userId]);
    },

    revokeBrowserSessionsForUserExcept(userId, sessionId, revokedAt) {
      return sql.run(
        `UPDATE browser_sessions
        SET revoked_at = $1
        WHERE user_id = $2 AND ($3::text IS NULL OR id <> $3::text) AND revoked_at IS NULL`,
        [revokedAt, userId, sessionId]
      );
    },

    async updateBrowserSessionActiveOrgId(id, activeOrgId) {
      await sql.run(
        "UPDATE browser_sessions SET active_org_id = $1 WHERE id = $2",
        [activeOrgId, id]
      );
    },

    async updateBrowserSessionLastUsedAt(id, lastUsedAt, userAgent) {
      await sql.run(
        `UPDATE browser_sessions
        SET last_used_at = $1, user_agent = COALESCE(user_agent, $2::text)
        WHERE id = $3`,
        [lastUsedAt, capSessionUserAgent(userAgent), id]
      );
    },
  };
}
