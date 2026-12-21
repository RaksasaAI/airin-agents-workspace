import type { SqlClient } from "@airin/core/sql";
import type { DatabaseAdapter } from "../../types";
import { createSkillProposalMethods } from "./skills-proposals";
import { createSkillRecordMethods } from "./skills-records";

export type SkillMethods = Pick<
  DatabaseAdapter,
  | "assignSkillToProfile"
  | "countPendingSkillProposals"
  | "createSkillProposal"
  | "createSkillSuggestion"
  | "createSkillVersion"
  | "deleteSkill"
  | "getPendingSkillProposalForCreate"
  | "getPendingSkillProposalForPatch"
  | "getPendingSkillProposalForSkill"
  | "getSkill"
  | "getSkillByName"
  | "getSkillBySourcePath"
  | "getSkillProposal"
  | "getSkillSuggestion"
  | "getSkillUsage"
  | "getSkillVersion"
  | "incrementSkillUsage"
  | "listSkillProposals"
  | "listSkillSuggestions"
  | "listSkillUsageForProfile"
  | "listSkillVersions"
  | "listSkills"
  | "listSkillsForProfile"
  | "markSkillSuggestionApplied"
  | "reopenSkillProposal"
  | "unassignSkillFromProfile"
  | "updateSkillProposalStatus"
  | "upsertSkill"
>;

export function createSkillMethods(sql: SqlClient): SkillMethods {
  return {
    ...createSkillRecordMethods(sql),
    ...createSkillProposalMethods(sql),
  };
}
