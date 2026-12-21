import type { SqlClient, SqlParam } from "@airin/core/sql";
import type {
  StoredOrganizationRecord,
  StoredOrgMemberRecord,
  StoredOrgTeamCreationRecord,
  StoredProfileRecord,
} from "../../types";
import type { OrganizationRow, ProfileRow, UserRow } from "./rows";

/**
 * SQL shared by the organization methods. Every helper takes the client to
 * run on, so transactions pass their `tx` through.
 */

const ORGANIZATION_COLUMNS = `id, parent_org_id, name, slug,
  CASE WHEN EXISTS (SELECT 1 FROM org_team_creation_requests WHERE team_org_id = organizations.id AND completed_at IS NULL) THEN 1 ELSE 0 END AS setup_pending,
  allowed_invite_domains, monthly_llm_token_limit, monthly_llm_turn_limit, monthly_llm_warning_percent, skills_write_approval, skills_post_turn_review, skills_curator_enabled, skills_curator_stale_after_days, skills_curator_archive_after_days, skills_curator_consolidate_enabled, skills_curator_last_run_at, archived_at, created_at, updated_at`;

export const SELECT_ORGANIZATIONS = `SELECT ${ORGANIZATION_COLUMNS} FROM organizations`;

/**
 * `lock` takes a row lock so read-then-write transactions serialize the way
 * SQLite's BEGIN IMMEDIATE did.
 */
export function getOrganizationRow(
  sql: SqlClient,
  id: string,
  lock = false
): Promise<OrganizationRow | undefined> {
  return sql.one<OrganizationRow>(
    `${SELECT_ORGANIZATIONS} WHERE id = $1 LIMIT 1${lock ? " FOR UPDATE" : ""}`,
    [id]
  );
}

export function getOrgTeamCreationRow(
  sql: SqlClient,
  parentOrgId: string,
  requestId: string,
  lock = false
): Promise<StoredOrgTeamCreationRecord | undefined> {
  return sql.one<StoredOrgTeamCreationRecord>(
    `SELECT parent_org_id AS "parentOrgId", request_id AS "requestId",
      request_hash AS "requestHash", creator_user_id AS "creatorUserId",
      admin_user_id AS "adminUserId", team_org_id AS "teamOrgId",
      created_at AS "createdAt", completed_at AS "completedAt"
    FROM org_team_creation_requests WHERE parent_org_id = $1 AND request_id = $2${lock ? " FOR UPDATE" : ""}`,
    [parentOrgId, requestId]
  );
}

export function getUserRow(
  sql: SqlClient,
  id: string
): Promise<UserRow | undefined> {
  return sql.one<UserRow>("SELECT * FROM users WHERE id = $1", [id]);
}

export function getProfileRow(
  sql: SqlClient,
  id: string
): Promise<ProfileRow | undefined> {
  return sql.one<ProfileRow>("SELECT * FROM profiles WHERE id = $1", [id]);
}

export interface OrgMemberRow {
  created_at: string;
  org_id: string;
  role: string;
  user_context?: string | null;
  user_id: string;
}

export function toOrgMemberRecord(row: OrgMemberRow): StoredOrgMemberRecord {
  return {
    createdAt: row.created_at,
    orgId: row.org_id,
    // SAFETY: The adapter writes this row value through its typed contract.
    role: row.role as StoredOrgMemberRecord["role"],
    userContext: row.user_context ?? null,
    userId: row.user_id,
  };
}

export function getOrgMemberRow(
  sql: SqlClient,
  orgId: string,
  userId: string
): Promise<OrgMemberRow | undefined> {
  return sql.one<OrgMemberRow>(
    `SELECT org_id, user_id, role, user_context, created_at
    FROM org_members WHERE org_id = $1 AND user_id = $2 LIMIT 1`,
    [orgId, userId]
  );
}

export async function upsertOrgMemberRow(
  sql: SqlClient,
  record: StoredOrgMemberRecord
): Promise<void> {
  await sql.run(
    `INSERT INTO org_members (org_id, user_id, role, user_context, created_at)
    VALUES ($1, $2, $3, $4, $5)
    ON CONFLICT (org_id, user_id) DO UPDATE SET role = EXCLUDED.role`,
    [
      record.orgId,
      record.userId,
      record.role,
      record.userContext ?? null,
      record.createdAt,
    ]
  );
}

/** Same checks as SQLite's runUpsertOrganizationStmt; runs inside `tx`. */
export async function upsertOrganizationRow(
  tx: SqlClient,
  record: StoredOrganizationRecord
): Promise<void> {
  const existing = await getOrganizationRow(tx, record.id, true);

  if (
    existing &&
    record.parentOrgId !== undefined &&
    record.parentOrgId !== existing.parent_org_id
  ) {
    throw new Error("Organization parent cannot change");
  }

  const parentOrgId = record.parentOrgId ?? existing?.parent_org_id ?? null;

  if (parentOrgId && !(existing && record.archivedAt)) {
    const parent = await getOrganizationRow(tx, parentOrgId);

    if (!parent || parent.parent_org_id || parent.archived_at) {
      throw new Error("Team requires an active root organization");
    }
  }

  if (
    record.archivedAt &&
    (await tx.one(
      "SELECT 1 FROM organizations WHERE parent_org_id = $1 AND archived_at IS NULL LIMIT 1",
      [record.id]
    ))
  ) {
    throw new Error("Organization has active teams");
  }

  await tx.run(
    `INSERT INTO organizations (id, parent_org_id, name, slug, allowed_invite_domains, monthly_llm_token_limit, monthly_llm_turn_limit, monthly_llm_warning_percent, skills_write_approval, skills_post_turn_review, skills_curator_enabled, skills_curator_stale_after_days, skills_curator_archive_after_days, skills_curator_consolidate_enabled, skills_curator_last_run_at, archived_at, created_at, updated_at)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
    ON CONFLICT (id) DO UPDATE SET
      name = EXCLUDED.name,
      slug = EXCLUDED.slug,
      allowed_invite_domains = EXCLUDED.allowed_invite_domains,
      monthly_llm_token_limit = EXCLUDED.monthly_llm_token_limit,
      monthly_llm_turn_limit = EXCLUDED.monthly_llm_turn_limit,
      monthly_llm_warning_percent = EXCLUDED.monthly_llm_warning_percent,
      skills_write_approval = EXCLUDED.skills_write_approval,
      skills_post_turn_review = EXCLUDED.skills_post_turn_review,
      skills_curator_enabled = EXCLUDED.skills_curator_enabled,
      skills_curator_stale_after_days = EXCLUDED.skills_curator_stale_after_days,
      skills_curator_archive_after_days = EXCLUDED.skills_curator_archive_after_days,
      skills_curator_consolidate_enabled = EXCLUDED.skills_curator_consolidate_enabled,
      skills_curator_last_run_at = EXCLUDED.skills_curator_last_run_at,
      archived_at = EXCLUDED.archived_at,
      updated_at = EXCLUDED.updated_at`,
    [
      record.id,
      parentOrgId,
      record.name,
      record.slug,
      JSON.stringify(record.allowedInviteDomains ?? []),
      record.monthlyLlmTokenLimit ?? null,
      record.monthlyLlmTurnLimit ?? 0,
      record.monthlyLlmWarningPercent ?? 80,
      record.skillsWriteApproval ? 1 : 0,
      record.skillsPostTurnReview ? 1 : 0,
      record.skillsCuratorEnabled ? 1 : 0,
      record.skillsCuratorStaleAfterDays ?? 30,
      record.skillsCuratorArchiveAfterDays ?? 90,
      record.skillsCuratorConsolidateEnabled ? 1 : 0,
      record.skillsCuratorLastRunAt ?? null,
      record.archivedAt ?? null,
      record.createdAt,
      record.updatedAt,
    ]
  );
}

const nullableFlag = (value: boolean | null | undefined) => {
  if (value == null) {
    return null;
  }

  return value ? 1 : 0;
};

/**
 * Profile upsert as in SQLite's runUpsertProfileStmt. Kept here because the
 * shared-agent transaction must write the profile on its own `tx`.
 */
export async function upsertProfileRow(
  tx: SqlClient,
  record: StoredProfileRecord
): Promise<void> {
  const params: SqlParam[] = [
    record.id,
    record.name,
    record.systemPrompt,
    record.model,
    nullableFlag(record.thinkingEnabled),
    record.thinkingEffort ?? null,
    record.isSuper ? 1 : 0,
    record.orgId ?? null,
    record.isDefault ? 1 : 0,
    record.automationsEnabled === false ? 0 : 1,
    record.groupsEnabled === false ? 0 : 1,
    nullableFlag(record.skillsWriteApproval),
    nullableFlag(record.skillsPostTurnReview),
    nullableFlag(record.skillsCuratorConsolidateEnabled),
    record.acpAgent ? JSON.stringify(record.acpAgent) : null,
    record.acpSettings ? JSON.stringify(record.acpSettings) : null,
    record.ownerUserId ?? null,
    record.sharedWithTeam === false ? 0 : 1,
    record.createdAt,
    record.updatedAt ?? record.createdAt,
  ];

  await tx.run(
    `INSERT INTO profiles (
      id, name, system_prompt, model, thinking_enabled, thinking_effort,
      is_super, org_id, is_default, automations_enabled, groups_enabled,
      skills_write_approval, skills_post_turn_review,
      skills_curator_consolidate_enabled, acp_agent, acp_settings,
      owner_user_id, shared_with_team, created_at, updated_at
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)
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
      updated_at = EXCLUDED.updated_at`,
    params
  );
}
