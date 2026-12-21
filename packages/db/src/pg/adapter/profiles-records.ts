import type { SqlClient, SqlParam } from "@airin/core/sql";
import type { StoredProfileRecord } from "../../types";

const PROFILE_COLUMNS = `
  id,
  name,
  system_prompt,
  model,
  thinking_enabled,
  thinking_effort,
  is_super,
  org_id,
  is_default,
  automations_enabled,
  groups_enabled,
  skills_write_approval,
  skills_post_turn_review,
  skills_curator_consolidate_enabled,
  acp_agent,
  acp_settings,
  owner_user_id,
  shared_with_team,
  created_at,
  updated_at
`;

const PROFILE_VALUES =
  "VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)";

export const UPSERT_PROFILE_SQL = `
  INSERT INTO profiles (${PROFILE_COLUMNS})
  ${PROFILE_VALUES}
  ON CONFLICT (id) DO UPDATE SET
    name = EXCLUDED.name,
    system_prompt = EXCLUDED.system_prompt,
    model = EXCLUDED.model,
    thinking_enabled = EXCLUDED.thinking_enabled,
    thinking_effort = EXCLUDED.thinking_effort,
    is_super = EXCLUDED.is_super,
    org_id = EXCLUDED.org_id,
    is_default = EXCLUDED.is_default,
    automations_enabled = EXCLUDED.automations_enabled,
    groups_enabled = EXCLUDED.groups_enabled,
    skills_write_approval = EXCLUDED.skills_write_approval,
    skills_post_turn_review = EXCLUDED.skills_post_turn_review,
    skills_curator_consolidate_enabled = EXCLUDED.skills_curator_consolidate_enabled,
    acp_agent = EXCLUDED.acp_agent,
    acp_settings = EXCLUDED.acp_settings,
    owner_user_id = EXCLUDED.owner_user_id,
    shared_with_team = EXCLUDED.shared_with_team,
    updated_at = EXCLUDED.updated_at
`;

export const INSERT_PROFILE_IF_ABSENT_SQL = `
  INSERT INTO profiles (${PROFILE_COLUMNS})
  ${PROFILE_VALUES}
  ON CONFLICT (id) DO NOTHING
`;

function optionalFlag(value: boolean | null | undefined): number | null {
  if (value == null) {
    return null;
  }

  return value ? 1 : 0;
}

export function profileInsertArgs(record: StoredProfileRecord): SqlParam[] {
  return [
    record.id,
    record.name,
    record.systemPrompt,
    record.model,
    optionalFlag(record.thinkingEnabled),
    record.thinkingEffort ?? null,
    record.isSuper ? 1 : 0,
    record.orgId ?? null,
    record.isDefault ? 1 : 0,
    record.automationsEnabled === false ? 0 : 1,
    record.groupsEnabled === false ? 0 : 1,
    optionalFlag(record.skillsWriteApproval),
    optionalFlag(record.skillsPostTurnReview),
    optionalFlag(record.skillsCuratorConsolidateEnabled),
    record.acpAgent ? JSON.stringify(record.acpAgent) : null,
    record.acpSettings ? JSON.stringify(record.acpSettings) : null,
    record.ownerUserId ?? null,
    record.sharedWithTeam === false ? 0 : 1,
    record.createdAt,
    record.updatedAt ?? record.createdAt,
  ];
}

export async function runUpsertProfile(
  sql: SqlClient,
  record: StoredProfileRecord
): Promise<void> {
  await sql.run(UPSERT_PROFILE_SQL, profileInsertArgs(record));
}

/**
 * Clears the org's other defaults and upserts this one in one transaction.
 * The advisory lock serializes concurrent default upserts for one org (the
 * SQLite version used an IMMEDIATE transaction), so exactly one default
 * remains even when the new default row did not exist yet.
 */
export async function upsertDefaultProfile(
  sql: SqlClient,
  record: StoredProfileRecord & { orgId: string }
): Promise<void> {
  await sql.transaction(async (tx) => {
    await tx.one(
      "SELECT 1 AS locked FROM (SELECT pg_advisory_xact_lock(hashtext('profile-default:' || $1::text))) AS lock",
      [record.orgId]
    );
    await tx.run(
      "UPDATE profiles SET is_default = 0 WHERE org_id = $1 AND id != $2",
      [record.orgId, record.id]
    );
    await runUpsertProfile(tx, record);
  });
}
