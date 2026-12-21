import type {
  StoredNotificationDestinationRecord,
  StoredPluginReleaseRecord,
} from "../../types";

export interface AutomationRow {
  created_at: string;
  definition: string;
  enabled: number;
  id: string;
  name: string;
  org_id: string | null;
  profile_id: string;
  updated_at: string;
  version: number;
}

export interface AuditEventRow {
  action: string;
  actor_user_id: string | null;
  created_at: string;
  id: string;
  metadata: string;
  org_id: string | null;
  request_id: string | null;
  resource_id: string | null;
  resource_type: string;
}

export interface AutomationRunRow {
  automation_id: string;
  completed_at: string | null;
  delivery_error: string | null;
  delivery_status: string | null;
  error: string | null;
  id: string;
  output: string | null;
  progress: string | null;
  source: string | null;
  started_at: string;
  status: string;
}

export interface WorkflowRow {
  created_at: string;
  definition: string;
  enabled: number;
  id: string;
  name: string;
  org_id: string | null;
  profile_id: string;
  updated_at: string;
  version: number;
}

export interface WorkflowRunRow {
  completed_at: string | null;
  error: string | null;
  id: string;
  input: string | null;
  output: string | null;
  started_at: string;
  status: string;
  workflow_id: string;
}

export interface WorkflowRunStepRow {
  completed_at: string | null;
  error: string | null;
  id: string;
  input: string | null;
  kind: string;
  output: string | null;
  position: number;
  run_id: string;
  started_at: string;
  status: string;
  step_id: string;
}

export interface ProfileRow {
  acp_agent: string | null;
  acp_settings: string | null;
  automations_enabled: number;
  created_at: string;
  groups_enabled: number;
  id: string;
  is_default: number;
  is_super: number;
  model: string | null;
  name: string;
  org_id: string | null;
  owner_user_id: string | null;
  shared_with_team: number;
  skills_curator_consolidate_enabled: number | null;
  skills_post_turn_review: number | null;
  skills_write_approval: number | null;
  system_prompt: string;
  thinking_effort: string | null;
  thinking_enabled: number | null;
  updated_at: string;
}

export interface ToolRow {
  created_at: string;
  description: string;
  handler_config: string;
  handler_type: string;
  id: string;
  name: string;
  org_id?: string | null;
  plugin_id?: string | null;
  plugin_key?: string | null;
  updated_at: string;
}

export interface SessionRow {
  agent_questionnaire: string | null;
  agent_todos: string;
  branch_message_index: number | null;
  channel: string;
  closed_at?: string | null;
  coding_workspace_root?: string | null;
  created_at: string;
  id: string;
  model: string | null;
  parent_session_id: string | null;
  pinned: number;
  profile_id: string;
  thinking_effort?: string | null;
  title: string | null;
  updated_at?: string | null;
  user_id?: string | null;
}

export interface SessionMessageRow {
  created_at: string;
  id: string;
  payload: string;
  seq: number;
  session_id: string;
}

export interface AttachmentRow {
  channel: string;
  created_at: string;
  ephemeral: number;
  filename: string | null;
  id: string;
  kind: string;
  media_type: string;
  org_id: string | null;
  profile_id: string;
  session_id: string | null;
  size_bytes: number;
  storage_path: string;
}

export interface SessionSummaryRow {
  branch_message_index: number | null;
  channel: string;
  created_at: string;
  first_user_payload: string | null;
  id: string;
  message_count: number;
  parent_session_id: string | null;
  pinned: number;
  position: number;
  profile_id: string;
  sort_position: number | null;
  title: string | null;
  updated_at: string;
}

export interface LlmUsageStatsRow {
  estimated_cost_usd: number;
  id: string;
  input_tokens: number;
  org_id: string;
  output_tokens: number;
  request_count: number;
  tracked_since: string;
  updated_at: string;
}

export interface LlmUsageModelStatsRow {
  estimated_cost_usd: number;
  input_tokens: number;
  model_id: string;
  org_id: string;
  output_tokens: number;
  request_count: number;
  tracked_since: string;
  updated_at: string;
}

export interface LlmUsageActorStatsRow {
  estimated_cost_usd: number;
  input_tokens: number;
  org_id: string;
  output_tokens: number;
  profile_id: string;
  request_count: number;
  tracked_since: string;
  updated_at: string;
  user_id: string;
}

export interface LlmUsageDailyStatsRow {
  day: string;
  estimated_cost_usd: number;
  input_tokens: number;
  model_id: string;
  org_id: string;
  output_tokens: number;
  provider: string;
  request_count: number;
}

export interface WorkspaceSettingsRow {
  automation_worker_poll_interval_ms: number;
  coding_agent_harnesses: string;
  coding_agent_provider_passthrough: number | null;
  id: string;
  image_model: string | null;
  selected_coding_agent_harness: string | null;
  transcription_model: string | null;
  updated_at: string;
  vision_model: string | null;
}

export interface NotificationDestinationRow {
  channel: StoredNotificationDestinationRecord["channel"];
  config: string;
  created_at: string;
  id: string;
  name: string;
  org_id: string;
  secret_hash: string;
  updated_at: string;
}

export interface ComposioToolkitRow {
  cached_tools: string;
  connected_account_id: string | null;
  created_at: string;
  display_name: string;
  id: string;
  last_error: string | null;
  oauth_state_hash: string | null;
  org_id: string;
  session_id_enc: string | null;
  status: string;
  toolkit_slug: string;
  updated_at: string;
}

export interface ProfileComposioToolkitRow {
  allowed_actions: string | null;
  profile_id: string;
  toolkit_id: string;
}

export interface ComposioUserConnectionRow {
  connected_account_id: string | null;
  created_at: string;
  id: string;
  last_error: string | null;
  oauth_state_hash: string | null;
  org_id: string;
  session_id_enc: string | null;
  status: string;
  toolkit_id: string;
  updated_at: string;
  user_id: string;
}

export interface SkillRow {
  created_at: string;
  created_by: string;
  description: string;
  disable_model_invocation: number;
  enabled: number;
  has_tool: number;
  id: string;
  name: string;
  org_id: string | null;
  plugin_id?: string | null;
  plugin_key?: string | null;
  source_path: string;
  updated_at: string;
}

export interface SkillUsageRow {
  created_at: string;
  last_patched_at: string | null;
  last_used_at: string | null;
  last_viewed_at: string | null;
  org_id: string;
  patch_count: number;
  profile_id: string;
  skill_id: string;
  updated_at: string;
  use_count: number;
  view_count: number;
}

export interface McpServerRow {
  cached_tools: string;
  config: string;
  created_at: string;
  enabled: number;
  id: string;
  last_error: string | null;
  name: string;
  org_id: string | null;
  status: string;
  transport: string;
  updated_at: string;
}

export interface UserRow {
  created_at: string;
  disabled_at?: string | null;
  email: string;
  id: string;
  is_platform_admin?: number | null;
  mfa_enabled?: number | null;
  mfa_totp_last_step?: number | null;
  mfa_totp_pending_secret_enc?: string | null;
  mfa_totp_secret_enc?: string | null;
  name?: string | null;
  password_hash: string;
  phone?: string | null;
  updated_at: string;
  user_context?: string | null;
}

export interface PasskeyRow {
  counter: number;
  created_at: string;
  credential_id: string;
  id: string;
  name: string;
  public_key: string;
  transports: string;
  user_id: string;
}

export interface BrowserSessionRow {
  active_org_id?: string | null;
  created_at: string;
  csrf_token_hash: string;
  expires_at: string;
  id: string;
  last_used_at: string | null;
  revoked_at: string | null;
  session_token_hash: string;
  user_agent?: string | null;
  user_id: string;
}

export interface OrganizationRow {
  allowed_invite_domains: string;
  archived_at: string | null;
  created_at: string;
  id: string;
  monthly_llm_token_limit: number | null;
  monthly_llm_turn_limit: number | null;
  monthly_llm_warning_percent: number;
  name: string;
  parent_org_id: string | null;
  setup_pending: number;
  skills_curator_archive_after_days: number;
  skills_curator_consolidate_enabled: number;
  skills_curator_enabled: number;
  skills_curator_last_run_at: string | null;
  skills_curator_stale_after_days: number;
  skills_post_turn_review: number;
  skills_write_approval: number;
  slug: string;
  updated_at: string;
}

export interface BillingSubscriptionRow {
  cancel_at_period_end: number;
  created_at: string;
  current_period_end: string | null;
  current_period_start: string | null;
  included_seats: number;
  interval: string;
  org_id: string;
  pending_interval: string | null;
  pending_plan_id: string | null;
  pending_seat_count: number | null;
  plan_id: string;
  seat_count: number;
  setup_hours_entitled: number;
  setup_hours_used: number;
  status: string;
  trial_ends_at: string | null;
  updated_at: string;
}

export interface OrgInviteRow {
  accepted_at: string | null;
  created_at: string;
  email: string;
  expires_at: string;
  id: string;
  invited_by_user_id: string;
  org_id: string;
  revoked_at: string | null;
  role: string;
  token_hash: string;
}

export interface OrgMemoryProposalRow {
  bullet: string;
  created_at: string;
  id: string;
  org_id: string;
  pinned: number;
  profile_id: string | null;
  proposed_by_user_id: string | null;
  reviewed_at: string | null;
  reviewer_user_id: string | null;
  session_id: string | null;
  source_document_ids: string | null;
  status: string;
}

export interface ProfileChangeEventRow {
  actor_user_id: string | null;
  after_value: string | null;
  before_value: string | null;
  created_at: string;
  field: string;
  id: string;
  org_id: string;
  profile_id: string;
  source: string;
}

export interface SkillVersionRow {
  actor_user_id: string | null;
  content: string;
  created_at: string;
  id: string;
  kind: string;
  note: string | null;
  skill_id: string;
  source: string | null;
  version: number;
}

export interface SkillProposalRow {
  action: string;
  consolidate_loser_skill_names: string | null;
  content: string | null;
  created_at: string;
  id: string;
  org_id: string;
  patch_new_string: string | null;
  patch_old_string: string | null;
  profile_id: string;
  proposed_by_user_id: string | null;
  relative_path: string | null;
  reviewed_at: string | null;
  reviewer_user_id: string | null;
  session_id: string | null;
  skill_name: string;
  status: string;
  supporting_files: string | null;
}

export interface SkillSuggestionRow {
  action: string;
  applied_at: string | null;
  content: string | null;
  created_at: string;
  id: string;
  org_id: string;
  patch_new_string: string | null;
  patch_old_string: string | null;
  profile_id: string;
  proposed_by_user_id: string | null;
  session_id: string | null;
  skill_name: string;
  source: string;
  status: string;
  warnings: string | null;
}

export interface ArtifactOwnerRow {
  channel: string | null;
  created_at: string;
  filename: string;
  org_id: string;
  profile_id: string;
  session_id: string | null;
  user_id: string | null;
  user_name: string | null;
}

export interface ArtifactShareRow {
  created_at: string;
  created_by_user_id: string;
  filename: string;
  id: string;
  mime_type: string;
  org_id: string;
  profile_id: string;
  revoked_at: string | null;
  size_bytes: number;
  source_path: string;
  storage_path: string;
  token_hash: string;
}

export interface RegressionCaseRunRow {
  case_id: string;
  created_at: string;
  created_by_user_id: string | null;
  error: string | null;
  id: string;
  org_id: string;
  output: string | null;
  status: string;
  verdict: string | null;
  verdict_at: string | null;
  verdict_by_user_id: string | null;
}

export interface RegressionCaseRow {
  created_at: string;
  created_by_user_id: string | null;
  expected_result: string;
  id: string;
  input: string;
  org_id: string;
  private_to_user_id: string | null;
  profile_id: string;
  source_automation_id: string | null;
  source_id: string;
  source_type: string;
}

export interface PluginReleaseRow {
  created_at: string;
  digest: string | null;
  manifest: string;
  plugin_id: string;
  source: NonNullable<StoredPluginReleaseRecord["source"]>;
  version: string;
}

export interface OrgPluginRow {
  created_at: string;
  database_generation: string | null;
  last_lifecycle_error: string | null;
  lifecycle_state: string;
  org_id: string;
  pending_operation: string | null;
  plugin_id: string;
  revision: number;
  selected_version: string | null;
  updated_at: string;
}
