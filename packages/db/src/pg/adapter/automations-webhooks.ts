import type { SqlClient } from "@airin/core/sql";
import type {
  DatabaseAdapter,
  StoredAutomationWebhookSecret,
} from "../../types";
import { NOTIFICATION_WEBHOOK_DELIVERY_RETENTION_MS } from "./mappers-1";
import { toNotificationDestinationRecord } from "./mappers-2";
import type { NotificationDestinationRow } from "./rows";

export type AutomationWebhookMethods = Pick<
  DatabaseAdapter,
  | "claimAutomationWebhookDelivery"
  | "claimNotificationWebhookDelivery"
  | "deleteAutomationWebhookSecret"
  | "deleteAutomationWebhookSecretsForUser"
  | "deleteNotificationDestination"
  | "getAutomationWebhookSecret"
  | "getNotificationDestination"
  | "listAutomationWebhookSecrets"
  | "listNotificationDestinationsForOrg"
  | "putAutomationWebhookSecret"
  | "releaseAutomationWebhookDelivery"
  | "upsertNotificationDestination"
>;

const webhookSecretColumns =
  'automation_id AS "automationId", encrypted_value AS "encryptedValue", created_by_user_id AS "createdByUserId", created_at AS "createdAt"';

const notificationDestinationColumns =
  "id, name, channel, config, secret_hash, org_id, created_at, updated_at";

/** ISO cutoff before which claim rows fall out of the replay window. */
function retentionCutoff(createdAt: string): string | null {
  const createdAtMs = Date.parse(createdAt);

  return Number.isFinite(createdAtMs)
    ? new Date(
        createdAtMs - NOTIFICATION_WEBHOOK_DELIVERY_RETENTION_MS
      ).toISOString()
    : null;
}

export function createAutomationWebhookMethods(
  sql: SqlClient
): AutomationWebhookMethods {
  return {
    async claimAutomationWebhookDelivery(automationId, deliveryId, createdAt) {
      const cutoff = retentionCutoff(createdAt);

      if (cutoff) {
        await sql.run(
          "DELETE FROM automation_webhook_deliveries WHERE created_at < $1",
          [cutoff]
        );
      }

      // One statement: concurrent claims of the same key serialize on the
      // primary key, and exactly one of them inserts.
      return (
        (await sql.run(
          `INSERT INTO automation_webhook_deliveries (automation_id, delivery_id, created_at)
           VALUES ($1, $2, $3)
           ON CONFLICT DO NOTHING`,
          [automationId, deliveryId, createdAt]
        )) > 0
      );
    },

    async claimNotificationWebhookDelivery(destinationId, eventId, createdAt) {
      // Bound ledger growth: drop rows outside the replay window before claim.
      const cutoff = retentionCutoff(createdAt);

      if (cutoff) {
        await sql.run(
          "DELETE FROM notification_webhook_deliveries WHERE created_at < $1",
          [cutoff]
        );
      }

      return (
        (await sql.run(
          `INSERT INTO notification_webhook_deliveries (destination_id, event_id, created_at)
           VALUES ($1, $2, $3)
           ON CONFLICT DO NOTHING`,
          [destinationId, eventId, createdAt]
        )) > 0
      );
    },

    async deleteAutomationWebhookSecret(automationId) {
      await sql.run(
        "DELETE FROM automation_webhook_secrets WHERE automation_id = $1",
        [automationId]
      );
    },

    async deleteAutomationWebhookSecretsForUser(userId, orgId) {
      if (orgId) {
        await sql.run(
          `DELETE FROM automation_webhook_secrets
           WHERE created_by_user_id = $1
             AND automation_id IN (SELECT id FROM automations WHERE org_id = $2)`,
          [userId, orgId]
        );
      } else {
        await sql.run(
          "DELETE FROM automation_webhook_secrets WHERE created_by_user_id = $1",
          [userId]
        );
      }
    },

    async deleteNotificationDestination(id) {
      return (
        (await sql.run("DELETE FROM notification_destinations WHERE id = $1", [
          id,
        ])) > 0
      );
    },

    async getAutomationWebhookSecret(automationId) {
      return (
        (await sql.one<StoredAutomationWebhookSecret>(
          `SELECT ${webhookSecretColumns} FROM automation_webhook_secrets WHERE automation_id = $1`,
          [automationId]
        )) ?? null
      );
    },

    async getNotificationDestination(id) {
      const row = await sql.one<NotificationDestinationRow>(
        `SELECT ${notificationDestinationColumns}
         FROM notification_destinations
         WHERE id = $1`,
        [id]
      );

      return row ? toNotificationDestinationRecord(row) : null;
    },

    listAutomationWebhookSecrets() {
      return sql.many<StoredAutomationWebhookSecret>(
        `SELECT ${webhookSecretColumns} FROM automation_webhook_secrets`
      );
    },

    async listNotificationDestinationsForOrg(orgId) {
      const rows = await sql.many<NotificationDestinationRow>(
        `SELECT ${notificationDestinationColumns}
         FROM notification_destinations
         WHERE org_id = $1
         ORDER BY created_at DESC`,
        [orgId]
      );

      return rows.map((row) => toNotificationDestinationRecord(row));
    },

    async putAutomationWebhookSecret(secret) {
      await sql.run(
        `INSERT INTO automation_webhook_secrets (automation_id, encrypted_value, created_by_user_id, created_at)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (automation_id) DO UPDATE SET
           encrypted_value = EXCLUDED.encrypted_value,
           created_by_user_id = EXCLUDED.created_by_user_id,
           created_at = EXCLUDED.created_at`,
        [
          secret.automationId,
          secret.encryptedValue,
          secret.createdByUserId,
          secret.createdAt,
        ]
      );
    },

    async releaseAutomationWebhookDelivery(automationId, deliveryId) {
      await sql.run(
        `DELETE FROM automation_webhook_deliveries
         WHERE automation_id = $1 AND delivery_id = $2`,
        [automationId, deliveryId]
      );
    },

    async upsertNotificationDestination(record) {
      await sql.run(
        `INSERT INTO notification_destinations (${notificationDestinationColumns})
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name,
           channel = EXCLUDED.channel,
           config = EXCLUDED.config,
           secret_hash = EXCLUDED.secret_hash,
           org_id = EXCLUDED.org_id,
           created_at = EXCLUDED.created_at,
           updated_at = EXCLUDED.updated_at`,
        [
          record.id,
          record.name,
          record.channel,
          JSON.stringify(record.config),
          record.secretHash,
          record.orgId,
          record.createdAt,
          record.updatedAt,
        ]
      );
    },
  };
}
