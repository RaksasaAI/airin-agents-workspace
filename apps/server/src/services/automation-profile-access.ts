import { AirinApiError } from "@airin/core";
import {
  canAccessSuperAirinProfile,
  canChatWithProfile,
} from "@airin/core/profiles";
import { BUILTIN_TOOL_IDS } from "@airin/core/tools/protected";
import type { DatabaseAdapter } from "@airin/db";

/**
 * Caller role context used to gate access to admin-only profiles (e.g. Super
 * Airin). `userId` is the person saving, whose Composio sign-ins runs use.
 */
export type ProfileAccess = Parameters<typeof canAccessSuperAirinProfile>[0] & {
  userId?: string | null;
};

/**
 * A run's transcript shows what the agent knows, so a member may not
 * automate, run or read another member's private agent. Admins may.
 */
function assertCanAutomatePrivateAgent(
  profile: {
    isSuper: boolean;
    ownerUserId?: string | null;
    sharedWithTeam?: boolean;
  },
  access?: ProfileAccess
): void {
  // No access means the runner itself (a scheduled run), not a person.
  if (!access || access.isPlatformAdmin || access.orgRole === "admin") {
    return;
  }

  if (
    !canChatWithProfile(profile, {
      orgRole: access.orgRole,
      userId: access.userId ?? undefined,
    })
  ) {
    throw new AirinApiError("This agent is private.", 403);
  }
}

/** Automation turns may use the email tool, so only an admin may write, run or read one on a profile that has it. */
export async function assertCanAutomateMailbox(
  db: DatabaseAdapter,
  profileId: string,
  access?: ProfileAccess
): Promise<void> {
  if (access?.isPlatformAdmin || access?.orgRole === "admin") {
    return;
  }

  const profile = await db.getProfile(profileId);

  if (profile) {
    assertCanAutomatePrivateAgent(profile, access);
  }

  const tools = await db.listToolsForProfile(profileId);

  if (tools.some((tool) => tool.id === BUILTIN_TOOL_IDS.email)) {
    throw new AirinApiError(
      "Only org admins can automate an agent that has the email tool.",
      403
    );
  }
}

export async function resolveProfileId(
  db: DatabaseAdapter,
  orgId: string,
  profileId?: string,
  access?: ProfileAccess
): Promise<string> {
  const trimmed = profileId?.trim();

  if (trimmed) {
    const profile = await db.getProfileForOrg(trimmed, orgId);

    if (profile) {
      if (profile.isSuper && !canAccessSuperAirinProfile(access ?? {})) {
        throw new AirinApiError("Airin is only available to org admins.", 403);
      }

      assertCanAutomatePrivateAgent(profile, access);

      return profile.id;
    }

    throw new Error("Profile not found.");
  }

  const defaultProfile = await db.getDefaultProfileForOrg(orgId);

  if (!defaultProfile) {
    throw new Error("No default profile exists for this organization.");
  }

  return defaultProfile.id;
}
