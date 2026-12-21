import type { SqlClient } from "@airin/core/sql";
import type { DatabaseAdapter } from "../../types";
import { toOrgPluginRecord, toPluginReleaseRecord } from "./mappers-1";
import { publishOrgPluginReleaseTx } from "./plugins-publish";
import {
  deleteOwnedContributions,
  getOrgPluginSql,
  savedRevision,
  writeOrgPluginState,
} from "./plugins-state";
import type { OrgPluginRow, PluginReleaseRow } from "./rows";

export type PluginMethods = Pick<
  DatabaseAdapter,
  | "compareAndSetOrgPluginState"
  | "deleteOrgPlugin"
  | "deletePluginRelease"
  | "getOrgPlugin"
  | "getPluginRelease"
  | "listOrgPlugins"
  | "listPluginReleases"
  | "publishOrgPluginRelease"
  | "upsertPluginRelease"
>;

const getPluginReleaseSql =
  "SELECT * FROM plugin_releases WHERE plugin_id = $1 AND version = $2";

export function createPluginMethods(sql: SqlClient): PluginMethods {
  return {
    async compareAndSetOrgPluginState(input) {
      return await sql.transaction(async (tx) => {
        const stale = await writeOrgPluginState(tx, input);

        return (
          stale ??
          (await savedRevision(
            tx,
            input.orgId,
            input.pluginId,
            "Saved plugin state is missing."
          ))
        );
      });
    },

    async deleteOrgPlugin(orgId, pluginId, expectedRevision) {
      return await sql.transaction(async (tx) => {
        const existing = await tx.one<OrgPluginRow>(
          `${getOrgPluginSql} FOR UPDATE`,
          [orgId, pluginId]
        );

        if (!existing || existing.revision !== expectedRevision) {
          return false;
        }

        await deleteOwnedContributions(tx, orgId, pluginId);

        const deleted = await tx.run(
          "DELETE FROM org_plugins WHERE org_id = $1 AND plugin_id = $2 AND revision = $3",
          [orgId, pluginId, expectedRevision]
        );

        return deleted > 0;
      });
    },

    async deletePluginRelease(pluginId, version) {
      const deleted = await sql.run(
        "DELETE FROM plugin_releases WHERE plugin_id = $1 AND version = $2",
        [pluginId, version]
      );

      return deleted > 0;
    },

    async getOrgPlugin(orgId, pluginId) {
      const row = await sql.one<OrgPluginRow>(getOrgPluginSql, [
        orgId,
        pluginId,
      ]);

      return row ? toOrgPluginRecord(row) : null;
    },

    async getPluginRelease(pluginId, version) {
      const row = await sql.one<PluginReleaseRow>(getPluginReleaseSql, [
        pluginId,
        version,
      ]);

      return row ? toPluginReleaseRecord(row) : null;
    },

    async listOrgPlugins(orgId) {
      const rows =
        orgId === undefined
          ? await sql.many<OrgPluginRow>(
              `SELECT * FROM org_plugins ORDER BY org_id COLLATE "C", plugin_id COLLATE "C"`
            )
          : await sql.many<OrgPluginRow>(
              `SELECT * FROM org_plugins WHERE org_id = $1 ORDER BY plugin_id COLLATE "C"`,
              [orgId]
            );

      return rows.map((row) => toOrgPluginRecord(row));
    },

    async listPluginReleases(pluginId) {
      const rows = pluginId
        ? await sql.many<PluginReleaseRow>(
            `SELECT * FROM plugin_releases WHERE plugin_id = $1 ORDER BY created_at COLLATE "C" ASC`,
            [pluginId]
          )
        : await sql.many<PluginReleaseRow>(
            `SELECT * FROM plugin_releases ORDER BY plugin_id COLLATE "C", created_at COLLATE "C" ASC`
          );

      return rows.map((row) => toPluginReleaseRecord(row));
    },

    async publishOrgPluginRelease(input) {
      return await sql.transaction((tx) =>
        publishOrgPluginReleaseTx(tx, input)
      );
    },

    async upsertPluginRelease(record) {
      return await sql.transaction(async (tx) => {
        // A concurrent first upsert of the same version makes this a no-op;
        // the row it wrote is then read back like any existing release.
        const inserted = await tx.run(
          `INSERT INTO plugin_releases (plugin_id, version, manifest, digest, created_at, source)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT DO NOTHING`,
          [
            record.pluginId,
            record.version,
            JSON.stringify(record.manifest),
            record.digest,
            record.createdAt,
            record.source ?? "legacy",
          ]
        );

        if (inserted > 0) {
          return { ok: true };
        }

        const existing = await tx.one<PluginReleaseRow>(
          `${getPluginReleaseSql} FOR UPDATE`,
          [record.pluginId, record.version]
        );

        const existingDigest = existing?.digest ?? "";

        if (existingDigest && existingDigest !== record.digest) {
          return { ok: false, reason: "digest_conflict" };
        }

        if (!existingDigest) {
          await tx.run(
            `UPDATE plugin_releases
             SET digest = $1, manifest = $2
             WHERE plugin_id = $3 AND version = $4 AND (digest IS NULL OR digest = '')`,
            [
              record.digest,
              JSON.stringify(record.manifest),
              record.pluginId,
              record.version,
            ]
          );
        }

        return { ok: true };
      });
    },
  };
}
