-- createSkillVersion numbers versions with MAX(version) + 1 under a row lock
-- on the skill. The baseline already creates this index, and the old SQLite
-- schema had the same unique index, so imported data cannot hold duplicates.
-- IF NOT EXISTS keeps this a no-op there and restores the guarantee on any
-- database where the index went missing (e.g. a hand-restored dump).
CREATE UNIQUE INDEX IF NOT EXISTS skill_versions_skill_version
  ON skill_versions (skill_id, version);
