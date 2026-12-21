import type { SqlClient } from "@airin/core/sql";
import type { DatabaseAdapter } from "../../types";
import { notPorted } from "./not-ported";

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

export function createSkillMethods(_sql: SqlClient): SkillMethods {
  return notPorted<SkillMethods>([
    "assignSkillToProfile",
    "countPendingSkillProposals",
    "createSkillProposal",
    "createSkillSuggestion",
    "createSkillVersion",
    "deleteSkill",
    "getPendingSkillProposalForCreate",
    "getPendingSkillProposalForPatch",
    "getPendingSkillProposalForSkill",
    "getSkill",
    "getSkillByName",
    "getSkillBySourcePath",
    "getSkillProposal",
    "getSkillSuggestion",
    "getSkillUsage",
    "getSkillVersion",
    "incrementSkillUsage",
    "listSkillProposals",
    "listSkillSuggestions",
    "listSkillUsageForProfile",
    "listSkillVersions",
    "listSkills",
    "listSkillsForProfile",
    "markSkillSuggestionApplied",
    "reopenSkillProposal",
    "unassignSkillFromProfile",
    "updateSkillProposalStatus",
    "upsertSkill",
  ]);
}
