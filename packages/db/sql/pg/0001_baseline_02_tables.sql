-- Generated from the final SQLite schema (packages/db/src/migrate.ts) and
-- hand-checked. Edit by adding a new migration file, never in place.

CREATE TABLE org_plugins (
  org_id TEXT NOT NULL,
  plugin_id TEXT NOT NULL,
  selected_version TEXT,
  database_generation TEXT,
  lifecycle_state TEXT NOT NULL,
  revision BIGINT NOT NULL,
  pending_operation TEXT,
  last_lifecycle_error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (org_id, plugin_id),
  FOREIGN KEY (org_id) REFERENCES organizations (id) ON DELETE CASCADE
);

CREATE TABLE org_shared_resources (
  id TEXT PRIMARY KEY NOT NULL,
  org_id TEXT NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  resource_kind TEXT NOT NULL CHECK (resource_kind IN ('knowledge', 'skill', 'agent', 'tool', 'model')),
  resource_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (org_id, resource_kind, resource_id)
);

CREATE TABLE org_team_creation_requests (
  parent_org_id TEXT NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  request_id TEXT NOT NULL,
  request_hash TEXT NOT NULL,
  creator_user_id TEXT NOT NULL,
  admin_user_id TEXT NOT NULL,
  team_org_id TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  completed_at TEXT,
  PRIMARY KEY (parent_org_id, request_id)
);

CREATE TABLE password_reset_tokens (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  token_hash TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  consumed_at TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE platform_billing_settings (
  id BIGINT PRIMARY KEY NOT NULL CHECK (id = 1),
  trial_days BIGINT NOT NULL DEFAULT 14 CHECK (trial_days >= 0 AND trial_days <= 365),
  updated_at TEXT NOT NULL
);

CREATE TABLE plugin_releases (
  plugin_id TEXT NOT NULL,
  version TEXT NOT NULL,
  manifest TEXT NOT NULL,
  digest TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'legacy',
  created_at TEXT NOT NULL,
  PRIMARY KEY (plugin_id, version)
);

CREATE TABLE profile_change_events (
  id TEXT PRIMARY KEY NOT NULL,
  org_id TEXT NOT NULL,
  profile_id TEXT NOT NULL,
  actor_user_id TEXT,
  source TEXT NOT NULL,
  field TEXT NOT NULL,
  before_value TEXT,
  after_value TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (org_id) REFERENCES organizations (id) ON DELETE CASCADE,
  FOREIGN KEY (profile_id) REFERENCES profiles (id) ON DELETE CASCADE
);

CREATE TABLE profile_composio_toolkits (
  profile_id TEXT NOT NULL,
  toolkit_id TEXT NOT NULL,
  allowed_actions TEXT,
  PRIMARY KEY (profile_id, toolkit_id),
  FOREIGN KEY (profile_id) REFERENCES profiles (id) ON DELETE CASCADE,
  FOREIGN KEY (toolkit_id) REFERENCES composio_toolkits (id) ON DELETE CASCADE
);

CREATE TABLE profile_mcp_servers (
  profile_id TEXT NOT NULL,
  server_id TEXT NOT NULL,
  PRIMARY KEY (profile_id, server_id),
  FOREIGN KEY (profile_id) REFERENCES profiles (id) ON DELETE CASCADE,
  FOREIGN KEY (server_id) REFERENCES mcp_servers (id) ON DELETE CASCADE
);

CREATE TABLE skills (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  source_path TEXT NOT NULL,
  has_tool BIGINT DEFAULT 0 NOT NULL,
  disable_model_invocation BIGINT DEFAULT 0 NOT NULL,
  enabled BIGINT DEFAULT 1 NOT NULL,
  created_by TEXT NOT NULL DEFAULT 'bundled',
  plugin_id TEXT,
  plugin_key TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  org_id TEXT);

CREATE TABLE profile_skill_usage (
  org_id TEXT NOT NULL,
  profile_id TEXT NOT NULL,
  skill_id TEXT NOT NULL,
  view_count BIGINT NOT NULL DEFAULT 0,
  use_count BIGINT NOT NULL DEFAULT 0,
  patch_count BIGINT NOT NULL DEFAULT 0,
  last_viewed_at TEXT,
  last_used_at TEXT,
  last_patched_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (profile_id, skill_id),
  FOREIGN KEY (profile_id) REFERENCES profiles (id) ON DELETE CASCADE,
  FOREIGN KEY (skill_id) REFERENCES skills (id) ON DELETE CASCADE
);

CREATE TABLE profile_skills (
  profile_id TEXT NOT NULL,
  skill_id TEXT NOT NULL,
  PRIMARY KEY (profile_id, skill_id),
  FOREIGN KEY (profile_id) REFERENCES profiles (id) ON DELETE CASCADE,
  FOREIGN KEY (skill_id) REFERENCES skills (id) ON DELETE CASCADE
);

CREATE TABLE tools (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  handler_type TEXT NOT NULL,
  handler_config TEXT DEFAULT '{}' NOT NULL,
  plugin_id TEXT,
  plugin_key TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  org_id TEXT);

CREATE TABLE profile_tools (
  profile_id TEXT NOT NULL,
  tool_id TEXT NOT NULL,
  PRIMARY KEY (profile_id, tool_id),
  FOREIGN KEY (profile_id) REFERENCES profiles (id) ON DELETE CASCADE,
  FOREIGN KEY (tool_id) REFERENCES tools (id) ON DELETE CASCADE
);

CREATE TABLE regression_cases (
  id TEXT PRIMARY KEY NOT NULL,
  org_id TEXT NOT NULL,
  profile_id TEXT NOT NULL,
  source_type TEXT NOT NULL CHECK(source_type IN ('session', 'automation_run')),
  source_id TEXT NOT NULL,
  source_automation_id TEXT,
  input TEXT NOT NULL,
  expected_result TEXT NOT NULL,
  created_by_user_id TEXT,
  -- Set when the source chat was private; only this user and platform admins read it.
  private_to_user_id TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (org_id) REFERENCES organizations (id) ON DELETE CASCADE,
  FOREIGN KEY (profile_id) REFERENCES profiles (id) ON DELETE CASCADE,
  FOREIGN KEY (created_by_user_id) REFERENCES users (id) ON DELETE SET NULL,
  FOREIGN KEY (private_to_user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE regression_case_runs (
  id TEXT PRIMARY KEY NOT NULL,
  org_id TEXT NOT NULL,
  case_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('completed', 'failed')),
  output TEXT,
  error TEXT,
  verdict TEXT CHECK(verdict IN ('pass', 'fail')),
  verdict_by_user_id TEXT,
  verdict_at TEXT,
  created_by_user_id TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (org_id) REFERENCES organizations (id) ON DELETE CASCADE,
  FOREIGN KEY (case_id) REFERENCES regression_cases (id) ON DELETE CASCADE,
  FOREIGN KEY (created_by_user_id) REFERENCES users (id) ON DELETE SET NULL,
  FOREIGN KEY (verdict_by_user_id) REFERENCES users (id) ON DELETE SET NULL
);

CREATE TABLE session_messages (
  id TEXT PRIMARY KEY NOT NULL,
  session_id TEXT NOT NULL,
  seq BIGINT NOT NULL,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (session_id) REFERENCES sessions (id) ON DELETE CASCADE
);

CREATE TABLE session_user_order (
  session_id TEXT NOT NULL REFERENCES sessions (id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  sort_position BIGINT NOT NULL,
  PRIMARY KEY (session_id, user_id)
);

CREATE TABLE shared_agent_instances (
  profile_id TEXT PRIMARY KEY NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
  team_org_id TEXT NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  source_org_id TEXT NOT NULL,
  source_profile_id TEXT NOT NULL,
  publication_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (team_org_id, source_profile_id)
);

CREATE TABLE skill_proposals (
  supporting_files TEXT,
  id TEXT PRIMARY KEY NOT NULL,
  org_id TEXT NOT NULL,
  profile_id TEXT NOT NULL,
  session_id TEXT,
  proposed_by_user_id TEXT,
  action TEXT NOT NULL,
  skill_name TEXT NOT NULL,
  content TEXT,
  patch_old_string TEXT,
  patch_new_string TEXT,
  relative_path TEXT,
  consolidate_loser_skill_names TEXT,
  status TEXT NOT NULL,
  reviewer_user_id TEXT,
  reviewed_at TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (org_id) REFERENCES organizations (id) ON DELETE CASCADE
);

CREATE TABLE skill_suggestions (
  id TEXT PRIMARY KEY NOT NULL,
  org_id TEXT NOT NULL,
  profile_id TEXT NOT NULL,
  session_id TEXT,
  proposed_by_user_id TEXT,
  action TEXT NOT NULL,
  skill_name TEXT NOT NULL,
  content TEXT,
  patch_old_string TEXT,
  patch_new_string TEXT,
  status TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'post_turn_review',
  warnings TEXT,
  created_at TEXT NOT NULL,
  applied_at TEXT,
  FOREIGN KEY (org_id) REFERENCES organizations (id) ON DELETE CASCADE
);

CREATE TABLE skill_versions (
  id TEXT PRIMARY KEY NOT NULL,
  skill_id TEXT NOT NULL,
  version BIGINT NOT NULL,
  kind TEXT NOT NULL,
  content TEXT NOT NULL,
  note TEXT,
  actor_user_id TEXT,
  source TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (skill_id) REFERENCES skills (id) ON DELETE CASCADE
);

CREATE TABLE user_mfa_backup_codes (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE user_mfa_failures (
  user_id TEXT PRIMARY KEY NOT NULL,
  failure_count BIGINT NOT NULL,
  last_failure_at TEXT NOT NULL,
  locked_until TEXT,
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE user_passkey_challenges (
  challenge TEXT PRIMARY KEY NOT NULL,
  user_id TEXT,
  type TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE user_passkeys (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  credential_id TEXT NOT NULL,
  public_key TEXT NOT NULL,
  counter BIGINT NOT NULL DEFAULT 0,
  transports TEXT NOT NULL DEFAULT '[]',
  name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE waitlist_entries (
  id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  contact_name TEXT,
  business_name TEXT,
  business_type TEXT,
  whatsapp TEXT
);

CREATE TABLE workflows (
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

CREATE TABLE workflow_runs (
  id TEXT PRIMARY KEY NOT NULL,
  workflow_id TEXT NOT NULL,
  status TEXT NOT NULL,
  input TEXT,
  started_at TEXT NOT NULL,
  completed_at TEXT,
  output TEXT,
  error TEXT,
  FOREIGN KEY (workflow_id) REFERENCES workflows (id) ON DELETE CASCADE
);

CREATE TABLE workflow_run_steps (
  id TEXT PRIMARY KEY NOT NULL,
  run_id TEXT NOT NULL,
  step_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  status TEXT NOT NULL,
  input TEXT,
  output TEXT,
  error TEXT,
  started_at TEXT NOT NULL,
  completed_at TEXT,
  position BIGINT NOT NULL,
  FOREIGN KEY (run_id) REFERENCES workflow_runs (id) ON DELETE CASCADE
);

CREATE TABLE workspace_settings (
  id TEXT PRIMARY KEY NOT NULL,
  vision_model TEXT,
  transcription_model TEXT,
  image_model TEXT,
  coding_agent_harnesses TEXT NOT NULL DEFAULT '[]',
  selected_coding_agent_harness TEXT,
  coding_agent_provider_passthrough BIGINT NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL,
  org_id TEXT, automation_worker_poll_interval_ms BIGINT NOT NULL DEFAULT 300000);
