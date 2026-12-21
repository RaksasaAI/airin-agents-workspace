import type { SqlClient } from "@airin/core/sql";
import type { DatabaseAdapter } from "../../types";
import { notPorted } from "./not-ported";

export type ProfileMethods = Pick<
  DatabaseAdapter,
  | "assignMcpServerToProfile"
  | "assignToolToProfile"
  | "countProfileMcpAssignments"
  | "createProfileChangeEvent"
  | "createProfileIfAbsent"
  | "deleteComposioToolkit"
  | "deleteComposioUserConnection"
  | "deleteMcpServer"
  | "deleteProfile"
  | "deleteProfileAndPromoteDefault"
  | "deleteProfileForOrg"
  | "deleteTool"
  | "getComposioToolkit"
  | "getComposioToolkitBySlug"
  | "getComposioUserConnection"
  | "getComposioUserConnectionById"
  | "getDefaultProfileForOrg"
  | "getMcpServer"
  | "getMcpServerByName"
  | "getProfile"
  | "getProfileForOrg"
  | "getTool"
  | "getToolByName"
  | "getToolByNameForOrg"
  | "listComposioToolkitsForOrg"
  | "listComposioUserConnectionsForUser"
  | "listMcpServerProfileCounts"
  | "listMcpServers"
  | "listMcpServersForProfile"
  | "listProfileChangeEvents"
  | "listProfileComposioToolkits"
  | "listProfiles"
  | "listProfilesForMcpServer"
  | "listProfilesForOrg"
  | "listTools"
  | "listToolsForProfile"
  | "moveProfile"
  | "replaceProfileComposioToolkits"
  | "unassignMcpServerFromProfile"
  | "unassignToolFromProfile"
  | "upsertComposioToolkit"
  | "upsertComposioUserConnection"
  | "upsertMcpServer"
  | "upsertProfile"
  | "upsertTool"
>;

export function createProfileMethods(_sql: SqlClient): ProfileMethods {
  return notPorted<ProfileMethods>([
    "assignMcpServerToProfile",
    "assignToolToProfile",
    "countProfileMcpAssignments",
    "createProfileChangeEvent",
    "createProfileIfAbsent",
    "deleteComposioToolkit",
    "deleteComposioUserConnection",
    "deleteMcpServer",
    "deleteProfile",
    "deleteProfileAndPromoteDefault",
    "deleteProfileForOrg",
    "deleteTool",
    "getComposioToolkit",
    "getComposioToolkitBySlug",
    "getComposioUserConnection",
    "getComposioUserConnectionById",
    "getDefaultProfileForOrg",
    "getMcpServer",
    "getMcpServerByName",
    "getProfile",
    "getProfileForOrg",
    "getTool",
    "getToolByName",
    "getToolByNameForOrg",
    "listComposioToolkitsForOrg",
    "listComposioUserConnectionsForUser",
    "listMcpServerProfileCounts",
    "listMcpServers",
    "listMcpServersForProfile",
    "listProfileChangeEvents",
    "listProfileComposioToolkits",
    "listProfiles",
    "listProfilesForMcpServer",
    "listProfilesForOrg",
    "listTools",
    "listToolsForProfile",
    "moveProfile",
    "replaceProfileComposioToolkits",
    "unassignMcpServerFromProfile",
    "unassignToolFromProfile",
    "upsertComposioToolkit",
    "upsertComposioUserConnection",
    "upsertMcpServer",
    "upsertProfile",
    "upsertTool",
  ]);
}
