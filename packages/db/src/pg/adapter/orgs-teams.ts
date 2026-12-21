import type { SqlClient } from "@airin/core/sql";
import type {
  BeginOrgTeamCreationInput,
  StoredOrgTeamCreationRecord,
} from "../../types";
import {
  getOrganizationRow,
  getOrgMemberRow,
  getOrgTeamCreationRow,
  getUserRow,
  upsertOrganizationRow,
  upsertOrgMemberRow,
} from "./orgs-sql";

// These tables gained org_id through migrations rather than FK-backed
// schema definitions, so the organization cascade cannot remove them.
const ORG_TABLES_WITHOUT_FOREIGN_KEY = [
  "llm_turn_usage",
  "llm_usage_actor_stats",
  "llm_usage_daily_stats",
  "llm_usage_stats",
  "llm_usage_model_stats",
  "mcp_servers",
  "skills",
  "tools",
  "workspace_settings",
] as const;

/**
 * Deletes an organization and, through ON DELETE CASCADE, everything it owns.
 * With `pendingRequest`, only an incomplete team-creation request for this
 * team may be rolled back.
 */
export function deleteOrganizationCascade(
  sql: SqlClient,
  orgId: string,
  pendingRequest?: { parentOrgId: string; requestId: string }
): Promise<boolean> {
  return sql.transaction(async (tx) => {
    // The FK-off test database (session_replication_role = replica) skips
    // cascades. SQLite forced foreign keys on for this delete; do the same for
    // this transaction only. Production keeps the default role, so this is a
    // no-op there and never needs superuser.
    const setting = await tx.one<{ role: string }>(
      "SELECT current_setting('session_replication_role') AS role"
    );

    if (setting?.role === "replica") {
      await tx.exec("SET LOCAL session_replication_role = origin");
    }

    if (pendingRequest) {
      const request = await getOrgTeamCreationRow(
        tx,
        pendingRequest.parentOrgId,
        pendingRequest.requestId,
        true
      );

      if (!request || request.teamOrgId !== orgId || request.completedAt) {
        return false;
      }
    }

    if (
      !(await getOrganizationRow(tx, orgId, true)) ||
      (await tx.one(
        "SELECT 1 FROM organizations WHERE parent_org_id = $1 LIMIT 1",
        [orgId]
      ))
    ) {
      return false;
    }

    await tx.run(
      "UPDATE browser_sessions SET active_org_id = NULL WHERE active_org_id = $1",
      [orgId]
    );

    for (const table of ORG_TABLES_WITHOUT_FOREIGN_KEY) {
      await tx.run(`DELETE FROM ${table} WHERE org_id = $1`, [orgId]);
    }

    const deleted =
      (await tx.run("DELETE FROM organizations WHERE id = $1", [orgId])) > 0;

    if (deleted && pendingRequest) {
      await tx.run(
        "DELETE FROM org_team_creation_requests WHERE parent_org_id = $1 AND request_id = $2 AND team_org_id = $3 AND completed_at IS NULL",
        [pendingRequest.parentOrgId, pendingRequest.requestId, orgId]
      );
    }

    return deleted;
  });
}

export function beginOrgTeamCreation(
  sql: SqlClient,
  input: BeginOrgTeamCreationInput
): Promise<StoredOrgTeamCreationRecord> {
  return sql.transaction(async (tx) => {
    const parentOrgId = input.organization.parentOrgId;
    // Locking the parent serializes retries of the same request.
    const parent = await getOrganizationRow(tx, parentOrgId, true);
    const creator = await getUserRow(tx, input.creatorUserId);
    const member = await getOrgMemberRow(tx, parentOrgId, input.creatorUserId);

    if (
      !parent ||
      parent.parent_org_id ||
      parent.archived_at ||
      !creator ||
      creator.disabled_at ||
      (!creator.is_platform_admin && member?.role !== "admin")
    ) {
      throw new Error("Team creation requires an active parent admin");
    }

    const existing = await getOrgTeamCreationRow(
      tx,
      parentOrgId,
      input.requestId
    );

    if (existing) {
      if (
        existing.creatorUserId !== input.creatorUserId ||
        existing.requestHash !== input.requestHash
      ) {
        throw new Error(
          "Team creation request conflicts with its previous use"
        );
      }

      return existing;
    }

    const admin = await getUserRow(tx, input.adminUserId);

    if (
      !admin ||
      admin.disabled_at ||
      input.organization.archivedAt ||
      (await getOrganizationRow(tx, input.organization.id))
    ) {
      throw new Error(
        "Team creation requires a new active team and an active admin"
      );
    }

    await upsertOrganizationRow(tx, input.organization);
    await upsertOrgMemberRow(tx, {
      createdAt: input.organization.createdAt,
      orgId: input.organization.id,
      role: "admin",
      userId: input.adminUserId,
    });
    await tx.run(
      `INSERT INTO org_team_creation_requests (parent_org_id, request_id, request_hash, creator_user_id, admin_user_id, team_org_id, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        parentOrgId,
        input.requestId,
        input.requestHash,
        input.creatorUserId,
        input.adminUserId,
        input.organization.id,
        input.organization.createdAt,
      ]
    );

    const request = await getOrgTeamCreationRow(
      tx,
      parentOrgId,
      input.requestId
    );

    if (!request) {
      throw new Error("Team creation request was not saved");
    }

    return request;
  });
}

export function completeOrgTeamCreation(
  sql: SqlClient,
  parentOrgId: string,
  requestId: string,
  teamOrgId: string,
  completedAt: string
): Promise<boolean> {
  return sql.transaction(async (tx) => {
    const request = await getOrgTeamCreationRow(
      tx,
      parentOrgId,
      requestId,
      true
    );

    if (!request || request.teamOrgId !== teamOrgId) {
      return false;
    }

    if (request.completedAt) {
      return true;
    }

    const team = await getOrganizationRow(tx, teamOrgId);
    const parent = await getOrganizationRow(tx, parentOrgId);
    const admin = await getUserRow(tx, request.adminUserId);
    const member = await getOrgMemberRow(tx, teamOrgId, request.adminUserId);

    const profiles = await tx.one<{ hasDefault: number; hasSuper: number }>(
      `SELECT
        CASE WHEN EXISTS (SELECT 1 FROM profiles WHERE org_id = $1 AND is_default = 1) THEN 1 ELSE 0 END AS "hasDefault",
        CASE WHEN EXISTS (SELECT 1 FROM profiles WHERE org_id = $1 AND is_super <> 0) THEN 1 ELSE 0 END AS "hasSuper"`,
      [teamOrgId]
    );

    if (
      !team ||
      team.parent_org_id !== parentOrgId ||
      team.archived_at ||
      !parent ||
      parent.archived_at ||
      !admin ||
      admin.disabled_at ||
      member?.role !== "admin" ||
      !profiles?.hasDefault ||
      !profiles.hasSuper
    ) {
      return false;
    }

    return (
      (await tx.run(
        "UPDATE org_team_creation_requests SET completed_at = $1 WHERE parent_org_id = $2 AND request_id = $3 AND team_org_id = $4 AND completed_at IS NULL",
        [completedAt, parentOrgId, requestId, teamOrgId]
      )) > 0
    );
  });
}

export function tryMarkOrganizationArchived(
  sql: SqlClient,
  orgId: string,
  archivedAt: string
): Promise<boolean> {
  const now = new Date().toISOString();

  return sql.transaction(async (tx) => {
    // Lock every active organization so two archives cannot both see a
    // second active organization and leave none.
    await tx.many(
      "SELECT id FROM organizations WHERE archived_at IS NULL FOR UPDATE"
    );

    return (
      (await tx.run(
        `UPDATE organizations AS target
        SET archived_at = $1, updated_at = $2
        WHERE id = $3
          AND archived_at IS NULL
          AND (SELECT COUNT(*) FROM organizations WHERE archived_at IS NULL) > 1
          AND NOT EXISTS (SELECT 1 FROM organizations WHERE parent_org_id = target.id AND archived_at IS NULL)`,
        [archivedAt, now, orgId]
      )) > 0
    );
  });
}
