import type { SqlClient } from "@airin/core/sql";
import type { DatabaseAdapter } from "../../types";
import { bootstrapInitialSetup } from "./auth-bootstrap";
import {
  DELETE_USER_AUTOMATION_WEBHOOK_SECRETS_SQL,
  DISABLE_USER_UNLESS_LAST_ADMIN_SQL,
  lockAdminCoverage,
  lockAuthKey,
  REVOKE_BROWSER_SESSIONS_FOR_USER_SQL,
  readMfaFailureState,
  saveMfaFailureState,
} from "./auth-shared";

export type AuthTransactionMethods = Pick<
  DatabaseAdapter,
  | "bootstrapInitialSetup"
  | "consumeEmailChangeToken"
  | "consumePasswordResetToken"
  | "createEmailChangeToken"
  | "disableUserUnlessLastAdmin"
  | "eraseUser"
  | "recordMfaFailure"
>;

// $1 = user_id, $2 = consumed_at.
const CONSUME_EMAIL_CHANGE_TOKENS_FOR_USER_SQL = `
  UPDATE email_change_tokens
  SET consumed_at = $2
  WHERE user_id = $1 AND consumed_at IS NULL
`;

const ERASE_USER_STATEMENTS = [
  "UPDATE sessions SET user_id = NULL WHERE user_id = $1",
  `UPDATE org_memory_proposals
  SET proposed_by_user_id = CASE WHEN proposed_by_user_id = $1 THEN NULL ELSE proposed_by_user_id END,
      reviewer_user_id = CASE WHEN reviewer_user_id = $1 THEN NULL ELSE reviewer_user_id END
  WHERE proposed_by_user_id = $1 OR reviewer_user_id = $1`,
  `UPDATE skill_proposals
  SET proposed_by_user_id = CASE WHEN proposed_by_user_id = $1 THEN NULL ELSE proposed_by_user_id END,
      reviewer_user_id = CASE WHEN reviewer_user_id = $1 THEN NULL ELSE reviewer_user_id END
  WHERE proposed_by_user_id = $1 OR reviewer_user_id = $1`,
  "UPDATE skill_suggestions SET proposed_by_user_id = NULL WHERE proposed_by_user_id = $1",
  "UPDATE profile_change_events SET actor_user_id = NULL WHERE actor_user_id = $1",
  "UPDATE skill_versions SET actor_user_id = NULL WHERE actor_user_id = $1",
  "DELETE FROM automation_run_read_state WHERE user_id = $1",
  "DELETE FROM org_members WHERE user_id = $1",
  "DELETE FROM channel_org_mappings WHERE user_id = $1",
  "DELETE FROM browser_sessions WHERE user_id = $1",
  "DELETE FROM password_reset_tokens WHERE user_id = $1",
  "DELETE FROM composio_user_connections WHERE user_id = $1",
  DELETE_USER_AUTOMATION_WEBHOOK_SECRETS_SQL,
];

export function createAuthTransactionMethods(
  sql: SqlClient
): AuthTransactionMethods {
  return {
    bootstrapInitialSetup(input) {
      return bootstrapInitialSetup(sql, input);
    },

    consumeEmailChangeToken(tokenHash, consumedAt) {
      return sql.transaction(async (tx) => {
        const getToken = () =>
          tx.one<{ new_email: string; user_id: string }>(
            `SELECT user_id, new_email
            FROM email_change_tokens
            WHERE token_hash = $1 AND consumed_at IS NULL AND expires_at > $2
            LIMIT 1`,
            [tokenHash, consumedAt]
          );

        const candidate = await getToken();

        if (!candidate) {
          return { status: "invalid" as const };
        }

        // Serialize with other token writes for this user and with any other
        // change claiming the same address, then re-read under the lock.
        await lockAuthKey(tx, `user:${candidate.user_id}`);
        await lockAuthKey(tx, `email:${candidate.new_email}`);
        const token = await getToken();

        if (!token) {
          return { status: "invalid" as const };
        }

        const owner = await tx.one<{ id: string }>(
          "SELECT id FROM users WHERE email = $1",
          [token.new_email]
        );

        if (owner && owner.id !== token.user_id) {
          await tx.run(CONSUME_EMAIL_CHANGE_TOKENS_FOR_USER_SQL, [
            token.user_id,
            consumedAt,
          ]);

          return { status: "taken" as const };
        }

        await tx.run(CONSUME_EMAIL_CHANGE_TOKENS_FOR_USER_SQL, [
          token.user_id,
          consumedAt,
        ]);
        await tx.run(
          "UPDATE users SET email = $1, updated_at = $2 WHERE id = $3",
          [token.new_email, consumedAt, token.user_id]
        );
        await tx.run(REVOKE_BROWSER_SESSIONS_FOR_USER_SQL, [
          consumedAt,
          token.user_id,
        ]);

        return {
          email: token.new_email,
          status: "applied" as const,
          userId: token.user_id,
        };
      });
    },

    consumePasswordResetToken(tokenHash, passwordHash, consumedAt) {
      return sql.transaction(async (tx) => {
        const getToken = () =>
          tx.one<{ user_id: string }>(
            `SELECT user_id
            FROM password_reset_tokens
            WHERE token_hash = $1 AND consumed_at IS NULL AND expires_at > $2
            LIMIT 1`,
            [tokenHash, consumedAt]
          );

        const candidate = await getToken();

        if (!candidate) {
          return null;
        }

        // Two links for one user must not both reset the password.
        await lockAuthKey(tx, `user:${candidate.user_id}`);
        const token = await getToken();

        if (!token) {
          return null;
        }

        await tx.run(
          `UPDATE password_reset_tokens
          SET consumed_at = $1
          WHERE user_id = $2 AND consumed_at IS NULL`,
          [consumedAt, token.user_id]
        );
        await tx.run(
          "UPDATE users SET password_hash = $1, updated_at = $2 WHERE id = $3",
          [passwordHash, consumedAt, token.user_id]
        );
        await tx.run(REVOKE_BROWSER_SESSIONS_FOR_USER_SQL, [
          consumedAt,
          token.user_id,
        ]);
        await tx.run(DELETE_USER_AUTOMATION_WEBHOOK_SECRETS_SQL, [
          token.user_id,
        ]);

        return token.user_id;
      });
    },

    async createEmailChangeToken(record) {
      await sql.transaction(async (tx) => {
        await lockAuthKey(tx, `user:${record.userId}`);
        // One pending change per user: a new request voids the earlier links.
        await tx.run(CONSUME_EMAIL_CHANGE_TOKENS_FOR_USER_SQL, [
          record.userId,
          record.createdAt,
        ]);
        await tx.run(
          `INSERT INTO email_change_tokens (
            id, user_id, new_email, token_hash, expires_at, consumed_at, created_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            record.id,
            record.userId,
            record.newEmail,
            record.tokenHash,
            record.expiresAt,
            record.consumedAt,
            record.createdAt,
          ]
        );
      });
    },

    disableUserUnlessLastAdmin(id, disabledAt) {
      return sql.transaction(async (tx) => {
        await lockAdminCoverage(tx);

        return (
          (await tx.run(DISABLE_USER_UNLESS_LAST_ADMIN_SQL, [disabledAt, id])) >
          0
        );
      });
    },

    eraseUser(input) {
      return sql.transaction(async (tx) => {
        await lockAdminCoverage(tx);

        // Erasing drops admin rows and the platform flag, so it must pass the
        // same last-admin rule as a disable before anything else is written.
        if (
          (await tx.run(DISABLE_USER_UNLESS_LAST_ADMIN_SQL, [
            input.updatedAt,
            input.id,
          ])) === 0
        ) {
          return false;
        }

        for (const statement of ERASE_USER_STATEMENTS) {
          await tx.run(statement, [input.id]);
        }

        const changes = await tx.run(
          `UPDATE users
          SET email = $1, password_hash = $2, name = NULL, phone = NULL,
              is_platform_admin = 0, disabled_at = $3, user_context = NULL, updated_at = $3
          WHERE id = $4`,
          [input.email, input.passwordHash, input.updatedAt, input.id]
        );

        return changes > 0;
      });
    },

    recordMfaFailure(userId, next) {
      // Read, count and write in one transaction: concurrent wrong codes cannot
      // each read the same count and slip past the lock.
      return sql.transaction(async (tx) => {
        await lockAuthKey(tx, `mfa:${userId}`);
        const state = next(await readMfaFailureState(tx, userId));
        await saveMfaFailureState(tx, state);

        return state;
      });
    },
  };
}
