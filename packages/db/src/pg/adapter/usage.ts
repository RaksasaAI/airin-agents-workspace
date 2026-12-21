import type { SqlClient } from "@airin/core/sql";
import type { DatabaseAdapter } from "../../types";
import { notPorted } from "./not-ported";

export type UsageAndPluginMethods = Pick<
  DatabaseAdapter,
  | "checkHealth"
  | "compareAndSetOrgPluginState"
  | "createAuditEvent"
  | "createEventWaitlistEntry"
  | "createRegressionCase"
  | "createRegressionCaseRun"
  | "createWaitlistEntry"
  | "deleteManagedSecret"
  | "deleteOrgPlugin"
  | "deletePluginRelease"
  | "getBillingSubscription"
  | "getLlmUsageStats"
  | "getManagedSecret"
  | "getOrgPlugin"
  | "getPlatformBillingSettings"
  | "getPluginRelease"
  | "getRegressionCase"
  | "getRegressionCaseRun"
  | "getWorkspaceSettings"
  | "incrementLlmTurnUsage"
  | "incrementLlmUsageDailyStats"
  | "incrementLlmUsageStats"
  | "incrementLlmUsageStatsByActor"
  | "incrementLlmUsageStatsByModel"
  | "listAuditEvents"
  | "listEventWaitlistEntries"
  | "listLlmTurnUsage"
  | "listLlmUsageDailyStats"
  | "listLlmUsageStatsByActor"
  | "listLlmUsageStatsByModel"
  | "listManagedSecrets"
  | "listOrgPlugins"
  | "listPluginReleases"
  | "listRegressionCasesForProfile"
  | "listWaitlistEntries"
  | "publishOrgPluginRelease"
  | "putManagedSecret"
  | "releaseMonthlyLlmQuota"
  | "replaceManagedSecrets"
  | "setRegressionCaseRunVerdict"
  | "tryReserveMonthlyLlmQuota"
  | "upsertBillingSubscription"
  | "upsertPlatformBillingSettings"
  | "upsertPluginRelease"
  | "upsertWorkspaceSettings"
>;

export function createUsageAndPluginMethods(
  _sql: SqlClient
): UsageAndPluginMethods {
  return notPorted<UsageAndPluginMethods>([
    "checkHealth",
    "compareAndSetOrgPluginState",
    "createAuditEvent",
    "createEventWaitlistEntry",
    "createRegressionCase",
    "createRegressionCaseRun",
    "createWaitlistEntry",
    "deleteManagedSecret",
    "deleteOrgPlugin",
    "deletePluginRelease",
    "getBillingSubscription",
    "getLlmUsageStats",
    "getManagedSecret",
    "getOrgPlugin",
    "getPlatformBillingSettings",
    "getPluginRelease",
    "getRegressionCase",
    "getRegressionCaseRun",
    "getWorkspaceSettings",
    "incrementLlmTurnUsage",
    "incrementLlmUsageDailyStats",
    "incrementLlmUsageStats",
    "incrementLlmUsageStatsByActor",
    "incrementLlmUsageStatsByModel",
    "listAuditEvents",
    "listEventWaitlistEntries",
    "listLlmTurnUsage",
    "listLlmUsageDailyStats",
    "listLlmUsageStatsByActor",
    "listLlmUsageStatsByModel",
    "listManagedSecrets",
    "listOrgPlugins",
    "listPluginReleases",
    "listRegressionCasesForProfile",
    "listWaitlistEntries",
    "publishOrgPluginRelease",
    "putManagedSecret",
    "releaseMonthlyLlmQuota",
    "replaceManagedSecrets",
    "setRegressionCaseRunVerdict",
    "tryReserveMonthlyLlmQuota",
    "upsertBillingSubscription",
    "upsertPlatformBillingSettings",
    "upsertPluginRelease",
    "upsertWorkspaceSettings",
  ]);
}
