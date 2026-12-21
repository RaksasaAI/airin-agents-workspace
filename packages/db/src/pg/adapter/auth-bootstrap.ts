import { LOCAL_CLIENT_USER_ID } from "@airin/core/local-auth";
import type { SqlClient } from "@airin/core/sql";
import type {
  StoredOrganizationRecord,
  StoredOrgMemberRecord,
  StoredUserRecord,
} from "../../types";
import { insertUser } from "./auth-shared";

/**
 * Same writes as upsertOrganization in the SQLite adapter, run on the
 * bootstrap transaction. Kept here so the first-run claim does not depend on
 * the orgs domain.
 */
async function upsertOrganization(
  tx: SqlClient,
  record: StoredOrganizationRecord
): Promise<void> {
  const existing = await tx.one<{
    archived_at: string | null;
    parent_org_id: string | null;
  }>(
    "SELECT parent_org_id, archived_at FROM organizations WHERE id = $1 LIMIT 1",
    [record.id]
  );

  if (
    existing &&
    record.parentOrgId !== undefined &&
    record.parentOrgId !== existing.parent_org_id
  ) {
    throw new Error("Organization parent cannot change");
  }

  const parentOrgId = record.parentOrgId ?? existing?.parent_org_id ?? null;

  if (parentOrgId && !(existing && record.archivedAt)) {
    const parent = await tx.one<{
      archived_at: string | null;
      parent_org_id: string | null;
    }>(
      "SELECT parent_org_id, archived_at FROM organizations WHERE id = $1 LIMIT 1",
      [parentOrgId]
    );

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

async function upsertOrgMember(
  tx: SqlClient,
  record: StoredOrgMemberRecord
): Promise<void> {
  await tx.run(
    `INSERT INTO org_members (org_id, user_id, role, user_context, created_at)
    VALUES ($1, $2, $3, $4, $5)
    ON CONFLICT (org_id, user_id) DO UPDATE SET
      role = EXCLUDED.role`,
    [
      record.orgId,
      record.userId,
      record.role,
      record.userContext ?? null,
      record.createdAt,
    ]
  );
}

/**
 * Claims a fresh install: only succeeds while no human user exists. The
 * organization, admin and membership commit together or not at all.
 */
export function bootstrapInitialSetup(
  sql: SqlClient,
  input: {
    member: StoredOrgMemberRecord;
    organization: StoredOrganizationRecord;
    user: StoredUserRecord;
  }
): Promise<boolean> {
  return sql.transaction(async (tx) => {
    // SQLite's BEGIN IMMEDIATE blocked every other writer between the count
    // and the inserts. This lock mode conflicts with itself and with plain
    // inserts into users, so two claims (or a claim and a sign-up) cannot
    // both see zero humans.
    await tx.exec("LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE");

    const row = await tx.one<{ count: number }>(
      "SELECT COUNT(*) AS count FROM users WHERE id <> $1",
      [LOCAL_CLIENT_USER_ID]
    );

    if ((row?.count ?? 0) > 0) {
      return false;
    }

    await upsertOrganization(tx, input.organization);
    await insertUser(tx, input.user);
    await upsertOrgMember(tx, input.member);

    return true;
  });
}
