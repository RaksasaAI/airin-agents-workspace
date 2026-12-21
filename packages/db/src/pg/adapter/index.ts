import type { SqlClient } from "@airin/core/sql";
import type { DatabaseAdapter } from "../../types";
import { createAuthMethods } from "./auth";
import { createAutomationMethods } from "./automations";
import { createOrgMethods } from "./orgs";
import { createProfileMethods } from "./profiles";
import { createSessionMethods } from "./sessions";
import { createSkillMethods } from "./skills";
import { createUsageAndPluginMethods } from "./usage";

/**
 * The Postgres DatabaseAdapter, assembled from one factory per domain. Each
 * factory owns its SQL; they share only the row types and mappers.
 */
export function createPostgresAdapter(sql: SqlClient): DatabaseAdapter {
  return {
    ...createOrgMethods(sql),
    ...createAuthMethods(sql),
    ...createSessionMethods(sql),
    ...createProfileMethods(sql),
    ...createSkillMethods(sql),
    ...createUsageAndPluginMethods(sql),
    ...createAutomationMethods(sql),
  };
}
