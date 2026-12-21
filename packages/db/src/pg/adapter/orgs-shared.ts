import type { SqlClient } from "@airin/core/sql";
import type {
  StoredOrgSharedResourceRecord,
  StoredProfileRecord,
  StoredSharedAgentInstanceRecord,
} from "../../types";
import { toProfileRecord } from "./mappers-1";
import { getOrganizationRow, getProfileRow } from "./orgs-sql";
import { runUpsertProfile } from "./profiles-records";
import type { ProfileRow, SkillRow, ToolRow } from "./rows";

const SHARED_RESOURCE_COLUMNS = `id, org_id AS "orgId", resource_kind AS "resourceKind",
  resource_id AS "resourceId", created_at AS "createdAt", updated_at AS "updatedAt"`;

const SHARED_AGENT_COLUMNS = `profile_id AS "profileId", team_org_id AS "teamOrgId",
  source_org_id AS "sourceOrgId", source_profile_id AS "sourceProfileId",
  publication_id AS "publicationId", created_at AS "createdAt"`;

export function listOrgSharedResources(
  sql: SqlClient,
  orgId: string
): Promise<StoredOrgSharedResourceRecord[]> {
  return sql.many<StoredOrgSharedResourceRecord>(
    `SELECT ${SHARED_RESOURCE_COLUMNS} FROM org_shared_resources WHERE org_id = $1 ORDER BY resource_kind, id`,
    [orgId]
  );
}

export async function getOrgSharedResource(
  sql: SqlClient,
  orgId: string,
  id: string
): Promise<StoredOrgSharedResourceRecord | null> {
  return (
    (await sql.one<StoredOrgSharedResourceRecord>(
      `SELECT ${SHARED_RESOURCE_COLUMNS} FROM org_shared_resources WHERE org_id = $1 AND id = $2`,
      [orgId, id]
    )) ?? null
  );
}

export async function getSharedAgentInstance(
  sql: SqlClient,
  teamOrgId: string,
  profileId: string
): Promise<StoredSharedAgentInstanceRecord | null> {
  return (
    (await sql.one<StoredSharedAgentInstanceRecord>(
      `SELECT ${SHARED_AGENT_COLUMNS} FROM shared_agent_instances WHERE team_org_id = $1 AND profile_id = $2`,
      [teamOrgId, profileId]
    )) ?? null
  );
}

export function publishOrgSharedResource(
  sql: SqlClient,
  record: StoredOrgSharedResourceRecord
): Promise<StoredOrgSharedResourceRecord> {
  return sql.transaction(async (tx) => {
    const parent = await getOrganizationRow(tx, record.orgId);

    if (!parent || parent.parent_org_id || parent.archived_at) {
      throw new Error("Publication requires an active root organization");
    }

    if (record.resourceKind === "agent") {
      const profile = await getProfileRow(tx, record.resourceId);

      if (
        !profile ||
        profile.org_id !== record.orgId ||
        profile.is_super ||
        profile.is_default
      ) {
        throw new Error("Agent source cannot be published");
      }
    }

    if (record.resourceKind === "skill") {
      const skill = await tx.one<SkillRow>(
        "SELECT * FROM skills WHERE id = $1",
        [record.resourceId]
      );

      if (!skill || skill.org_id !== record.orgId || !skill.enabled) {
        throw new Error("Skill source cannot be published");
      }
    }

    if (record.resourceKind === "tool") {
      const tool = await tx.one<ToolRow>("SELECT * FROM tools WHERE id = $1", [
        record.resourceId,
      ]);

      if (!tool || (tool.org_id && tool.org_id !== record.orgId)) {
        throw new Error("Tool source cannot be published");
      }
    }

    // Filesystem knowledge and configured models are validated by OrgService.
    await tx.run(
      `INSERT INTO org_shared_resources (id, org_id, resource_kind, resource_id, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6)
      ON CONFLICT (org_id, resource_kind, resource_id) DO NOTHING`,
      [
        record.id,
        record.orgId,
        record.resourceKind,
        record.resourceId,
        record.createdAt,
        record.updatedAt,
      ]
    );

    const published = await tx.one<StoredOrgSharedResourceRecord>(
      `SELECT ${SHARED_RESOURCE_COLUMNS} FROM org_shared_resources WHERE org_id = $1 AND resource_kind = $2 AND resource_id = $3`,
      [record.orgId, record.resourceKind, record.resourceId]
    );

    if (!published) {
      throw new Error("Publication was not saved");
    }

    return published;
  });
}

function insertSharedAgentInstance(
  tx: SqlClient,
  record: StoredSharedAgentInstanceRecord
): Promise<number> {
  return tx.run(
    `INSERT INTO shared_agent_instances (profile_id, team_org_id, source_org_id, source_profile_id, publication_id, created_at)
    VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      record.profileId,
      record.teamOrgId,
      record.sourceOrgId,
      record.sourceProfileId,
      record.publicationId,
      record.createdAt,
    ]
  );
}

export function createSharedAgentInstance(
  sql: SqlClient,
  teamOrgId: string,
  publicationId: string,
  profileId: string,
  createdAt: string
): Promise<StoredProfileRecord> {
  return sql.transaction(async (tx) => {
    // Locking the team serializes concurrent instantiations of one source.
    const team = await getOrganizationRow(tx, teamOrgId, true);

    const parent = team?.parent_org_id
      ? await getOrganizationRow(tx, team.parent_org_id)
      : null;

    if (
      !team ||
      team.archived_at ||
      team.setup_pending ||
      !parent ||
      parent.archived_at ||
      parent.setup_pending ||
      parent.parent_org_id
    ) {
      throw new Error("Shared agent requires an active team and parent");
    }

    const publication = await getOrgSharedResource(
      tx,
      parent.id,
      publicationId
    );

    const source =
      publication?.resourceKind === "agent"
        ? await getProfileRow(tx, publication.resourceId)
        : null;

    if (
      !(publication && source) ||
      source.org_id !== parent.id ||
      source.is_super ||
      source.is_default ||
      source.acp_agent ||
      source.acp_settings
    ) {
      throw new Error("Shared agent source is unavailable");
    }

    const existing = await tx.one<StoredSharedAgentInstanceRecord>(
      `SELECT ${SHARED_AGENT_COLUMNS} FROM shared_agent_instances WHERE team_org_id = $1 AND source_profile_id = $2`,
      [teamOrgId, source.id]
    );

    if (existing) {
      const profile = await getProfileRow(tx, existing.profileId);

      if (
        !profile ||
        profile.org_id !== teamOrgId ||
        existing.sourceOrgId !== parent.id
      ) {
        throw new Error("Shared agent instance has invalid ownership");
      }

      await tx.run(
        "UPDATE shared_agent_instances SET publication_id = $1 WHERE profile_id = $2 AND team_org_id = $3",
        [publicationId, profile.id, teamOrgId]
      );

      return toProfileRecord(profile);
    }

    if (await getProfileRow(tx, profileId)) {
      throw new Error("Shared agent profile ID already exists");
    }

    const profile: StoredProfileRecord = {
      ...toProfileRecord(source),
      automationsEnabled: true,
      createdAt,
      id: profileId,
      isDefault: false,
      isSuper: false,
      orgId: teamOrgId,
      skillsCuratorConsolidateEnabled: null,
      skillsPostTurnReview: null,
      skillsWriteApproval: null,
      updatedAt: createdAt,
    };

    await runUpsertProfile(tx, profile);
    await insertSharedAgentInstance(tx, {
      createdAt,
      profileId,
      publicationId,
      sourceOrgId: parent.id,
      sourceProfileId: source.id,
      teamOrgId,
    });

    return profile;
  });
}

export async function importSharedAgentReference(
  sql: SqlClient,
  record: StoredSharedAgentInstanceRecord
): Promise<void> {
  await sql.transaction(async (tx) => {
    const profile = await tx.one<ProfileRow>(
      "SELECT * FROM profiles WHERE id = $1 AND org_id = $2",
      [record.profileId, record.teamOrgId]
    );

    if (
      !profile ||
      profile.is_default ||
      profile.is_super ||
      (await getSharedAgentInstance(tx, record.teamOrgId, record.profileId))
    ) {
      throw new Error("Invalid imported shared agent profile");
    }

    await insertSharedAgentInstance(tx, record);
  });
}
