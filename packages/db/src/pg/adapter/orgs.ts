import { LOCAL_CLIENT_USER_ID } from "@airin/core/local-auth";
import type { SqlClient } from "@airin/core/sql";
import type { DatabaseAdapter } from "../../types";
import { toOrganizationRecord } from "./mappers-2";
import { createOrgMemberMethods } from "./orgs-members";
import {
  createSharedAgentInstance,
  getOrgSharedResource,
  getSharedAgentInstance,
  importSharedAgentReference,
  listOrgSharedResources,
  publishOrgSharedResource,
} from "./orgs-shared";
import {
  getOrganizationRow,
  getOrgTeamCreationRow,
  SELECT_ORGANIZATIONS,
  upsertOrganizationRow,
} from "./orgs-sql";
import {
  beginOrgTeamCreation,
  completeOrgTeamCreation,
  deleteOrganizationCascade,
  tryMarkOrganizationArchived,
} from "./orgs-teams";
import type { OrganizationRow } from "./rows";

export type OrgMethods = Pick<
  DatabaseAdapter,
  | "abortOrgTeamCreation"
  | "beginOrgTeamCreation"
  | "completeOrgTeamCreation"
  | "countOrgMemoryProposals"
  | "createOrgInvite"
  | "createOrgMemoryProposal"
  | "createSharedAgentInstance"
  | "deleteOrgMember"
  | "deleteOrgSharedResource"
  | "deleteOrganization"
  | "getOrgInviteByTokenHash"
  | "getOrgMember"
  | "getOrgMemoryProposal"
  | "getOrgSharedResource"
  | "getOrgTeamCreation"
  | "getOrganizationById"
  | "getOrganizationBySlug"
  | "getOrganizationResourceCounts"
  | "getPendingOrgInvite"
  | "getPendingOrgMemoryProposalByBullet"
  | "getSharedAgentInstance"
  | "importSharedAgentReference"
  | "listOrgMembers"
  | "listOrgMemoryProposals"
  | "listOrgSharedResources"
  | "listOrganizations"
  | "listPendingOrgInvites"
  | "markOrgInviteAccepted"
  | "publishOrgSharedResource"
  | "releaseOrgInviteAcceptance"
  | "revokeOrgInvite"
  | "tryMarkOrganizationArchived"
  | "updateOrgMemberRole"
  | "updateOrgMemoryProposalStatus"
  | "upsertOrgMember"
  | "upsertOrganization"
>;

export function createOrgMethods(sql: SqlClient): OrgMethods {
  return {
    ...createOrgMemberMethods(sql),

    abortOrgTeamCreation(parentOrgId, requestId, teamOrgId) {
      return deleteOrganizationCascade(sql, teamOrgId, {
        parentOrgId,
        requestId,
      });
    },

    beginOrgTeamCreation(input) {
      return beginOrgTeamCreation(sql, input);
    },

    completeOrgTeamCreation(parentOrgId, requestId, teamOrgId, completedAt) {
      return completeOrgTeamCreation(
        sql,
        parentOrgId,
        requestId,
        teamOrgId,
        completedAt
      );
    },

    createSharedAgentInstance(teamOrgId, publicationId, profileId, createdAt) {
      return createSharedAgentInstance(
        sql,
        teamOrgId,
        publicationId,
        profileId,
        createdAt
      );
    },

    deleteOrganization(id) {
      return deleteOrganizationCascade(sql, id);
    },

    async deleteOrgSharedResource(orgId, id) {
      return (
        (await sql.run(
          "DELETE FROM org_shared_resources WHERE org_id = $1 AND id = $2",
          [orgId, id]
        )) > 0
      );
    },

    async getOrganizationById(id) {
      const row = await getOrganizationRow(sql, id);

      return row ? toOrganizationRecord(row) : null;
    },

    async getOrganizationBySlug(slug) {
      const row = await sql.one<OrganizationRow>(
        `${SELECT_ORGANIZATIONS} WHERE slug = $1 LIMIT 1`,
        [slug]
      );

      return row ? toOrganizationRecord(row) : null;
    },

    async getOrganizationResourceCounts(orgId) {
      const counts = await sql.one<{
        agents: number;
        members: number;
        skills: number;
        tools: number;
      }>(
        `SELECT
          (SELECT COUNT(*) FROM profiles p WHERE p.org_id = o.id
            AND p.is_default = 0 AND p.is_super = 0
            AND NOT EXISTS (SELECT 1 FROM shared_agent_instances s WHERE s.profile_id = p.id)) AS agents,
          (SELECT COUNT(*) FROM org_members m JOIN users u ON u.id = m.user_id
            WHERE m.org_id = o.id AND m.user_id != $1) AS members,
          (SELECT COUNT(*) FROM skills s WHERE s.org_id = o.id) AS skills,
          (SELECT COUNT(*) FROM tools t WHERE t.org_id = o.id) AS tools
        FROM organizations o WHERE o.id = $2`,
        [LOCAL_CLIENT_USER_ID, orgId]
      );

      return counts ?? null;
    },

    getOrgSharedResource(orgId, id) {
      return getOrgSharedResource(sql, orgId, id);
    },

    async getOrgTeamCreation(parentOrgId, requestId) {
      return (await getOrgTeamCreationRow(sql, parentOrgId, requestId)) ?? null;
    },

    getSharedAgentInstance(teamOrgId, profileId) {
      return getSharedAgentInstance(sql, teamOrgId, profileId);
    },

    importSharedAgentReference(record) {
      return importSharedAgentReference(sql, record);
    },

    async listOrganizations() {
      const rows = await sql.many<OrganizationRow>(
        `${SELECT_ORGANIZATIONS} ORDER BY name ASC`
      );

      return rows.map((row) => toOrganizationRecord(row));
    },

    listOrgSharedResources(orgId) {
      return listOrgSharedResources(sql, orgId);
    },

    publishOrgSharedResource(record) {
      return publishOrgSharedResource(sql, record);
    },

    tryMarkOrganizationArchived(orgId, archivedAt) {
      return tryMarkOrganizationArchived(sql, orgId, archivedAt);
    },

    async upsertOrganization(record) {
      await sql.transaction((tx) => upsertOrganizationRow(tx, record));
    },
  };
}
