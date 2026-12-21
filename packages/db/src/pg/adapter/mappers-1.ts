import type {
  AcpAgentConfig,
  AgentQuestionnaire,
  ChatMessage,
} from "@airin/core";
import {
  decryptCredential,
  encryptCredential,
  getUserMessageText,
} from "@airin/core";
import { isThinkingEffort } from "@airin/core/thinking-effort";
import type {
  StoredAttachmentRecord,
  StoredAutomationRecord,
  StoredAutomationRunRecord,
  StoredLlmUsageActorStatsRecord,
  StoredLlmUsageDailyStatsRecord,
  StoredLlmUsageModelStatsRecord,
  StoredLlmUsageStatsRecord,
  StoredMcpServerRecord,
  StoredOrgPluginRecord,
  StoredPluginReleaseRecord,
  StoredProfileRecord,
  StoredSessionMessageRecord,
  StoredSessionRecord,
  StoredSessionSummaryRecord,
  StoredSkillRecord,
  StoredSkillUsageRecord,
  StoredToolRecord,
  StoredWorkflowRecord,
  StoredWorkflowRunRecord,
  StoredWorkflowRunStepRecord,
} from "../../types";
import { parseJson } from "./mappers-3";
import type {
  AttachmentRow,
  AutomationRow,
  AutomationRunRow,
  LlmUsageActorStatsRow,
  LlmUsageDailyStatsRow,
  LlmUsageModelStatsRow,
  LlmUsageStatsRow,
  McpServerRow,
  OrgPluginRow,
  PluginReleaseRow,
  ProfileRow,
  SessionMessageRow,
  SessionRow,
  SessionSummaryRow,
  SkillRow,
  SkillUsageRow,
  ToolRow,
  WorkflowRow,
  WorkflowRunRow,
  WorkflowRunStepRow,
} from "./rows";

export const INTERRUPTED_RUN_ERROR =
  "Interrupted: the server process running this exited before it finished.";

/** How long claim rows block replays before prune (also caps table growth). */
export const NOTIFICATION_WEBHOOK_DELIVERY_RETENTION_MS =
  7 * 24 * 60 * 60 * 1000;

export function toAutomationRecord(row: AutomationRow): StoredAutomationRecord {
  return {
    createdAt: row.created_at,
    definition: parseJson(row.definition),
    enabled: row.enabled !== 0,
    id: row.id,
    name: row.name,
    orgId: row.org_id ?? null,
    profileId: row.profile_id,
    updatedAt: row.updated_at,
    version: row.version,
  };
}

export function toAutomationRunRecord(
  row: AutomationRunRow
): StoredAutomationRunRecord {
  return {
    automationId: row.automation_id,
    completedAt: row.completed_at,
    deliveryError: row.delivery_error,
    deliveryStatus: row.delivery_status,
    error: row.error,
    id: row.id,
    output: row.output,
    // SAFETY: The adapter writes this row value through its typed contract.
    progress: row.progress
      ? (parseJson(row.progress) as StoredAutomationRunRecord["progress"])
      : undefined,
    source: row.source === "webhook" ? "webhook" : null,
    startedAt: row.started_at,
    // SAFETY: The adapter writes this row value through its typed contract.
    status: row.status as StoredAutomationRunRecord["status"],
  };
}

export function toWorkflowRecord(row: WorkflowRow): StoredWorkflowRecord {
  return {
    createdAt: row.created_at,
    definition: parseJson(row.definition),
    enabled: row.enabled !== 0,
    id: row.id,
    name: row.name,
    orgId: row.org_id ?? null,
    profileId: row.profile_id,
    updatedAt: row.updated_at,
    version: row.version,
  };
}

export function toWorkflowRunRecord(
  row: WorkflowRunRow
): StoredWorkflowRunRecord {
  return {
    completedAt: row.completed_at,
    error: row.error,
    id: row.id,
    input: row.input,
    output: row.output,
    startedAt: row.started_at,
    // SAFETY: The adapter writes this row value through its typed contract.
    status: row.status as StoredWorkflowRunRecord["status"],
    workflowId: row.workflow_id,
  };
}

export function toWorkflowRunStepRecord(
  row: WorkflowRunStepRow
): StoredWorkflowRunStepRecord {
  return {
    completedAt: row.completed_at,
    error: row.error,
    id: row.id,
    input: row.input,
    kind: row.kind,
    output: row.output,
    position: row.position,
    runId: row.run_id,
    startedAt: row.started_at,
    status: row.status,
    stepId: row.step_id,
  };
}

export function toProfileRecord(row: ProfileRow): StoredProfileRecord {
  return {
    acpAgent:
      // SAFETY: The adapter writes this column only through JSON.stringify(AcpAgentConfig).
      row.acp_agent == null
        ? null
        : (JSON.parse(row.acp_agent) as AcpAgentConfig),
    acpSettings:
      // SAFETY: The adapter writes this column only through JSON.stringify(Record<string, string>).
      row.acp_settings == null
        ? null
        : (JSON.parse(row.acp_settings) as Record<string, string>),
    automationsEnabled: row.automations_enabled !== 0,
    createdAt: row.created_at,
    groupsEnabled: row.groups_enabled !== 0,
    id: row.id,
    isDefault: row.is_default !== 0,
    isSuper: row.is_super !== 0,
    model: row.model,
    name: row.name,
    orgId: row.org_id ?? null,
    ownerUserId: row.owner_user_id ?? null,
    sharedWithTeam: row.shared_with_team !== 0,
    skillsCuratorConsolidateEnabled:
      row.skills_curator_consolidate_enabled == null
        ? null
        : row.skills_curator_consolidate_enabled !== 0,
    skillsPostTurnReview:
      row.skills_post_turn_review == null
        ? null
        : row.skills_post_turn_review !== 0,
    skillsWriteApproval:
      row.skills_write_approval == null
        ? null
        : row.skills_write_approval !== 0,
    systemPrompt: row.system_prompt,
    thinkingEffort:
      // SAFETY: The adapter writes this row value through its typed contract.
      row.thinking_effort as StoredProfileRecord["thinkingEffort"],
    thinkingEnabled:
      row.thinking_enabled == null ? null : row.thinking_enabled !== 0,
    updatedAt: row.updated_at,
  };
}

export function toSkillRecord(row: SkillRow): StoredSkillRecord {
  return {
    createdAt: row.created_at,
    createdBy: normalizeSkillCreatedBy(row.created_by),
    description: row.description,
    disableModelInvocation: row.disable_model_invocation !== 0,
    enabled: row.enabled !== 0,
    hasTool: row.has_tool !== 0,
    id: row.id,
    name: row.name,
    orgId: row.org_id ?? null,
    pluginId: row.plugin_id ?? null,
    pluginKey: row.plugin_key ?? null,
    sourcePath: row.source_path,
    updatedAt: row.updated_at,
  };
}

export function toSkillUsageRecord(row: SkillUsageRow): StoredSkillUsageRecord {
  return {
    createdAt: row.created_at,
    lastPatchedAt: row.last_patched_at,
    lastUsedAt: row.last_used_at,
    lastViewedAt: row.last_viewed_at,
    orgId: row.org_id,
    patchCount: row.patch_count,
    profileId: row.profile_id,
    skillId: row.skill_id,
    updatedAt: row.updated_at,
    useCount: row.use_count,
    viewCount: row.view_count,
  };
}

export function normalizeSkillCreatedBy(
  value: string
): StoredSkillRecord["createdBy"] {
  if (value === "agent" || value === "human") {
    return value;
  }

  return "bundled";
}

/**
 * MCP config holds headers, env and OAuth tokens, so it is stored encrypted.
 * Rows saved before encryption stay readable until the next save.
 */
export const ENCRYPTED_MCP_CONFIG_PREFIX = "enc:";

export function mcpConfigScope(serverId: string): string {
  return `mcp-server:${serverId}`;
}

export async function encryptMcpConfig(
  serverId: string,
  config: StoredMcpServerRecord["config"]
): Promise<string> {
  return `${ENCRYPTED_MCP_CONFIG_PREFIX}${await encryptCredential(
    mcpConfigScope(serverId),
    JSON.stringify(config ?? {})
  )}`;
}

async function decryptMcpConfig(row: McpServerRow): Promise<JsonValue> {
  if (!row.config.startsWith(ENCRYPTED_MCP_CONFIG_PREFIX)) {
    return parseJson(row.config);
  }

  return parseJson(
    await decryptCredential(
      mcpConfigScope(row.id),
      row.config.slice(ENCRYPTED_MCP_CONFIG_PREFIX.length)
    )
  );
}

export async function toMcpServerRecord(
  row: McpServerRow
): Promise<StoredMcpServerRecord> {
  return {
    // SAFETY: The adapter writes this row value through its typed contract.
    cachedTools: JSON.parse(
      row.cached_tools
    ) as StoredMcpServerRecord["cachedTools"],
    config: await decryptMcpConfig(row),
    createdAt: row.created_at,
    enabled: row.enabled !== 0,
    id: row.id,
    lastError: row.last_error,
    name: row.name,
    orgId: row.org_id ?? null,
    // SAFETY: The adapter writes this row value through its typed contract.
    status: row.status as StoredMcpServerRecord["status"],
    // SAFETY: The adapter writes this row value through its typed contract.
    transport: row.transport as StoredMcpServerRecord["transport"],
    updatedAt: row.updated_at,
  };
}

export function toToolRecord(row: ToolRow): StoredToolRecord {
  return {
    createdAt: row.created_at,
    description: row.description,
    handlerConfig: parseJson(row.handler_config),
    handlerType: row.handler_type,
    id: row.id,
    name: row.name,
    orgId: row.org_id ?? null,
    pluginId: row.plugin_id ?? null,
    pluginKey: row.plugin_key ?? null,
    updatedAt: row.updated_at,
  };
}

export function toPluginReleaseRecord(
  row: PluginReleaseRow
): StoredPluginReleaseRecord {
  return {
    createdAt: row.created_at,
    digest: row.digest ?? "",
    // SAFETY: The adapter writes this row value through its typed contract.
    manifest: JSON.parse(row.manifest) as StoredPluginReleaseRecord["manifest"],
    pluginId: row.plugin_id,
    source: row.source ?? "legacy",
    version: row.version,
  };
}

export function toOrgPluginRecord(row: OrgPluginRow): StoredOrgPluginRecord {
  return {
    createdAt: row.created_at,
    databaseGeneration: row.database_generation,
    lastLifecycleError: row.last_lifecycle_error,
    lifecycleState:
      // SAFETY: The adapter writes this row value through its typed contract.
      row.lifecycle_state as StoredOrgPluginRecord["lifecycleState"],
    orgId: row.org_id,
    pendingOperation: row.pending_operation,
    pluginId: row.plugin_id,
    revision: row.revision,
    selectedVersion: row.selected_version,
    updatedAt: row.updated_at,
  };
}

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

export type JsonRecord = Record<string, JsonValue>;

export function isJsonRecord<Value>(value: Value): value is Value & JsonRecord {
  return value instanceof Object && !Array.isArray(value);
}

export function isJsonString(value: unknown): value is string {
  return Object.prototype.toString.call(value) === "[object String]";
}

export function isAgentTodo(
  value: unknown
): value is StoredSessionRecord["agentTodos"][number] {
  if (!isJsonRecord(value)) {
    return false;
  }

  return (
    "id" in value &&
    isJsonString(value.id) &&
    "content" in value &&
    isJsonString(value.content) &&
    "status" in value &&
    (value.status === "pending" ||
      value.status === "in_progress" ||
      value.status === "completed" ||
      value.status === "cancelled")
  );
}

export function isAgentQuestionChoice(
  value: unknown
): value is AgentQuestionnaire["questions"][number]["choices"][number] {
  return (
    isJsonRecord(value) &&
    "id" in value &&
    isJsonString(value.id) &&
    "label" in value &&
    isJsonString(value.label)
  );
}

export function isAgentQuestion(
  value: unknown
): value is AgentQuestionnaire["questions"][number] {
  return (
    isJsonRecord(value) &&
    "id" in value &&
    isJsonString(value.id) &&
    "prompt" in value &&
    isJsonString(value.prompt) &&
    "allowCustomAnswer" in value &&
    (value.allowCustomAnswer === true || value.allowCustomAnswer === false) &&
    "choices" in value &&
    Array.isArray(value.choices) &&
    value.choices.every(isAgentQuestionChoice) &&
    (!("placeholder" in value) ||
      value.placeholder === undefined ||
      isJsonString(value.placeholder))
  );
}

export function parseAgentTodos(
  raw: string | null | undefined
): StoredSessionRecord["agentTodos"] {
  if (!raw || raw.trim() === "") {
    return [];
  }

  try {
    const parsed: unknown = JSON.parse(raw);

    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter(isAgentTodo);
  } catch {
    return [];
  }
}

export function parseAgentQuestionnaire(
  raw: string | null | undefined
): AgentQuestionnaire | null {
  if (!raw || raw.trim() === "") {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(raw);

    if (!isJsonRecord(parsed)) {
      return null;
    }

    const questions = parsed.questions;

    if (
      !(
        isJsonString(parsed.id) &&
        isJsonString(parsed.title) &&
        Array.isArray(questions)
      )
    ) {
      return null;
    }

    const validQuestions = questions.filter((question) =>
      isAgentQuestion(question)
    );

    if (validQuestions.length !== questions.length) {
      return null;
    }

    return {
      id: parsed.id,
      questions: validQuestions,
      title: parsed.title,
    };
  } catch {
    return null;
  }
}

export function parseThinkingEffort(value: string | null | undefined) {
  return isThinkingEffort(value) ? value : null;
}

export function toSessionRecord(row: SessionRow): StoredSessionRecord {
  return {
    agentQuestionnaire: parseAgentQuestionnaire(row.agent_questionnaire),
    agentTodos: parseAgentTodos(row.agent_todos),
    branchMessageIndex: row.branch_message_index,
    channel: row.channel,
    closedAt: row.closed_at ?? null,
    codingWorkspaceRoot: row.coding_workspace_root ?? null,
    createdAt: row.created_at,
    id: row.id,
    model: row.model ?? null,
    parentSessionId: row.parent_session_id,
    pinned: row.pinned === 1,
    profileId: row.profile_id,
    thinkingEffort: parseThinkingEffort(row.thinking_effort),
    title: row.title ?? null,
    userId: row.user_id ?? null,
  };
}

export function toSessionMessageRecord(
  row: SessionMessageRow
): StoredSessionMessageRecord {
  return {
    createdAt: row.created_at,
    id: row.id,
    payload: parseJson(row.payload),
    seq: row.seq,
    sessionId: row.session_id,
  };
}

export function toAttachmentRecord(row: AttachmentRow): StoredAttachmentRecord {
  return {
    channel: row.channel,
    createdAt: row.created_at,
    ephemeral: row.ephemeral === 1,
    filename: row.filename,
    id: row.id,
    // SAFETY: The adapter writes this row value through its typed contract.
    kind: row.kind as StoredAttachmentRecord["kind"],
    mediaType: row.media_type,
    orgId: row.org_id,
    profileId: row.profile_id,
    sessionId: row.session_id,
    sizeBytes: row.size_bytes,
    storagePath: row.storage_path,
  };
}

/** A LIKE pattern that matches `text` anywhere, with its wildcards taken literally. */
export function likeContains(text: string): string {
  return `%${text.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}

export function previewFromFirstUserPayload(
  payloadJson: string | null
): string | null {
  if (!payloadJson) {
    return null;
  }

  try {
    // SAFETY: The adapter writes this row value through its typed contract.
    const message = parseJson(payloadJson) as ChatMessage;

    if (message.role !== "user") {
      return null;
    }

    const text = getUserMessageText(message.content).trim();

    return text || (Array.isArray(message.content) ? "[image]" : null);
  } catch {
    return null;
  }
}

export function toSessionSummaryRecord(
  row: SessionSummaryRow
): StoredSessionSummaryRecord {
  return {
    branchMessageIndex: row.branch_message_index,
    channel: row.channel,
    createdAt: row.created_at,
    id: row.id,
    messageCount: row.message_count,
    parentSessionId: row.parent_session_id,
    pinned: row.pinned === 1,
    position: row.position,
    preview: previewFromFirstUserPayload(row.first_user_payload),
    profileId: row.profile_id,
    sortPosition: row.sort_position,
    title: row.title ?? null,
    updatedAt: row.updated_at,
  };
}

export function toLlmUsageStatsRecord(
  row: LlmUsageStatsRow
): StoredLlmUsageStatsRecord {
  return {
    estimatedCostUsd: row.estimated_cost_usd,
    id: row.id,
    inputTokens: row.input_tokens,
    orgId: row.org_id,
    outputTokens: row.output_tokens,
    requestCount: row.request_count,
    trackedSince: row.tracked_since,
    updatedAt: row.updated_at,
  };
}

export function toLlmUsageActorStatsRecord(
  row: LlmUsageActorStatsRow
): StoredLlmUsageActorStatsRecord {
  return {
    estimatedCostUsd: row.estimated_cost_usd,
    inputTokens: row.input_tokens,
    orgId: row.org_id,
    outputTokens: row.output_tokens,
    profileId: row.profile_id || null,
    requestCount: row.request_count,
    trackedSince: row.tracked_since,
    updatedAt: row.updated_at,
    userId: row.user_id || null,
  };
}

export function toLlmUsageDailyStatsRecord(
  row: LlmUsageDailyStatsRow
): StoredLlmUsageDailyStatsRecord {
  return {
    day: row.day,
    estimatedCostUsd: row.estimated_cost_usd,
    inputTokens: row.input_tokens,
    modelId: row.model_id,
    orgId: row.org_id,
    outputTokens: row.output_tokens,
    provider: row.provider,
    requestCount: row.request_count,
  };
}

export function toLlmUsageModelStatsRecord(
  row: LlmUsageModelStatsRow
): StoredLlmUsageModelStatsRecord {
  return {
    estimatedCostUsd: row.estimated_cost_usd,
    inputTokens: row.input_tokens,
    modelId: row.model_id,
    orgId: row.org_id,
    outputTokens: row.output_tokens,
    requestCount: row.request_count,
    trackedSince: row.tracked_since,
    updatedAt: row.updated_at,
  };
}
