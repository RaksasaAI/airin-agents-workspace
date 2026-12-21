import type { SqlClient } from "@airin/core/sql";
import type {
  CompareAndSetOrgPluginStateInput,
  PluginPublishResult,
} from "../../types";
import type { OrgPluginRow } from "./rows";

export const getOrgPluginSql =
  "SELECT * FROM org_plugins WHERE org_id = $1 AND plugin_id = $2";

/**
 * Applies the org plugin state write shared by publish and compare-and-set:
 * a CAS update at the expected revision, or the first insert at revision 0.
 * Returns a failure result when the revision is stale, otherwise null. Must
 * run inside a transaction: the row lock holds until it commits.
 */
export async function writeOrgPluginState(
  tx: SqlClient,
  input: CompareAndSetOrgPluginStateInput
): Promise<PluginPublishResult | null> {
  const existing = await tx.one<OrgPluginRow>(`${getOrgPluginSql} FOR UPDATE`, [
    input.orgId,
    input.pluginId,
  ]);

  if (existing) {
    if (existing.revision !== input.expectedRevision) {
      return { ok: false, reason: "stale_revision" };
    }

    const updated = await tx.run(
      `UPDATE org_plugins
       SET
         selected_version = $1,
         database_generation = $2,
         lifecycle_state = $3,
         revision = revision + 1,
         pending_operation = $4,
         last_lifecycle_error = $5,
         updated_at = $6
       WHERE org_id = $7 AND plugin_id = $8 AND revision = $9`,
      [
        input.selectedVersion,
        input.databaseGeneration,
        input.lifecycleState,
        input.pendingOperation ?? null,
        input.lastLifecycleError ?? null,
        input.now,
        input.orgId,
        input.pluginId,
        input.expectedRevision,
      ]
    );

    return updated === 0 ? { ok: false, reason: "stale_revision" } : null;
  }

  if (input.expectedRevision !== 0) {
    return { ok: false, reason: "stale_revision" };
  }

  // A concurrent first install that committed meanwhile makes this a no-op:
  // the caller saw revision 0, which is now stale.
  const inserted = await tx.run(
    `INSERT INTO org_plugins (
      org_id, plugin_id, selected_version, database_generation, lifecycle_state,
      revision, pending_operation, last_lifecycle_error, created_at, updated_at
    )
    VALUES ($1, $2, $3, $4, $5, 1, $6, $7, $8, $9)
    ON CONFLICT DO NOTHING`,
    [
      input.orgId,
      input.pluginId,
      input.selectedVersion,
      input.databaseGeneration,
      input.lifecycleState,
      input.pendingOperation ?? null,
      input.lastLifecycleError ?? null,
      input.now,
      input.now,
    ]
  );

  return inserted === 0 ? { ok: false, reason: "stale_revision" } : null;
}

export async function savedRevision(
  tx: SqlClient,
  orgId: string,
  pluginId: string,
  missingMessage: string
): Promise<PluginPublishResult> {
  const saved = await tx.one<OrgPluginRow>(getOrgPluginSql, [orgId, pluginId]);

  if (!saved) {
    throw new Error(missingMessage);
  }

  return { ok: true, revision: saved.revision };
}

export async function deleteOwnedContributions(
  tx: SqlClient,
  orgId: string,
  pluginId: string
): Promise<void> {
  const skills = await tx.many<{ id: string }>(
    "SELECT id FROM skills WHERE org_id = $1 AND plugin_id = $2",
    [orgId, pluginId]
  );

  for (const row of skills) {
    await tx.run("DELETE FROM profile_skills WHERE skill_id = $1", [row.id]);
    await tx.run("DELETE FROM skills WHERE id = $1", [row.id]);
  }

  const tools = await tx.many<{ id: string }>(
    "SELECT id FROM tools WHERE org_id = $1 AND plugin_id = $2",
    [orgId, pluginId]
  );

  for (const row of tools) {
    await tx.run("DELETE FROM profile_tools WHERE tool_id = $1", [row.id]);
    await tx.run("DELETE FROM tools WHERE id = $1", [row.id]);
  }
}
