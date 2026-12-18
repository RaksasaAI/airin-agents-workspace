import path from "node:path";
import { AirinApiError, resolveProfileOrgBooleanOverride } from "@airin/core";
import type { DatabaseAdapter } from "@airin/db";

/**
 * Whether writes to a profile's skills are staged for admin review instead of
 * applying immediately. The org default is off, so a member's writes land
 * directly. Code loading also checks this switch, then verifies each code
 * file against an approved proposal so older writes are not auto-approved.
 *
 * Lives apart from the proposal service so `SkillsService` can read it while
 * deciding which skill tools to load, without a module cycle.
 */
export async function isSkillWriteApprovalRequired(
  database: DatabaseAdapter,
  orgId: string,
  profileId: string
): Promise<boolean> {
  const org = await database.getOrganizationById(orgId);

  if (!org) {
    throw new AirinApiError("Organization not found.", 404);
  }

  const profile = await database.getProfileForOrg(profileId, orgId);

  if (!profile) {
    throw new AirinApiError("Profile not found.", 404);
  }

  return resolveProfileOrgBooleanOverride(
    profile.skillsWriteApproval ?? null,
    org.skillsWriteApproval ?? false
  );
}

/** Source, script and binary types a skill runner, bash or an interpreter runs. */
const SKILL_CODE_EXTENSION =
  /\.(?:py|pyw|pyz|pyc|pyo|js|mjs|cjs|ts|mts|cts|jsx|tsx|sh|bash|zsh|fish|ksh|rb|pl|pm|php|lua|ps1|psm1|bat|cmd|r|go|rs|java|jar|kt|kts|swift|c|cc|cpp|cs|scala|groovy|tcl|awk|ex|exs|jl|dart|nim|zig|wasm|so|dylib|dll|exe|node)$/i;

/** Whether a skill file name is a code type. */
export function isSkillCodePath(relativePath: string): boolean {
  return SKILL_CODE_EXTENSION.test(relativePath);
}

/**
 * Whether a skill file needs an approved review before the skill loads: a
 * code type by name, a `#!` script, or a file with an execute bit, since bash
 * can run any of them. Files a run leaves behind (markers, output) are data.
 */
export function isSkillCodeFile(
  relativePath: string,
  bytes: Uint8Array,
  mode: number
): boolean {
  const executable = [0o100, 0o10, 0o1].some(
    (bit) => Math.floor(mode / bit) % 2 === 1
  );

  return (
    isSkillCodePath(relativePath) ||
    // Its "main" can name a file of any type, which Node then runs.
    path.basename(relativePath) === "package.json" ||
    executable ||
    (bytes[0] === 0x23 && bytes[1] === 0x21)
  );
}
