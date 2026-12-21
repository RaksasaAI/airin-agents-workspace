import type { SqlClient } from "@airin/core/sql";
import type { DatabaseAdapter, StoredManagedSecret } from "../../types";

export type UsageSecretMethods = Pick<
  DatabaseAdapter,
  | "checkHealth"
  | "deleteManagedSecret"
  | "getManagedSecret"
  | "listManagedSecrets"
  | "putManagedSecret"
  | "replaceManagedSecrets"
>;

// SAFETY: managed_secrets columns and its source constraint match this row type.
interface ManagedSecretRow {
  encrypted_value: string | null;
  name: string;
  scope: string;
  source: StoredManagedSecret["source"];
  version: number;
}

const managedSecretColumns = "scope, name, source, encrypted_value, version";

function toManagedSecret(row: ManagedSecretRow): StoredManagedSecret {
  return {
    encryptedValue: row.encrypted_value,
    name: row.name,
    scope: row.scope,
    source: row.source,
    version: row.version,
  };
}

export function createUsageSecretMethods(sql: SqlClient): UsageSecretMethods {
  return {
    async checkHealth() {
      // Reads the migration ledger and a core table, so a reachable server
      // whose schema was never migrated does not count as healthy.
      const row = await sql.one<{ migrations: number }>(
        `SELECT
          (SELECT count(*) FROM schema_migrations) AS migrations,
          EXISTS (SELECT 1 FROM users) AS has_users`
      );

      if (!row || row.migrations < 1) {
        throw new Error("Database schema is not migrated.");
      }
    },

    async deleteManagedSecret(scope, name) {
      await sql.run(
        "DELETE FROM managed_secrets WHERE scope = $1 AND name = $2",
        [scope, name]
      );
    },

    async getManagedSecret(scope, name) {
      const row = await sql.one<ManagedSecretRow>(
        `SELECT ${managedSecretColumns} FROM managed_secrets WHERE scope = $1 AND name = $2`,
        [scope, name]
      );

      return row ? toManagedSecret(row) : null;
    },

    async listManagedSecrets() {
      const rows = await sql.many<ManagedSecretRow>(
        `SELECT ${managedSecretColumns} FROM managed_secrets`
      );

      return rows.map(toManagedSecret);
    },

    async putManagedSecret(secret) {
      await sql.run(
        `INSERT INTO managed_secrets (scope, name, source, encrypted_value)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (scope, name) DO UPDATE SET
           source = EXCLUDED.source,
           encrypted_value = EXCLUDED.encrypted_value,
           version = managed_secrets.version + 1`,
        [secret.scope, secret.name, secret.source, secret.encryptedValue]
      );
    },

    async replaceManagedSecrets(secrets, webhookSecrets) {
      await sql.transaction(async (tx) => {
        for (const secret of secrets) {
          const changed = await tx.run(
            "UPDATE managed_secrets SET encrypted_value = $1, version = version + 1 WHERE scope = $2 AND name = $3",
            [secret.encryptedValue, secret.scope, secret.name]
          );

          if (changed !== 1) {
            throw new Error("Managed secret changed during key rotation.");
          }
        }

        for (const secret of webhookSecrets) {
          const changed = await tx.run(
            "UPDATE automation_webhook_secrets SET encrypted_value = $1 WHERE automation_id = $2 AND encrypted_value = $3",
            [
              secret.encryptedValue,
              secret.automationId,
              secret.previousEncryptedValue,
            ]
          );

          if (changed !== 1) {
            throw new Error("Webhook secret changed during key rotation.");
          }
        }
      });
    },
  };
}
