-- Agent groups, formerly one agent-groups.sqlite per organization. Every row
-- carries org_id so reads stay scoped to the organization that wrote them.
CREATE TABLE agent_groups (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL,
  owner_user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  brief TEXT NOT NULL DEFAULT '',
  member_ids TEXT NOT NULL,
  handles TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);
CREATE INDEX agent_groups_owner ON agent_groups (org_id, owner_user_id, created_at);

CREATE TABLE agent_group_sessions (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL,
  group_id TEXT NOT NULL REFERENCES agent_groups (id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  pinned BIGINT NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX agent_group_sessions_group ON agent_group_sessions (group_id, updated_at);

CREATE TABLE agent_group_messages (
  id BIGSERIAL PRIMARY KEY,
  org_id TEXT NOT NULL,
  group_id TEXT NOT NULL REFERENCES agent_groups (id) ON DELETE CASCADE,
  session_id TEXT NOT NULL REFERENCES agent_group_sessions (id) ON DELETE CASCADE,
  author_profile_id TEXT,
  content TEXT NOT NULL,
  created_at TEXT NOT NULL,
  thread_root_id BIGINT,
  documents TEXT,
  memory_changes TEXT
);
CREATE INDEX agent_group_messages_session ON agent_group_messages (session_id, id);
CREATE INDEX agent_group_messages_thread ON agent_group_messages (thread_root_id, id);
CREATE INDEX agent_group_messages_group ON agent_group_messages (group_id, id);

CREATE TABLE agent_group_avatars (
  group_id TEXT PRIMARY KEY REFERENCES agent_groups (id) ON DELETE CASCADE,
  media_type TEXT NOT NULL,
  bytes BYTEA NOT NULL,
  updated_at TEXT NOT NULL
);

-- seq replaces SQLite's rowid: a re-pin takes a new value, so the highest
-- seq is the latest pin.
CREATE TABLE agent_group_rail_pins (
  org_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  item_id TEXT NOT NULL,
  seq BIGSERIAL NOT NULL,
  PRIMARY KEY (org_id, user_id, item_id)
);
