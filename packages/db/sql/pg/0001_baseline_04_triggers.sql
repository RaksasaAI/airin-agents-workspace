-- Triggers ported from the SQLite schema. They are ENABLE ALWAYS so they still
-- fire when tests switch session_replication_role to replica to skip foreign
-- key checks (the same permissiveness the SQLite test adapter had).

CREATE FUNCTION audit_events_append_only() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'audit_events are append-only';
END;
$$;

CREATE TRIGGER audit_events_no_delete
BEFORE DELETE ON audit_events
FOR EACH ROW EXECUTE FUNCTION audit_events_append_only();

CREATE TRIGGER audit_events_no_update
BEFORE UPDATE ON audit_events
FOR EACH ROW EXECUTE FUNCTION audit_events_append_only();

CREATE FUNCTION profiles_after_delete() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM shared_agent_instances WHERE profile_id = OLD.id;
  DELETE FROM org_shared_resources
    WHERE resource_kind = 'agent' AND resource_id = OLD.id;
  RETURN OLD;
END;
$$;

CREATE TRIGGER profiles_after_delete
AFTER DELETE ON profiles
FOR EACH ROW EXECUTE FUNCTION profiles_after_delete();

CREATE FUNCTION unpublish_deleted_source() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM org_shared_resources
    WHERE resource_kind = TG_ARGV[0] AND resource_id = OLD.id;
  RETURN OLD;
END;
$$;

CREATE TRIGGER skills_unpublish_deleted_source
AFTER DELETE ON skills
FOR EACH ROW EXECUTE FUNCTION unpublish_deleted_source('skill');

CREATE TRIGGER tools_unpublish_deleted_source
AFTER DELETE ON tools
FOR EACH ROW EXECUTE FUNCTION unpublish_deleted_source('tool');

ALTER TABLE audit_events ENABLE ALWAYS TRIGGER audit_events_no_delete;
ALTER TABLE audit_events ENABLE ALWAYS TRIGGER audit_events_no_update;
ALTER TABLE profiles ENABLE ALWAYS TRIGGER profiles_after_delete;
ALTER TABLE skills ENABLE ALWAYS TRIGGER skills_unpublish_deleted_source;
ALTER TABLE tools ENABLE ALWAYS TRIGGER tools_unpublish_deleted_source;
