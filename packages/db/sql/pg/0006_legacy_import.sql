-- One row per SQLite database copied into this one by the legacy importer
-- (packages/db/src/pg/legacy-import.ts). A row here stops a second import.
CREATE TABLE legacy_sqlite_imports (
  id TEXT PRIMARY KEY NOT NULL,
  source_path TEXT NOT NULL,
  imported_at TEXT NOT NULL,
  table_counts TEXT NOT NULL
);
