import type { SqlClient } from "@airin/core/sql";
import type { DatabaseAdapter } from "../../types";
import { notPorted } from "./not-ported";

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

export function createOrgMethods(_sql: SqlClient): OrgMethods {
  return notPorted<OrgMethods>([
    "abortOrgTeamCreation",
    "beginOrgTeamCreation",
    "completeOrgTeamCreation",
    "countOrgMemoryProposals",
    "createOrgInvite",
    "createOrgMemoryProposal",
    "createSharedAgentInstance",
    "deleteOrgMember",
    "deleteOrgSharedResource",
    "deleteOrganization",
    "getOrgInviteByTokenHash",
    "getOrgMember",
    "getOrgMemoryProposal",
    "getOrgSharedResource",
    "getOrgTeamCreation",
    "getOrganizationById",
    "getOrganizationBySlug",
    "getOrganizationResourceCounts",
    "getPendingOrgInvite",
    "getPendingOrgMemoryProposalByBullet",
    "getSharedAgentInstance",
    "importSharedAgentReference",
    "listOrgMembers",
    "listOrgMemoryProposals",
    "listOrgSharedResources",
    "listOrganizations",
    "listPendingOrgInvites",
    "markOrgInviteAccepted",
    "publishOrgSharedResource",
    "releaseOrgInviteAcceptance",
    "revokeOrgInvite",
    "tryMarkOrganizationArchived",
    "updateOrgMemberRole",
    "updateOrgMemoryProposalStatus",
    "upsertOrgMember",
    "upsertOrganization",
  ]);
}
