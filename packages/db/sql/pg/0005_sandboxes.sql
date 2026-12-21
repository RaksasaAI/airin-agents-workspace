-- One row per SQL sandbox (a private `airin_sbx_*` schema for plugin and
-- agent SQL). On a Postgres server each sandbox logs in as its own role; the
-- role's password is kept here encrypted with the server's credential key.
-- PGlite sandboxes are separate embedded instances and have no row.
CREATE TABLE sql_sandboxes (
  schema_name TEXT PRIMARY KEY NOT NULL,
  kind TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  role_name TEXT,
  password_encrypted TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE UNIQUE INDEX idx_sql_sandboxes_owner ON sql_sandboxes (kind, owner_id);
