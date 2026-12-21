-- Generated from the final SQLite schema (packages/db/src/migrate.ts) and
-- hand-checked. Edit by adding a new migration file, never in place.

CREATE TABLE applied_data_migrations (
  id TEXT PRIMARY KEY NOT NULL,
  applied_at TEXT NOT NULL
);

CREATE TABLE organizations (
  allowed_invite_domains TEXT NOT NULL DEFAULT '[]',
  id TEXT PRIMARY KEY NOT NULL,
  parent_org_id TEXT REFERENCES organizations (id) ON DELETE RESTRICT CHECK (parent_org_id <> id),
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  skills_write_approval BIGINT NOT NULL DEFAULT 0,
  skills_post_turn_review BIGINT NOT NULL DEFAULT 0,
  skills_curator_enabled BIGINT NOT NULL DEFAULT 0,
  skills_curator_stale_after_days BIGINT NOT NULL DEFAULT 30,
  skills_curator_archive_after_days BIGINT NOT NULL DEFAULT 90,
  skills_curator_consolidate_enabled BIGINT NOT NULL DEFAULT 0,
  skills_curator_last_run_at TEXT,
  archived_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  monthly_llm_turn_limit BIGINT NOT NULL DEFAULT 0, monthly_llm_token_limit BIGINT, monthly_llm_warning_percent BIGINT NOT NULL DEFAULT 80, "monthly_llm_cost_limit_usd_cents" BIGINT);

CREATE TABLE profiles (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  system_prompt TEXT DEFAULT '' NOT NULL,
  model TEXT,
  thinking_enabled BIGINT,
  thinking_effort TEXT,
  is_super BIGINT DEFAULT 0 NOT NULL,
  org_id TEXT,
  is_default BIGINT DEFAULT 0 NOT NULL,
  automations_enabled BIGINT DEFAULT 0 NOT NULL,
  groups_enabled BIGINT DEFAULT 1 NOT NULL,
  skills_write_approval BIGINT,
  skills_post_turn_review BIGINT,
  skills_curator_consolidate_enabled BIGINT,
  acp_agent TEXT,
  acp_settings TEXT,
  owner_user_id TEXT,
  shared_with_team BIGINT DEFAULT 1 NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (org_id) REFERENCES organizations (id) ON DELETE CASCADE
);

CREATE TABLE users (
  id TEXT PRIMARY KEY NOT NULL,
  email TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT,
  phone TEXT,
  is_platform_admin BIGINT DEFAULT 0 NOT NULL,
  mfa_enabled BIGINT DEFAULT 0 NOT NULL,
  mfa_totp_secret_enc TEXT,
  -- Legacy: pre-org USER.md; migrateLegacyUserContextToOrgMembers copies into org_members (#550).
  user_context TEXT,
  disabled_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  mfa_totp_pending_secret_enc TEXT, mfa_totp_last_step BIGINT);

CREATE TABLE artifact_shares (
  id TEXT PRIMARY KEY NOT NULL,
  org_id TEXT NOT NULL,
  profile_id TEXT NOT NULL,
  source_path TEXT NOT NULL,
  filename TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL,
  token_hash TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  created_by_user_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  revoked_at TEXT,
  FOREIGN KEY (org_id) REFERENCES organizations (id) ON DELETE CASCADE,
  FOREIGN KEY (profile_id) REFERENCES profiles (id) ON DELETE CASCADE,
  FOREIGN KEY (created_by_user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE sessions (
  id TEXT PRIMARY KEY NOT NULL,
  profile_id TEXT NOT NULL,
  channel TEXT NOT NULL,
  app_user_id TEXT,
  user_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  title TEXT,
  pinned BIGINT NOT NULL DEFAULT 0,
  parent_session_id TEXT REFERENCES sessions (id) ON DELETE SET NULL,
  branch_message_index BIGINT,
  model TEXT,
  agent_todos TEXT DEFAULT '[]' NOT NULL,
  agent_questionnaire TEXT,
  closed_at TEXT, "thinking_effort" TEXT, "coding_workspace_root" TEXT, org_id TEXT,
  FOREIGN KEY (profile_id) REFERENCES profiles (id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
);

CREATE TABLE artifacts (
  org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  filename TEXT NOT NULL,
  session_id TEXT REFERENCES sessions(id) ON DELETE SET NULL,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  channel TEXT,
  created_at TEXT NOT NULL,
  PRIMARY KEY (org_id, profile_id, filename)
);

CREATE TABLE attachments (
  id TEXT PRIMARY KEY NOT NULL,
  org_id TEXT,
  profile_id TEXT NOT NULL,
  session_id TEXT,
  channel TEXT NOT NULL,
  kind TEXT NOT NULL,
  filename TEXT,
  media_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL,
  storage_path TEXT NOT NULL,
  created_at TEXT NOT NULL,
  ephemeral BIGINT DEFAULT 0 NOT NULL,
  FOREIGN KEY (org_id) REFERENCES organizations (id) ON DELETE CASCADE,
  FOREIGN KEY (profile_id) REFERENCES profiles (id) ON DELETE CASCADE,
  FOREIGN KEY (session_id) REFERENCES sessions (id) ON DELETE SET NULL
);

CREATE TABLE audit_events (
  id TEXT PRIMARY KEY NOT NULL,
  actor_user_id TEXT,
  org_id TEXT,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT,
  metadata TEXT NOT NULL DEFAULT '{}',
  request_id TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE automations (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  version BIGINT NOT NULL,
  definition TEXT NOT NULL,
  profile_id TEXT NOT NULL,
  org_id TEXT,
  enabled BIGINT DEFAULT 1 NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (profile_id) REFERENCES profiles (id) ON DELETE CASCADE,
  FOREIGN KEY (org_id) REFERENCES organizations (id) ON DELETE CASCADE
);

CREATE TABLE automation_run_read_state (
  user_id TEXT NOT NULL,
  org_id TEXT NOT NULL,
  automation_id TEXT NOT NULL,
  read_through_at TEXT NOT NULL,
  PRIMARY KEY (user_id, org_id, automation_id),
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  FOREIGN KEY (org_id) REFERENCES organizations (id) ON DELETE CASCADE,
  FOREIGN KEY (automation_id) REFERENCES automations (id) ON DELETE CASCADE
);

CREATE TABLE automation_runs (
  id TEXT PRIMARY KEY NOT NULL,
  automation_id TEXT NOT NULL,
  status TEXT NOT NULL,
  started_at TEXT NOT NULL,
  completed_at TEXT,
  output TEXT,
  progress TEXT,
  error TEXT,
  delivery_status TEXT,
  delivery_error TEXT,
  resume_count BIGINT NOT NULL DEFAULT 0,
  source TEXT,
  input TEXT,
  FOREIGN KEY (automation_id) REFERENCES automations (id) ON DELETE CASCADE
);

CREATE TABLE automation_run_steps (
  run_id TEXT NOT NULL,
  tool_call_id TEXT NOT NULL,
  tool_group_id TEXT,
  tool_name TEXT NOT NULL,
  args TEXT NOT NULL,
  result TEXT,
  status TEXT NOT NULL,
  started_at TEXT NOT NULL,
  completed_at TEXT,
  position BIGINT NOT NULL,
  PRIMARY KEY (run_id, tool_call_id),
  FOREIGN KEY (run_id) REFERENCES automation_runs (id) ON DELETE CASCADE
);

CREATE TABLE automation_webhook_deliveries (
  automation_id TEXT NOT NULL,
  delivery_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (automation_id, delivery_id),
  FOREIGN KEY (automation_id) REFERENCES automations (id) ON DELETE CASCADE
);

CREATE TABLE automation_webhook_secrets (
  automation_id TEXT PRIMARY KEY NOT NULL,
  encrypted_value TEXT NOT NULL,
  created_by_user_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (automation_id) REFERENCES automations (id) ON DELETE CASCADE,
  FOREIGN KEY (created_by_user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE billing_invoices (
  id TEXT PRIMARY KEY NOT NULL,
  org_id TEXT NOT NULL,
  number TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL CHECK (kind IN ('initial', 'renewal', 'change', 'manual')),
  status TEXT NOT NULL CHECK (status IN ('draft', 'open', 'paid', 'void', 'uncollectible')),
  currency TEXT NOT NULL DEFAULT 'IDR',
  subtotal_idr BIGINT NOT NULL CHECK (subtotal_idr >= 0),
  total_idr BIGINT NOT NULL CHECK (total_idr >= 0),
  period_start TEXT,
  period_end TEXT,
  due_at TEXT,
  paid_at TEXT,
  doku_reference TEXT,
  doku_checkout_url TEXT,
  doku_expires_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (org_id) REFERENCES organizations (id) ON DELETE CASCADE
);

CREATE TABLE billing_invoice_lines (
  id TEXT PRIMARY KEY NOT NULL,
  invoice_id TEXT NOT NULL,
  description TEXT NOT NULL,
  plan_id TEXT,
  quantity BIGINT NOT NULL CHECK (quantity >= 1),
  unit_amount_idr BIGINT NOT NULL,
  amount_idr BIGINT NOT NULL,
  proration BIGINT NOT NULL DEFAULT 0,
  sort_order BIGINT NOT NULL DEFAULT 0,
  FOREIGN KEY (invoice_id) REFERENCES billing_invoices (id) ON DELETE CASCADE
);

CREATE TABLE billing_payments (
  id TEXT PRIMARY KEY NOT NULL,
  invoice_id TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'doku',
  provider_request_id TEXT,
  amount_idr BIGINT NOT NULL CHECK (amount_idr >= 0),
  status TEXT NOT NULL,
  raw_status TEXT,
  paid_at TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (invoice_id) REFERENCES billing_invoices (id) ON DELETE CASCADE
);

CREATE TABLE billing_subscriptions (
  org_id TEXT PRIMARY KEY NOT NULL,
  plan_id TEXT NOT NULL CHECK (plan_id IN ('lite', 'plus', 'pro', 'enterprise')),
  status TEXT NOT NULL CHECK (status IN ('trial', 'active', 'past_due', 'suspended', 'cancelled')),
  interval TEXT NOT NULL CHECK (interval IN ('month', 'quarter', 'year')),
  seat_count BIGINT NOT NULL CHECK (seat_count >= 1),
  included_seats BIGINT NOT NULL CHECK (included_seats >= 1),
  trial_ends_at TEXT,
  current_period_start TEXT,
  current_period_end TEXT,
  cancel_at_period_end BIGINT NOT NULL DEFAULT 0,
  pending_plan_id TEXT CHECK (pending_plan_id IS NULL OR pending_plan_id IN ('lite', 'plus', 'pro', 'enterprise')),
  pending_seat_count BIGINT CHECK (pending_seat_count IS NULL OR pending_seat_count >= 1),
  pending_interval TEXT CHECK (pending_interval IS NULL OR pending_interval IN ('month', 'quarter', 'year')),
  setup_hours_entitled DOUBLE PRECISION NOT NULL DEFAULT 0,
  setup_hours_used DOUBLE PRECISION NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (org_id) REFERENCES organizations (id) ON DELETE CASCADE
);

CREATE TABLE browser_sessions (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  session_token_hash TEXT NOT NULL,
  csrf_token_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  last_used_at TEXT,
  active_org_id TEXT, user_agent TEXT,
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE channel_org_mappings (
  channel TEXT NOT NULL,
  channel_user_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  org_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (channel, channel_user_id),
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  FOREIGN KEY (org_id) REFERENCES organizations (id) ON DELETE CASCADE
);

CREATE TABLE composio_toolkits (
  id TEXT PRIMARY KEY NOT NULL,
  org_id TEXT NOT NULL,
  toolkit_slug TEXT NOT NULL,
  display_name TEXT NOT NULL,
  status TEXT NOT NULL,
  connected_account_id TEXT,
  session_id_enc TEXT,
  oauth_state_hash TEXT,
  cached_tools TEXT NOT NULL DEFAULT '[]',
  last_error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (org_id) REFERENCES organizations (id) ON DELETE CASCADE
);

CREATE TABLE composio_user_connections (
  id TEXT PRIMARY KEY NOT NULL,
  org_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  toolkit_id TEXT NOT NULL,
  status TEXT NOT NULL,
  connected_account_id TEXT,
  session_id_enc TEXT,
  oauth_state_hash TEXT,
  last_error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (org_id) REFERENCES organizations (id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  FOREIGN KEY (toolkit_id) REFERENCES composio_toolkits (id) ON DELETE CASCADE
);

CREATE TABLE email_change_tokens (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  new_email TEXT NOT NULL,
  token_hash TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  consumed_at TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE event_waitlist_entries (
  id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  waitlist TEXT NOT NULL,
  email TEXT NOT NULL,
  name TEXT NOT NULL,
  business_name TEXT NOT NULL,
  whatsapp TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (waitlist, email)
);

CREATE TABLE file_pins (
  org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  path TEXT NOT NULL,
  PRIMARY KEY (org_id, user_id, profile_id, path)
);

CREATE TABLE llm_turn_usage (
  org_id TEXT NOT NULL,
  bucket TEXT NOT NULL,
  arm TEXT NOT NULL,
  turns BIGINT NOT NULL DEFAULT 0,
  input_tokens BIGINT NOT NULL DEFAULT 0,
  output_tokens BIGINT NOT NULL DEFAULT 0,
  estimated_turns BIGINT NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (org_id, bucket, arm)
);

CREATE TABLE llm_usage_actor_stats (
  org_id TEXT NOT NULL,
  profile_id TEXT NOT NULL DEFAULT '',
  user_id TEXT NOT NULL DEFAULT '',
  request_count BIGINT NOT NULL DEFAULT 0,
  input_tokens BIGINT NOT NULL DEFAULT 0,
  output_tokens BIGINT NOT NULL DEFAULT 0,
  estimated_cost_usd DOUBLE PRECISION NOT NULL DEFAULT 0,
  tracked_since TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (org_id, profile_id, user_id)
);

CREATE TABLE llm_usage_daily_stats (
  org_id TEXT NOT NULL,
  day TEXT NOT NULL,
  model_id TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT '',
  request_count BIGINT NOT NULL DEFAULT 0,
  input_tokens BIGINT NOT NULL DEFAULT 0,
  output_tokens BIGINT NOT NULL DEFAULT 0,
  estimated_cost_usd DOUBLE PRECISION NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (org_id, day, model_id, provider)
);

CREATE TABLE llm_usage_model_stats (
  org_id TEXT NOT NULL,
  model_id TEXT NOT NULL,
  request_count BIGINT NOT NULL DEFAULT 0,
  input_tokens BIGINT NOT NULL DEFAULT 0,
  output_tokens BIGINT NOT NULL DEFAULT 0,
  estimated_cost_usd DOUBLE PRECISION NOT NULL DEFAULT 0,
  tracked_since TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (org_id, model_id)
);

CREATE TABLE llm_usage_stats (
  org_id TEXT NOT NULL,
  id TEXT NOT NULL,
  request_count BIGINT NOT NULL DEFAULT 0,
  input_tokens BIGINT NOT NULL DEFAULT 0,
  output_tokens BIGINT NOT NULL DEFAULT 0,
  estimated_cost_usd DOUBLE PRECISION NOT NULL DEFAULT 0,
  tracked_since TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (org_id, id)
);

CREATE TABLE managed_secrets (
  scope TEXT NOT NULL,
  name TEXT NOT NULL,
  source TEXT NOT NULL CHECK(source IN ('environment', 'settings')),
  encrypted_value TEXT,
  version BIGINT NOT NULL DEFAULT 1,
  PRIMARY KEY (scope, name)
);

CREATE TABLE mcp_servers (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  transport TEXT NOT NULL,
  config TEXT NOT NULL,
  enabled BIGINT DEFAULT 1 NOT NULL,
  status TEXT NOT NULL DEFAULT 'disconnected',
  last_error TEXT,
  cached_tools TEXT DEFAULT '[]' NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  org_id TEXT);

CREATE TABLE notification_destinations (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  channel TEXT NOT NULL,
  config TEXT NOT NULL,
  secret_hash TEXT NOT NULL,
  org_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (org_id) REFERENCES organizations (id) ON DELETE CASCADE
);

CREATE TABLE notification_webhook_deliveries (
  destination_id TEXT NOT NULL,
  event_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (destination_id, event_id),
  FOREIGN KEY (destination_id) REFERENCES notification_destinations (id) ON DELETE CASCADE
);

CREATE TABLE org_invites (
  id TEXT PRIMARY KEY NOT NULL,
  org_id TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL,
  token_hash TEXT NOT NULL,
  invited_by_user_id TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  accepted_at TEXT,
  revoked_at TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (org_id) REFERENCES organizations (id) ON DELETE CASCADE,
  FOREIGN KEY (invited_by_user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE org_llm_quota_reservations (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL,
  reserved_tokens BIGINT NOT NULL CHECK (reserved_tokens >= 0),
  created_at TEXT NOT NULL,
  FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE
);

CREATE TABLE org_members (
  org_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  role TEXT NOT NULL,
  user_context TEXT,
  created_at TEXT NOT NULL,
  PRIMARY KEY (org_id, user_id),
  FOREIGN KEY (org_id) REFERENCES organizations (id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE org_memory_proposals (
  id TEXT PRIMARY KEY NOT NULL,
  org_id TEXT NOT NULL,
  profile_id TEXT,
  session_id TEXT,
  proposed_by_user_id TEXT,
  bullet TEXT NOT NULL,
  source_document_ids TEXT,
  status TEXT NOT NULL,
  pinned BIGINT NOT NULL DEFAULT 0,
  reviewer_user_id TEXT,
  reviewed_at TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (org_id) REFERENCES organizations (id) ON DELETE CASCADE
);
