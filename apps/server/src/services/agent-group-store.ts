import { randomUUID } from "node:crypto";
import type { AgentGroup, AgentGroupSession } from "@airin/core/agent-groups";
import { getSharedSqlClient, type SqlClient } from "@airin/core/sql";
import { importLegacyAgentGroups } from "./agent-group-legacy-import";

// Latest main-chat message across the group's sessions, for the list preview.
const LAST_MESSAGE = (column: string) =>
  `(SELECT lm.${column} FROM agent_group_messages lm WHERE lm.group_id = g.id AND lm.thread_root_id IS NULL
    AND (lm.author_profile_id IS NULL OR lm.content <> '') ORDER BY lm.id DESC LIMIT 1)`;

const GROUP_COLUMNS = `g.id, g.name, g.brief, g.member_ids, g.handles, g.created_at, a.updated_at AS avatar_version,
  ${LAST_MESSAGE("content")} AS last_content,
  ${LAST_MESSAGE("author_profile_id")} AS last_author_profile_id,
  ${LAST_MESSAGE("created_at")} AS last_created_at
  FROM agent_groups g LEFT JOIN agent_group_avatars a ON a.group_id = g.id`;

// Joined to groups so every session read is scoped to the group's owner.
const SESSION_COLUMNS = `s.id, s.group_id, s.title, s.pinned, s.created_at, s.updated_at
  FROM agent_group_sessions s JOIN agent_groups g ON g.id = s.group_id`;

interface GroupRow {
  avatar_version: string | null;
  brief: string;
  created_at: string;
  handles: string;
  id: string;
  last_author_profile_id: string | null;
  last_content: string | null;
  last_created_at: string | null;
  member_ids: string;
  name: string;
}

interface SessionRow {
  created_at: string;
  group_id: string;
  id: string;
  pinned: number;
  title: string;
  updated_at: string;
}

/** A stored session; `active` belongs to the in-memory run state. */
export type StoredGroupSession = Omit<AgentGroupSession, "active">;

// Orgs whose old agent-groups.sqlite was already looked for, per client, so
// the import check runs once per org and a test's fresh client starts over.
let checked = new WeakMap<SqlClient, Map<string, Promise<void>>>();

/**
 * The database client, once the org's old SQLite file (if any) is imported.
 */
export async function groupSql(orgId: string): Promise<SqlClient> {
  const sql = getSharedSqlClient();
  let orgs = checked.get(sql);

  if (!orgs) {
    orgs = new Map();
    checked.set(sql, orgs);
  }

  let ready = orgs.get(orgId);

  if (!ready) {
    const pending = importLegacyAgentGroups(sql, orgId);
    ready = pending;
    orgs.set(orgId, pending);
    pending.catch(() => {
      if (orgs.get(orgId) === pending) {
        orgs.delete(orgId);
      }
    });
  }

  await ready;

  return sql;
}

/**
 * Forgets which orgs were checked for an old SQLite file, for a data restore:
 * a restored folder may bring one back. The rows themselves live in the main
 * database, whose client reconnects on its own.
 */
export function closeAgentGroupDatabases(): void {
  checked = new WeakMap();
}

function toGroup(row: GroupRow): AgentGroup {
  // SAFETY: member_ids is only ever written by this store as a JSON string array.
  const memberIds = JSON.parse(row.member_ids) as string[];

  return {
    avatarVersion: row.avatar_version,
    brief: row.brief,
    createdAt: row.created_at,
    // SAFETY: only this store writes handles, as a JSON object of strings.
    handles: JSON.parse(row.handles) as Record<string, string>,
    id: row.id,
    lastMessage:
      row.last_content === null || row.last_created_at === null
        ? null
        : {
            authorProfileId: row.last_author_profile_id,
            content: row.last_content,
            createdAt: row.last_created_at,
          },
    memberIds,
    name: row.name,
  };
}

function toSession(row: SessionRow): StoredGroupSession {
  return {
    createdAt: row.created_at,
    groupId: row.group_id,
    id: row.id,
    pinned: row.pinned === 1,
    title: row.title,
    updatedAt: row.updated_at,
  };
}

export async function listAgentGroups(
  orgId: string,
  ownerId: string
): Promise<AgentGroup[]> {
  const sql = await groupSql(orgId);

  const rows = await sql.many<GroupRow>(
    `SELECT ${GROUP_COLUMNS} WHERE g.org_id = $1 AND g.owner_user_id = $2 ORDER BY g.created_at DESC`,
    [orgId, ownerId]
  );

  return rows.map(toGroup);
}

export async function getAgentGroup(
  orgId: string,
  ownerId: string,
  groupId: string
): Promise<AgentGroup | null> {
  const sql = await groupSql(orgId);

  const row = await sql.one<GroupRow>(
    `SELECT ${GROUP_COLUMNS} WHERE g.id = $1 AND g.org_id = $2 AND g.owner_user_id = $3`,
    [groupId, orgId, ownerId]
  );

  return row ? toGroup(row) : null;
}

export async function createAgentGroup(
  orgId: string,
  ownerId: string,
  name: string,
  memberIds: string[],
  brief = "",
  handles: Record<string, string> = {}
): Promise<AgentGroup> {
  const group: AgentGroup = {
    avatarVersion: null,
    brief,
    createdAt: new Date().toISOString(),
    handles,
    id: randomUUID(),
    lastMessage: null,
    memberIds,
    name,
  };

  const sql = await groupSql(orgId);
  await sql.run(
    "INSERT INTO agent_groups (id, org_id, owner_user_id, name, brief, member_ids, handles, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)",
    [
      group.id,
      orgId,
      ownerId,
      group.name,
      brief,
      JSON.stringify(memberIds),
      JSON.stringify(handles),
      group.createdAt,
    ]
  );

  return group;
}

/**
 * Renames the group and replaces its members; false when it is not this
 * owner's. `handles` only adds: a saved handle is never changed or dropped.
 */
export async function updateAgentGroup(
  orgId: string,
  ownerId: string,
  groupId: string,
  name: string,
  memberIds: string[],
  brief = "",
  handles: Record<string, string> = {}
): Promise<boolean> {
  const sql = await groupSql(orgId);

  // jsonb `||` keeps the right side's keys, so saved handles win.
  return (
    (await sql.run(
      `UPDATE agent_groups SET name = $1, brief = $2, member_ids = $3,
        handles = ($4::text::jsonb || handles::jsonb)::text
        WHERE id = $5 AND org_id = $6 AND owner_user_id = $7`,
      [
        name,
        brief,
        JSON.stringify(memberIds),
        JSON.stringify(handles),
        groupId,
        orgId,
        ownerId,
      ]
    )) > 0
  );
}

/** Adds handles for members that have none; saved handles stay as they are. */
export async function addAgentGroupHandles(
  orgId: string,
  groupId: string,
  handles: Record<string, string>
): Promise<void> {
  const sql = await groupSql(orgId);
  await sql.run(
    "UPDATE agent_groups SET handles = ($1::text::jsonb || handles::jsonb)::text WHERE id = $2 AND org_id = $3",
    [JSON.stringify(handles), groupId, orgId]
  );
}

export async function deleteAgentGroup(
  orgId: string,
  ownerId: string,
  groupId: string
): Promise<boolean> {
  const sql = await groupSql(orgId);

  return await sql.transaction(async (tx) => {
    const removed =
      (await tx.run(
        "DELETE FROM agent_groups WHERE id = $1 AND org_id = $2 AND owner_user_id = $3",
        [groupId, orgId, ownerId]
      )) > 0;

    if (removed) {
      await tx.run(
        "DELETE FROM agent_group_rail_pins WHERE org_id = $1 AND item_id = $2",
        [orgId, groupId]
      );
    }

    return removed;
  });
}

/** Replaces the group's image; false when the group is not this owner's. */
export async function setAgentGroupAvatar(
  orgId: string,
  ownerId: string,
  groupId: string,
  mediaType: string,
  bytes: Uint8Array
): Promise<boolean> {
  const sql = await groupSql(orgId);

  return (
    (await sql.run(
      `INSERT INTO agent_group_avatars (group_id, media_type, bytes, updated_at)
        SELECT id, $1::text, $2::bytea, $3::text FROM agent_groups
          WHERE id = $4 AND org_id = $5 AND owner_user_id = $6
        ON CONFLICT (group_id) DO UPDATE SET media_type = EXCLUDED.media_type,
          bytes = EXCLUDED.bytes, updated_at = EXCLUDED.updated_at`,
      [mediaType, bytes, new Date().toISOString(), groupId, orgId, ownerId]
    )) > 0
  );
}

export async function getAgentGroupAvatar(
  orgId: string,
  ownerId: string,
  groupId: string
): Promise<{ bytes: Uint8Array; mediaType: string } | null> {
  const sql = await groupSql(orgId);

  const row = await sql.one<{ bytes: Uint8Array; media_type: string }>(
    `SELECT a.bytes, a.media_type FROM agent_group_avatars a
      JOIN agent_groups g ON g.id = a.group_id
      WHERE g.id = $1 AND g.org_id = $2 AND g.owner_user_id = $3`,
    [groupId, orgId, ownerId]
  );

  return row ? { bytes: row.bytes, mediaType: row.media_type } : null;
}

export async function deleteAgentGroupAvatar(
  orgId: string,
  ownerId: string,
  groupId: string
): Promise<boolean> {
  const sql = await groupSql(orgId);

  return (
    (await sql.run(
      `DELETE FROM agent_group_avatars WHERE group_id IN
        (SELECT id FROM agent_groups WHERE id = $1 AND org_id = $2 AND owner_user_id = $3)`,
      [groupId, orgId, ownerId]
    )) > 0
  );
}

export async function listRailPins(
  orgId: string,
  userId: string
): Promise<string[]> {
  const sql = await groupSql(orgId);

  // A re-pin takes a new seq, so the highest seq is the latest pin.
  const rows = await sql.many<{ item_id: string }>(
    "SELECT item_id FROM agent_group_rail_pins WHERE org_id = $1 AND user_id = $2 ORDER BY seq DESC",
    [orgId, userId]
  );

  return rows.map((row) => row.item_id);
}

export async function setRailPin(
  orgId: string,
  userId: string,
  itemId: string,
  pinned: boolean
): Promise<void> {
  const sql = await groupSql(orgId);

  await sql.run(
    pinned
      ? `INSERT INTO agent_group_rail_pins (org_id, user_id, item_id) VALUES ($1, $2, $3)
          ON CONFLICT (org_id, user_id, item_id) DO UPDATE
          SET seq = nextval(pg_get_serial_sequence('agent_group_rail_pins', 'seq'))`
      : "DELETE FROM agent_group_rail_pins WHERE org_id = $1 AND user_id = $2 AND item_id = $3",
    [orgId, userId, itemId]
  );
}

/** Latest activity first, like an agent's recent chats. */
export async function listGroupSessions(
  orgId: string,
  ownerId: string,
  groupId: string
): Promise<StoredGroupSession[]> {
  const sql = await groupSql(orgId);

  // The newest message id orders by activity exactly; timestamps can tie.
  const rows = await sql.many<SessionRow>(
    `SELECT ${SESSION_COLUMNS} WHERE s.group_id = $1 AND g.org_id = $2 AND g.owner_user_id = $3
      ORDER BY COALESCE((SELECT MAX(m.id) FROM agent_group_messages m WHERE m.session_id = s.id), 0) DESC,
        s.created_at DESC`,
    [groupId, orgId, ownerId]
  );

  return rows.map(toSession);
}

export async function getGroupSession(
  orgId: string,
  ownerId: string,
  groupId: string,
  sessionId: string
): Promise<StoredGroupSession | null> {
  const sql = await groupSql(orgId);

  const row = await sql.one<SessionRow>(
    `SELECT ${SESSION_COLUMNS}
      WHERE s.id = $1 AND s.group_id = $2 AND g.org_id = $3 AND g.owner_user_id = $4`,
    [sessionId, groupId, orgId, ownerId]
  );

  return row ? toSession(row) : null;
}

/** The group must already be checked as the owner's. */
export async function createGroupSession(
  orgId: string,
  groupId: string,
  title: string
): Promise<StoredGroupSession> {
  const now = new Date().toISOString();

  const session: StoredGroupSession = {
    createdAt: now,
    groupId,
    id: randomUUID(),
    pinned: false,
    title,
    updatedAt: now,
  };

  const sql = await groupSql(orgId);
  await sql.run(
    "INSERT INTO agent_group_sessions (id, org_id, group_id, title, pinned, created_at, updated_at) VALUES ($1, $2, $3, $4, 0, $5, $6)",
    [session.id, orgId, groupId, title, now, now]
  );

  return session;
}

export async function updateGroupSession(
  orgId: string,
  ownerId: string,
  groupId: string,
  sessionId: string,
  changes: { pinned?: boolean; title?: string }
): Promise<boolean> {
  const current = await getGroupSession(orgId, ownerId, groupId, sessionId);

  if (!current) {
    return false;
  }

  const sql = await groupSql(orgId);
  await sql.run(
    "UPDATE agent_group_sessions SET title = $1, pinned = $2 WHERE id = $3",
    [
      changes.title ?? current.title,
      (changes.pinned ?? current.pinned) ? 1 : 0,
      sessionId,
    ]
  );

  return true;
}

export async function deleteGroupSession(
  orgId: string,
  ownerId: string,
  groupId: string,
  sessionId: string
): Promise<boolean> {
  const sql = await groupSql(orgId);

  return (
    (await sql.run(
      `DELETE FROM agent_group_sessions WHERE id = $1 AND group_id IN
        (SELECT id FROM agent_groups WHERE id = $2 AND org_id = $3 AND owner_user_id = $4)`,
      [sessionId, groupId, orgId, ownerId]
    )) > 0
  );
}
