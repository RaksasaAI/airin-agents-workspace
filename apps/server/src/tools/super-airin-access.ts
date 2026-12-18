import type { ToolDefinition } from "@airin/core";
import { canAccessSuperAirinProfile } from "@airin/core/profiles";

/**
 * Super Airin's tools change what other agents may do (profiles, tools,
 * skills, install-wide settings). Chat already limits Super Airin to org
 * admins; this check runs again on every call, so a turn that reaches the
 * profile some other way (a delegated or unattended turn) cannot use them.
 */
export function requireSuperAirinCaller(tool: ToolDefinition): ToolDefinition {
  return {
    ...tool,
    async run(input, context) {
      if (
        !canAccessSuperAirinProfile({
          isPlatformAdmin: context.isPlatformAdmin,
          orgRole: context.orgRole,
        })
      ) {
        throw new Error(
          `${tool.name} is an Airin admin tool and needs an org admin or a platform admin.`
        );
      }

      return tool.run(input, context);
    },
  };
}
