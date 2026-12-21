import type { SqlClient } from "@airin/core/sql";
import type { StoredMfaFailureState, StoredUserRecord } from "../../types";

/**
 * SQLite ran every auth transaction as BEGIN IMMEDIATE, which took the single
 * database write lock before the first read. Postgres locks rows, so the
 * read-then-write transactions here take a transaction-scoped advisory lock on
 * the key they read (one user, one email) to keep the same serial order.
 */
export async function lockAuthKey(tx: SqlClient, key: string): Promise<void> {
  await tx.one("SELECT pg_advisory_xact_lock(hashtext($1::text))", [
    `airin:auth:${key}`,
  ]);
}

/**
 * The last-usable-admin rule reads org_members and users across every org the
 * user administers, so concurrent disables, erasures, removals and demotions
 * on different rows could each pass it (write skew). Every writer that can
 * drop admin coverage takes this lock before its guarded statement.
 */
export function lockAdminCoverage(tx: SqlClient): Promise<void> {
  return lockAuthKey(tx, "admin-coverage");
}

// Disable only when the user is not the last usable admin of any live org
// and not the last usable platform admin. $1 = disabled_at, $2 = id.
export const DISABLE_USER_UNLESS_LAST_ADMIN_SQL = `
  UPDATE users
  SET disabled_at = $1, updated_at = $1
  WHERE id = $2
    AND NOT EXISTS (
      SELECT 1 FROM org_members om
      INNER JOIN organizations o ON o.id = om.org_id
      WHERE om.user_id = users.id AND om.role = 'admin'
        AND o.archived_at IS NULL
        AND NOT EXISTS (SELECT 1 FROM org_team_creation_requests WHERE team_org_id = o.id AND completed_at IS NULL)
        AND NOT EXISTS (
          SELECT 1 FROM org_members other
          JOIN users u ON u.id = other.user_id
          WHERE other.org_id = om.org_id AND other.role = 'admin'
            AND other.user_id <> users.id AND u.disabled_at IS NULL))
    AND (is_platform_admin = 0
      OR EXISTS (
        SELECT 1 FROM users u
        WHERE u.is_platform_admin = 1 AND u.id <> users.id
          AND u.disabled_at IS NULL))
`;

// $1 = revoked_at, $2 = user_id.
export const REVOKE_BROWSER_SESSIONS_FOR_USER_SQL = `
  UPDATE browser_sessions
  SET revoked_at = $1
  WHERE user_id = $2 AND revoked_at IS NULL
`;

export const DELETE_USER_AUTOMATION_WEBHOOK_SECRETS_SQL =
  "DELETE FROM automation_webhook_secrets WHERE created_by_user_id = $1";

export async function insertUser(
  sql: SqlClient,
  record: StoredUserRecord
): Promise<void> {
  await sql.run(
    `INSERT INTO users (
      id, email, password_hash, name, phone, is_platform_admin,
      mfa_enabled, mfa_totp_secret_enc, created_at, updated_at
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [
      record.id,
      record.email,
      record.passwordHash,
      record.name ?? null,
      record.phone ?? null,
      record.isPlatformAdmin ? 1 : 0,
      record.mfaEnabled ? 1 : 0,
      record.mfaTotpSecretEnc ?? null,
      record.createdAt,
      record.updatedAt,
    ]
  );
}

export async function readMfaFailureState(
  sql: SqlClient,
  userId: string
): Promise<StoredMfaFailureState | null> {
  const row = await sql.one<{
    failure_count: number;
    last_failure_at: string;
    locked_until: string | null;
    user_id: string;
  }>(
    `SELECT user_id, failure_count, last_failure_at, locked_until
    FROM user_mfa_failures
    WHERE user_id = $1`,
    [userId]
  );

  return row
    ? {
        failureCount: row.failure_count,
        lastFailureAt: row.last_failure_at,
        lockedUntil: row.locked_until,
        userId: row.user_id,
      }
    : null;
}

export async function saveMfaFailureState(
  sql: SqlClient,
  record: StoredMfaFailureState
): Promise<void> {
  await sql.run(
    `INSERT INTO user_mfa_failures (user_id, failure_count, last_failure_at, locked_until)
    VALUES ($1, $2, $3, $4)
    ON CONFLICT (user_id) DO UPDATE SET
      failure_count = EXCLUDED.failure_count,
      last_failure_at = EXCLUDED.last_failure_at,
      locked_until = EXCLUDED.locked_until`,
    [
      record.userId,
      record.failureCount,
      record.lastFailureAt,
      record.lockedUntil,
    ]
  );
}
