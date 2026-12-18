import type { ToolContext, ToolDefinition } from "@airin/core";
import { filterProfilesForChatAccess } from "@airin/core/profiles";
import { z } from "zod";
import type { AgentService } from "../services/agent-service";
import {
  DEFAULT_SUB_AGENT_TIMEOUT_MS,
  failSubAgentResult,
  MAX_SUB_AGENT_TIMEOUT_MS,
  type SubAgentRunResult,
} from "./sub-agent-shared";

export type SendToBotToolResult =
  | SubAgentRunResult
  | {
      error?: string;
      from: string;
      output: string;
      status: "error" | "ok";
      summary: string;
    };

export const SEND_TO_BOT_TOOL_NAME = "send_to_bot";

/** Bot HQ-style ping-pong cap across agent-to-agent hops. */
export const MAX_SEND_TO_BOT_DEPTH = 3;

const SendToBotInputSchema = z.object({
  bot_name: z.string().optional().catch(undefined),
  message: z.string().optional().catch(undefined),
  timeoutMs: z.number().optional().catch(undefined),
});

export function createSendToBotTool(
  agentService: AgentService
): ToolDefinition {
  return {
    description:
      "Agent-to-agent (A2A): send a task to another org agent by name and wait for their reply (they keep their tools). Call once per teammate; you may call several times to gather data, then answer the owner. Depth is capped to stop ping-pong.",
    name: SEND_TO_BOT_TOOL_NAME,
    parallelSafe: false,
    parameters: {
      additionalProperties: false,
      properties: {
        bot_name: {
          description:
            "Target agent name (exact, case-insensitive; unique prefix/contains also works).",
          type: "string",
        },
        message: {
          description:
            "Concrete ask for that agent (include sheet/period/context they need).",
          type: "string",
        },
        timeoutMs: {
          description:
            "Timeout in milliseconds. Defaults to 300000 (5 minutes).",
          type: "number",
        },
      },
      required: ["bot_name", "message"],
      type: "object",
    },
    async run(input, context) {
      return runSendToBotTool(
        SendToBotInputSchema.parse(input),
        context,
        agentService
      );
    },
  };
}

export async function runSendToBotTool(
  input: z.infer<typeof SendToBotInputSchema>,
  context: ToolContext,
  agentService: AgentService
): Promise<SendToBotToolResult> {
  const depth = context.agentDepth ?? 0;

  if (!Number.isInteger(depth) || depth < 0) {
    return failSubAgentResult("agentDepth must be a non-negative integer.");
  }

  if (depth >= MAX_SEND_TO_BOT_DEPTH) {
    return failSubAgentResult(
      `send_to_bot depth limit (${MAX_SEND_TO_BOT_DEPTH}) reached.`
    );
  }

  const orgId = context.orgId?.trim();
  const fromProfileId = context.profileId?.trim();

  if (!(orgId && fromProfileId)) {
    return failSubAgentResult("orgId and profileId are required.");
  }

  const botName = input.bot_name?.trim();
  const message = input.message?.trim();

  if (!(botName && message)) {
    return failSubAgentResult("bot_name and message are required.");
  }

  const { profiles: orgProfiles } = await agentService.listProfiles(orgId);

  // Only agents the human behind this turn may chat with are reachable.
  // Super Airin is never a target: its admin tools would run for whoever
  // asked, including a member (the same rule agent groups use).
  const profiles = filterProfilesForChatAccess(orgProfiles, {
    excludeSuperAirin: true,
    isPlatformAdmin: context.isPlatformAdmin,
    orgRole: context.orgRole,
    userId: context.userId,
  });

  const target = resolveBotByName(profiles, botName);

  if (!target) {
    const available = profiles
      .map((profile) => profile.name.trim())
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b))
      .join(", ");

    return failSubAgentResult(
      available
        ? `No agent named "${botName}" in this organization. Available: ${available}.`
        : `No agent named "${botName}" in this organization.`
    );
  }

  if (target.id === fromProfileId) {
    return failSubAgentResult("Cannot send_to_bot to yourself.");
  }

  const timeoutMs = clampTimeout(input.timeoutMs ?? null);

  const fromName =
    orgProfiles.find((profile) => profile.id === fromProfileId)?.name ??
    "another agent";

  const task = [
    `Message from teammate "${fromName}" via send_to_bot:`,
    message,
    "",
    "Reply with the answer for that teammate to use. Do not call send_to_bot unless another specialist is clearly needed.",
  ].join("\n");

  try {
    const result = await agentService.runSendToBotPrompt({
      agentDepth: depth + 1,
      clientOrigin: context.clientOrigin,
      orgId,
      orgRole: context.orgRole,
      profileId: target.id,
      sessionId: context.sessionId,
      task,
      timeoutMs,
      userId: context.userId,
    });

    if (result.error) {
      return {
        ...result,
        from: target.name,
        status: "error",
      };
    }

    return {
      from: target.name,
      output: result.output,
      status: "ok",
      summary: result.summary,
    };
  } catch (error) {
    return failSubAgentResult(
      error instanceof Error ? error.message : String(error)
    );
  }
}

function clampTimeout(value: number | null): number {
  if (value === null || !Number.isFinite(value)) {
    return DEFAULT_SUB_AGENT_TIMEOUT_MS;
  }

  return Math.min(Math.max(Math.floor(value), 1000), MAX_SUB_AGENT_TIMEOUT_MS);
}

/** Exact name first, then a single unique prefix / contains match. */
function resolveBotByName<T extends { id: string; name: string }>(
  profiles: T[],
  botName: string
): T | undefined {
  const needle = botName.trim().toLowerCase();

  if (!needle) {
    return undefined;
  }

  const exact = profiles.find(
    (profile) => profile.name.trim().toLowerCase() === needle
  );

  if (exact) {
    return exact;
  }

  const prefixed = profiles.filter((profile) =>
    profile.name.trim().toLowerCase().startsWith(needle)
  );

  if (prefixed.length === 1) {
    return prefixed[0];
  }

  const contained = profiles.filter((profile) =>
    profile.name.trim().toLowerCase().includes(needle)
  );

  return contained.length === 1 ? contained[0] : undefined;
}
