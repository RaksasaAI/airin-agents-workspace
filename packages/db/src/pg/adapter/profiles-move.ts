import { sep } from "node:path";
import { AirinApiError } from "@airin/core";
import type { SqlClient } from "@airin/core/sql";
import type { ProfileRow } from "./rows";

export interface MoveProfileInput {
  profileId: string;
  sourceOrgId: string;
  targetOrgId: string;
  workspaceFrom: string;
  workspaceTo: string;
}

async function assertMovable(
  tx: SqlClient,
  { profileId, sourceOrgId, targetOrgId }: MoveProfileInput
): Promise<ProfileRow> {
  const profile = await tx.one<ProfileRow>(
    "SELECT * FROM profiles WHERE id = $1 AND org_id = $2 FOR UPDATE",
    [profileId, sourceOrgId]
  );

  if (!profile) {
    throw new AirinApiError("Profile not found.", 404);
  }

  if (sourceOrgId === targetOrgId) {
    throw new AirinApiError("Choose another organization.", 400);
  }

  if (profile.is_super) {
    throw new AirinApiError("Airin cannot be moved.", 400);
  }

  const target = await tx.one(
    "SELECT id FROM organizations WHERE id = $1 AND archived_at IS NULL",
    [targetOrgId]
  );

  if (!target) {
    throw new AirinApiError("Destination organization is unavailable.", 404);
  }

  for (const [runs, owners, foreignKey] of [
    ["automation_runs", "automations", "automation_id"],
    ["workflow_runs", "workflows", "workflow_id"],
  ] as const) {
    if (
      await tx.one(
        `SELECT 1 AS found FROM ${runs} r JOIN ${owners} o ON o.id = r.${foreignKey} WHERE o.profile_id = $1 AND r.status = 'running' LIMIT 1`,
        [profileId]
      )
    ) {
      throw new AirinApiError(
        "Wait for running automations and workflows to finish.",
        409
      );
    }
  }

  return profile;
}

async function promoteSuccessor(
  tx: SqlClient,
  sourceOrgId: string,
  profileId: string
): Promise<void> {
  const successor = await tx.one<{ id: string }>(
    "SELECT id FROM profiles WHERE org_id = $1 AND id != $2 AND is_super = 0 ORDER BY created_at LIMIT 1",
    [sourceOrgId, profileId]
  );

  if (!successor) {
    throw new AirinApiError(
      "Create another profile before moving the default profile.",
      409
    );
  }

  await tx.run("UPDATE profiles SET is_default = 1 WHERE id = $1", [
    successor.id,
  ]);
}

async function moveWorkspaceSkills(
  tx: SqlClient,
  { profileId, targetOrgId, workspaceFrom, workspaceTo }: MoveProfileInput
): Promise<void> {
  const workspacePrefix = `${workspaceFrom}${sep}`;

  if (
    await tx.one(
      "SELECT 1 AS found FROM skills s JOIN profile_skills ps ON ps.skill_id = s.id WHERE substr(s.source_path, 1, length($1::text)) = $1::text AND ps.profile_id != $2 LIMIT 1",
      [workspacePrefix, profileId]
    )
  ) {
    throw new AirinApiError(
      "Unassign this profile's local skills from other profiles before moving.",
      409
    );
  }

  await tx.run(
    "UPDATE skills SET org_id = $1, source_path = $2::text || substr(source_path, length($3::text) + 1) WHERE substr(source_path, 1, length($4::text)) = $4::text",
    [targetOrgId, workspaceTo, workspaceFrom, workspacePrefix]
  );
}

async function moveProfileData(
  tx: SqlClient,
  { profileId, targetOrgId, workspaceFrom, workspaceTo }: MoveProfileInput
): Promise<void> {
  const workspacePrefix = `${workspaceFrom}${sep}`;
  const now = new Date().toISOString();

  await tx.run(
    "UPDATE profiles SET org_id = $1, is_default = 0, updated_at = $2 WHERE id = $3",
    [targetOrgId, now, profileId]
  );

  for (const table of [
    "sessions",
    "attachments",
    "profile_change_events",
    "profile_skill_usage",
    "skill_proposals",
    "skill_suggestions",
  ]) {
    await tx.run(`UPDATE ${table} SET org_id = $1 WHERE profile_id = $2`, [
      targetOrgId,
      profileId,
    ]);
  }

  await tx.run(
    "UPDATE attachments SET storage_path = $1::text || substr(storage_path, length($2::text) + 1) WHERE profile_id = $3 AND substr(storage_path, 1, length($4::text)) = $4::text",
    [workspaceTo, workspaceFrom, profileId, workspacePrefix]
  );

  for (const table of ["automations", "workflows"]) {
    await tx.run(
      `UPDATE ${table} SET org_id = $1, enabled = 0, updated_at = $2 WHERE profile_id = $3`,
      [targetOrgId, now, profileId]
    );
  }

  await tx.run(
    "DELETE FROM automation_run_read_state WHERE automation_id IN (SELECT id FROM automations WHERE profile_id = $1)",
    [profileId]
  );
  // Existing public links must not grant access after a transfer.
  await tx.run(
    "UPDATE artifact_shares SET revoked_at = $1 WHERE profile_id = $2 AND revoked_at IS NULL",
    [now, profileId]
  );
  await tx.run("DELETE FROM profile_composio_toolkits WHERE profile_id = $1", [
    profileId,
  ]);

  for (const [table, resources, key] of [
    ["profile_tools", "tools", "tool_id"],
    ["profile_mcp_servers", "mcp_servers", "server_id"],
    ["profile_skills", "skills", "skill_id"],
  ] as const) {
    await tx.run(
      `DELETE FROM ${table} WHERE profile_id = $1 AND ${key} IN (SELECT id FROM ${resources} WHERE org_id IS NOT NULL AND org_id != $2)`,
      [profileId, targetOrgId]
    );
  }
}

export function moveProfile(
  sql: SqlClient,
  input: MoveProfileInput
): Promise<void> {
  return sql.transaction(async (tx) => {
    const profile = await assertMovable(tx, input);

    if (profile.is_default) {
      await promoteSuccessor(tx, input.sourceOrgId, input.profileId);
    }

    await moveWorkspaceSkills(tx, input);
    await moveProfileData(tx, input);
  });
}
