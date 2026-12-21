import type {
  OrgMemoryProposalStatus,
  StoredArtifactOwnerRecord,
  StoredAuditEvent,
  StoredBillingSubscriptionRecord,
  StoredComposioToolkitRecord,
  StoredComposioUserConnectionRecord,
  StoredNotificationDestinationRecord,
  StoredOrganizationRecord,
  StoredOrgInviteRecord,
  StoredOrgMemoryProposal,
  StoredPasskeyRecord,
  StoredProfileChangeEvent,
  StoredProfileComposioToolkitRecord,
  StoredSkillProposal,
  StoredSkillSuggestion,
  StoredSkillVersion,
  StoredUserRecord,
  StoredWorkspaceSettingsRecord,
} from "../../types";
import { isJsonRecord, isJsonString, type JsonValue } from "./mappers-1";
import type {
  ArtifactOwnerRow,
  AuditEventRow,
  BillingSubscriptionRow,
  ComposioToolkitRow,
  ComposioUserConnectionRow,
  NotificationDestinationRow,
  OrganizationRow,
  OrgInviteRow,
  OrgMemoryProposalRow,
  PasskeyRow,
  ProfileChangeEventRow,
  ProfileComposioToolkitRow,
  SkillProposalRow,
  SkillSuggestionRow,
  SkillVersionRow,
  UserRow,
  WorkspaceSettingsRow,
} from "./rows";

export function toWorkspaceSettingsRecord(
  row: WorkspaceSettingsRow
): StoredWorkspaceSettingsRecord {
  return {
    automationWorkerPollIntervalMs: row.automation_worker_poll_interval_ms,
    codingAgentHarnesses: parseCodingAgentHarnesses(row.coding_agent_harnesses),
    codingAgentProviderPassthrough: row.coding_agent_provider_passthrough !== 0,
    id: row.id,
    imageModel: row.image_model?.trim() || null,
    selectedCodingAgentHarness:
      row.selected_coding_agent_harness?.trim() || null,
    transcriptionModel: row.transcription_model?.trim() || null,
    updatedAt: row.updated_at,
    visionModel: row.vision_model?.trim() || null,
  };
}

export function parseCodingAgentHarnessProbeCache(
  raw: JsonValue | undefined
): StoredWorkspaceSettingsRecord["codingAgentHarnesses"][number]["probeCache"] {
  if (!isJsonRecord(raw)) {
    return null;
  }

  const checkedAt = isJsonString(raw.checkedAt) ? raw.checkedAt.trim() : "";

  const nextStep = raw.nextStep;

  if (!checkedAt) {
    return null;
  }

  if (
    nextStep !== null &&
    nextStep !== "install" &&
    nextStep !== "login" &&
    nextStep !== "retry"
  ) {
    return null;
  }

  const normalizedNextStep = nextStep === "login" ? "retry" : nextStep;

  return {
    authenticated:
      raw.authenticated === true || raw.authenticated === false
        ? raw.authenticated
        : null,
    checkedAt,
    nextStep: normalizedNextStep,
    ready: raw.ready === true,
    statusMessage: isJsonString(raw.statusMessage) ? raw.statusMessage : null,
  };
}

export function parseCodingAgentHarnesses(
  raw: string | null | undefined
): StoredWorkspaceSettingsRecord["codingAgentHarnesses"] {
  if (!raw?.trim()) {
    return [];
  }

  try {
    const parsed: JsonValue = JSON.parse(raw);

    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.flatMap((item) => {
      if (!isJsonRecord(item)) {
        return [];
      }

      const id = isJsonString(item.id) ? item.id.trim() : "";
      const kind = isJsonString(item.kind) ? item.kind.trim() : "";
      const name = isJsonString(item.name) ? item.name.trim() : "";

      const command = isJsonString(item.command) ? item.command.trim() : "";

      const args = Array.isArray(item.args)
        ? item.args.filter(isJsonString)
        : [];

      if (!(id && name && command)) {
        return [];
      }

      if (
        kind !== "codex" &&
        kind !== "claude_code" &&
        kind !== "opencode" &&
        kind !== "pi" &&
        kind !== "cursor_agent"
      ) {
        return [];
      }

      const probeCache = parseCodingAgentHarnessProbeCache(item.probeCache);

      const harness: StoredWorkspaceSettingsRecord["codingAgentHarnesses"][number] =
        {
          args,
          command,
          enabled: item.enabled !== false,
          id,
          kind,
          name,
        };

      if (probeCache) {
        harness.probeCache = probeCache;
      }

      return [harness];
    });
  } catch {
    return [];
  }
}

export function toPasskeyRecord(row: PasskeyRow): StoredPasskeyRecord {
  let transports: string[] = [];

  try {
    // SAFETY: The adapter writes this row value through its typed contract.
    transports = JSON.parse(row.transports) as string[];
  } catch {
    transports = [];
  }

  return {
    counter: row.counter,
    createdAt: row.created_at,
    credentialId: row.credential_id,
    id: row.id,
    name: row.name,
    publicKey: row.public_key,
    transports,
    userId: row.user_id,
  };
}

export function toNotificationDestinationRecord(
  row: NotificationDestinationRow
): StoredNotificationDestinationRecord {
  const common = {
    createdAt: row.created_at,
    id: row.id,
    name: row.name,
    orgId: row.org_id,
    secretHash: row.secret_hash,
    updatedAt: row.updated_at,
  };

  switch (row.channel) {
    case "telegram":
      return {
        ...common,
        channel: row.channel,
        // SAFETY: The adapter writes this row value through its typed contract.
        config: JSON.parse(row.config) as Extract<
          StoredNotificationDestinationRecord,
          { channel: "telegram" }
        >["config"],
      };
    case "discord":
      return {
        ...common,
        channel: row.channel,
        // SAFETY: The adapter writes this row value through its typed contract.
        config: JSON.parse(row.config) as Extract<
          StoredNotificationDestinationRecord,
          { channel: "discord" }
        >["config"],
      };
    case "whatsapp":
      return {
        ...common,
        channel: row.channel,
        // SAFETY: The adapter writes this row value through its typed contract.
        config: JSON.parse(row.config) as Extract<
          StoredNotificationDestinationRecord,
          { channel: "whatsapp" }
        >["config"],
      };
    default:
      throw new Error("Unsupported notification destination channel.");
  }
}

export function normalizeOrgComposioToolkitStatus(
  status: string
): StoredComposioToolkitRecord["status"] {
  return status === "disabled" ? "disabled" : "enabled";
}

export function toComposioToolkitRecord(
  row: ComposioToolkitRow
): StoredComposioToolkitRecord {
  return {
    // SAFETY: The adapter writes this row value through its typed contract.
    cachedTools: JSON.parse(
      row.cached_tools
    ) as StoredComposioToolkitRecord["cachedTools"],
    createdAt: row.created_at,
    displayName: row.display_name,
    id: row.id,
    lastError: row.last_error,
    orgId: row.org_id,
    status: normalizeOrgComposioToolkitStatus(row.status),
    toolkitSlug: row.toolkit_slug,
    updatedAt: row.updated_at,
  };
}

export function toComposioUserConnectionRecord(
  row: ComposioUserConnectionRow
): StoredComposioUserConnectionRecord {
  return {
    connectedAccountId: row.connected_account_id,
    createdAt: row.created_at,
    id: row.id,
    lastError: row.last_error,
    oauthStateHash: row.oauth_state_hash,
    orgId: row.org_id,
    sessionIdEnc: row.session_id_enc,
    // SAFETY: The adapter writes this row value through its typed contract.
    status: row.status as StoredComposioUserConnectionRecord["status"],
    toolkitId: row.toolkit_id,
    updatedAt: row.updated_at,
    userId: row.user_id,
  };
}

export function toProfileComposioToolkitRecord(
  row: ProfileComposioToolkitRow
): StoredProfileComposioToolkitRecord {
  return {
    // SAFETY: The adapter writes this row value through its typed contract.
    allowedActions: row.allowed_actions
      ? (JSON.parse(
          row.allowed_actions
        ) as StoredProfileComposioToolkitRecord["allowedActions"])
      : null,
    profileId: row.profile_id,
    toolkitId: row.toolkit_id,
  };
}

export function toUserRecord(row: UserRow): StoredUserRecord {
  return {
    createdAt: row.created_at,
    disabledAt: row.disabled_at ?? null,
    email: row.email,
    id: row.id,
    isPlatformAdmin: Boolean(row.is_platform_admin),
    mfaEnabled: Boolean(row.mfa_enabled),
    mfaTotpLastStep: row.mfa_totp_last_step ?? null,
    mfaTotpPendingSecretEnc: row.mfa_totp_pending_secret_enc ?? null,
    mfaTotpSecretEnc: row.mfa_totp_secret_enc ?? null,
    name: row.name ?? null,
    passwordHash: row.password_hash,
    phone: row.phone ?? null,
    updatedAt: row.updated_at,
  };
}

export function toOrganizationRecord(
  row: OrganizationRow
): StoredOrganizationRecord {
  return {
    // SAFETY: The adapter writes this row value through its typed contract.
    allowedInviteDomains: JSON.parse(row.allowed_invite_domains) as string[],
    archivedAt: row.archived_at,
    createdAt: row.created_at,
    id: row.id,
    monthlyLlmTokenLimit: row.monthly_llm_token_limit ?? undefined,
    monthlyLlmTurnLimit: row.monthly_llm_turn_limit ?? 0,
    monthlyLlmWarningPercent: row.monthly_llm_warning_percent ?? 80,
    name: row.name,
    parentOrgId: row.parent_org_id,
    setupPending: row.setup_pending === 1,
    skillsCuratorArchiveAfterDays: row.skills_curator_archive_after_days,
    skillsCuratorConsolidateEnabled:
      row.skills_curator_consolidate_enabled !== 0,
    skillsCuratorEnabled: row.skills_curator_enabled !== 0,
    skillsCuratorLastRunAt: row.skills_curator_last_run_at,
    skillsCuratorStaleAfterDays: row.skills_curator_stale_after_days,
    skillsPostTurnReview: row.skills_post_turn_review !== 0,
    skillsWriteApproval: row.skills_write_approval !== 0,
    slug: row.slug,
    updatedAt: row.updated_at,
  };
}

export function toBillingSubscriptionRecord(
  row: BillingSubscriptionRow
): StoredBillingSubscriptionRecord {
  return {
    cancelAtPeriodEnd: row.cancel_at_period_end !== 0,
    createdAt: row.created_at,
    currentPeriodEnd: row.current_period_end,
    currentPeriodStart: row.current_period_start,
    includedSeats: row.included_seats,
    // SAFETY: CHECK constraint + typed upsert keep interval values valid.
    interval: row.interval as StoredBillingSubscriptionRecord["interval"],
    orgId: row.org_id,
    pendingInterval:
      // SAFETY: CHECK constraint + typed upsert keep interval values valid.
      row.pending_interval as StoredBillingSubscriptionRecord["pendingInterval"],
    pendingPlanId:
      // SAFETY: CHECK constraint + typed upsert keep plan ids valid.
      row.pending_plan_id as StoredBillingSubscriptionRecord["pendingPlanId"],
    pendingSeatCount: row.pending_seat_count,
    // SAFETY: CHECK constraint + typed upsert keep plan ids valid.
    planId: row.plan_id as StoredBillingSubscriptionRecord["planId"],
    seatCount: row.seat_count,
    setupHoursEntitled: row.setup_hours_entitled,
    setupHoursUsed: row.setup_hours_used,
    // SAFETY: CHECK constraint + typed upsert keep status values valid.
    status: row.status as StoredBillingSubscriptionRecord["status"],
    trialEndsAt: row.trial_ends_at,
    updatedAt: row.updated_at,
  };
}

export function toAuditEventRecord(row: AuditEventRow): StoredAuditEvent {
  let metadata: StoredAuditEvent["metadata"] = {};

  try {
    // SAFETY: The adapter writes this row value through its typed contract.
    metadata = JSON.parse(row.metadata) as StoredAuditEvent["metadata"];
  } catch {
    metadata = {};
  }

  return {
    action: row.action,
    actorUserId: row.actor_user_id,
    createdAt: row.created_at,
    id: row.id,
    metadata,
    orgId: row.org_id,
    requestId: row.request_id,
    resourceId: row.resource_id,
    resourceType: row.resource_type,
  };
}

export function toOrgInviteRecord(row: OrgInviteRow): StoredOrgInviteRecord {
  return {
    acceptedAt: row.accepted_at,
    createdAt: row.created_at,
    email: row.email,
    expiresAt: row.expires_at,
    id: row.id,
    invitedByUserId: row.invited_by_user_id,
    orgId: row.org_id,
    revokedAt: row.revoked_at,
    // SAFETY: The adapter writes this row value through its typed contract.
    role: row.role as StoredOrgInviteRecord["role"],
    tokenHash: row.token_hash,
  };
}

export function parseOrgMemorySourceDocumentIds(raw: string | null): string[] {
  if (!raw) {
    return [];
  }

  try {
    const parsed: JsonValue = JSON.parse(raw);

    if (Array.isArray(parsed) && parsed.every(isJsonString)) {
      return parsed;
    }
  } catch {
    return [];
  }

  return [];
}

export function toOrgMemoryProposalRecord(
  row: OrgMemoryProposalRow
): StoredOrgMemoryProposal {
  return {
    bullet: row.bullet,
    createdAt: row.created_at,
    id: row.id,
    orgId: row.org_id,
    pinned: Boolean(row.pinned),
    profileId: row.profile_id,
    proposedByUserId: row.proposed_by_user_id,
    reviewedAt: row.reviewed_at,
    reviewerUserId: row.reviewer_user_id,
    sessionId: row.session_id,
    sourceDocumentIds: parseOrgMemorySourceDocumentIds(row.source_document_ids),
    // SAFETY: The adapter writes this row value through its typed contract.
    status: row.status as OrgMemoryProposalStatus,
  };
}

export function toProfileChangeEventRecord(
  row: ProfileChangeEventRow
): StoredProfileChangeEvent {
  return {
    actorUserId: row.actor_user_id,
    afterValue: row.after_value,
    beforeValue: row.before_value,
    createdAt: row.created_at,
    // SAFETY: The adapter writes this row value through its typed contract.
    field: row.field as StoredProfileChangeEvent["field"],
    id: row.id,
    orgId: row.org_id,
    profileId: row.profile_id,
    // SAFETY: The adapter writes this row value through its typed contract.
    source: row.source as StoredProfileChangeEvent["source"],
  };
}

export function toSkillVersionRecord(row: SkillVersionRow): StoredSkillVersion {
  return {
    actorUserId: row.actor_user_id,
    content: row.content,
    createdAt: row.created_at,
    id: row.id,
    // SAFETY: The adapter writes this row value through its typed contract.
    kind: row.kind as StoredSkillVersion["kind"],
    note: row.note,
    skillId: row.skill_id,
    // SAFETY: The adapter writes this row value through its typed contract.
    source: row.source as StoredSkillVersion["source"],
    version: row.version,
  };
}

export function toSkillProposalRecord(
  row: SkillProposalRow
): StoredSkillProposal {
  let consolidateLoserSkillNames: string[] | null = null;

  if (row.consolidate_loser_skill_names) {
    try {
      const parsed: JsonValue = JSON.parse(row.consolidate_loser_skill_names);

      if (Array.isArray(parsed) && parsed.every(isJsonString)) {
        consolidateLoserSkillNames = parsed;
      }
    } catch {
      consolidateLoserSkillNames = null;
    }
  }

  return {
    // SAFETY: The adapter writes this row value through its typed contract.
    action: row.action as StoredSkillProposal["action"],
    consolidateLoserSkillNames,
    content: row.content,
    createdAt: row.created_at,
    id: row.id,
    orgId: row.org_id,
    patchNewString: row.patch_new_string,
    patchOldString: row.patch_old_string,
    profileId: row.profile_id,
    proposedByUserId: row.proposed_by_user_id,
    relativePath: row.relative_path,
    reviewedAt: row.reviewed_at,
    reviewerUserId: row.reviewer_user_id,
    sessionId: row.session_id,
    skillName: row.skill_name,
    // SAFETY: The adapter writes this row value through its typed contract.
    status: row.status as StoredSkillProposal["status"],
    supportingFiles: row.supporting_files
      ? JSON.parse(row.supporting_files)
      : null,
  };
}

export function toSkillSuggestionRecord(
  row: SkillSuggestionRow
): StoredSkillSuggestion {
  return {
    // SAFETY: The adapter writes this row value through its typed contract.
    action: row.action as StoredSkillSuggestion["action"],
    appliedAt: row.applied_at,
    content: row.content,
    createdAt: row.created_at,
    id: row.id,
    orgId: row.org_id,
    patchNewString: row.patch_new_string,
    patchOldString: row.patch_old_string,
    profileId: row.profile_id,
    proposedByUserId: row.proposed_by_user_id,
    sessionId: row.session_id,
    skillName: row.skill_name,
    // SAFETY: The adapter writes this row value through its typed contract.
    source: row.source as StoredSkillSuggestion["source"],
    // SAFETY: The adapter writes this row value through its typed contract.
    status: row.status as StoredSkillSuggestion["status"],
    // SAFETY: The adapter writes this row value through its typed contract.
    warnings: row.warnings ? (JSON.parse(row.warnings) as string[]) : null,
  };
}

export function toArtifactOwnerRecord(
  row: ArtifactOwnerRow
): StoredArtifactOwnerRecord {
  return {
    channel: row.channel,
    createdAt: row.created_at,
    filename: row.filename,
    orgId: row.org_id,
    profileId: row.profile_id,
    sessionId: row.session_id,
    userId: row.user_id,
    userName: row.user_name,
  };
}
