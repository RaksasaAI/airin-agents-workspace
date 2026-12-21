import type {
  AgentGroupMemoryChange,
  AgentGroupMessage,
} from "@airin/core/agent-groups";
import { groupSql, type StoredGroupSession } from "./agent-group-store";

/** A document the user attached, as the text the agents read. */
export interface GroupDocument {
  filename: string;
  /** Where a ZIP's files are in the group's shared folder, like uploads/ab12cd34. */
  folder?: string;
  /** An image's place in the group's shared folder, like uploads/ab12cd34.png. */
  path?: string;
  text: string;
}

interface MessageRow {
  author_profile_id: string | null;
  content: string;
  created_at: string;
  file_names: string;
  id: number;
  image_paths: string;
  memory_changes: string | null;
  thread_replies: number;
}

// The documents' file names (no path) or image paths, in attachment order.
const DOCUMENT_FIELD = (field: string, where: string) =>
  `(SELECT COALESCE(json_agg(d.value ->> '${field}' ORDER BY d.ord), '[]')::text
    FROM jsonb_array_elements(m.documents::jsonb) WITH ORDINALITY AS d (value, ord)
    WHERE d.value ->> 'path' ${where})`;

// Main messages carry their thread's reply count; thread messages carry none.
const MESSAGE_COLUMNS = `m.id, m.author_profile_id, m.content, m.created_at, m.memory_changes,
  ${DOCUMENT_FIELD("filename", "IS NULL")} AS file_names,
  ${DOCUMENT_FIELD("path", "IS NOT NULL")} AS image_paths,
  (SELECT count(*) FROM agent_group_messages t WHERE t.thread_root_id = m.id) AS thread_replies
  FROM agent_group_messages m`;

function toMessage(row: MessageRow): AgentGroupMessage {
  // SAFETY: file_names is built by json_agg over filename strings.
  const files = JSON.parse(row.file_names) as string[];
  // SAFETY: image_paths is built by json_agg over path strings.
  const images = JSON.parse(row.image_paths) as string[];

  // SAFETY: only this store writes memory_changes, from completed tool writes.
  const memoryChanges = JSON.parse(
    row.memory_changes ?? "[]"
  ) as AgentGroupMemoryChange[];

  return {
    authorProfileId: row.author_profile_id,
    content: row.content,
    createdAt: row.created_at,
    ...(files.length > 0 && { files }),
    id: row.id,
    ...(images.length > 0 && { images }),
    ...(memoryChanges.length > 0 && { memoryChanges }),
    threadReplies: row.thread_replies,
  };
}

function parseDocuments(documents: string): GroupDocument[] {
  // SAFETY: documents is only ever written by this store as a GroupDocument array.
  return JSON.parse(documents) as GroupDocument[];
}

/** The shared-folder paths of the images and ZIP folders posted in a session. */
export async function listGroupSessionUploads(
  orgId: string,
  sessionId: string
): Promise<string[]> {
  const sql = await groupSql(orgId);

  const rows = await sql.many<{ documents: string }>(
    "SELECT documents FROM agent_group_messages WHERE org_id = $1 AND session_id = $2 AND documents IS NOT NULL ORDER BY id",
    [orgId, sessionId]
  );

  return rows.flatMap((row) =>
    parseDocuments(row.documents).flatMap((d) => {
      const upload = d.path ?? d.folder;

      return upload ? [upload] : [];
    })
  );
}

/** The newest `limit` main-chat messages, oldest first; context reads omit notices before limiting. */
export async function listAgentGroupMessages(
  orgId: string,
  sessionId: string,
  limit = 200,
  includeNotices = true
): Promise<AgentGroupMessage[]> {
  const sql = await groupSql(orgId);

  const rows = await sql.many<MessageRow>(
    `SELECT * FROM (SELECT ${MESSAGE_COLUMNS}
      WHERE m.org_id = $1 AND m.session_id = $2 AND m.thread_root_id IS NULL
      ${includeNotices ? "" : "AND (m.author_profile_id IS NULL OR m.content <> '')"}
      ORDER BY m.id DESC LIMIT $3) latest ORDER BY id`,
    [orgId, sessionId, limit]
  );

  return rows.map(toMessage);
}

/** One main-chat message, or null when it is gone or sits inside a thread. */
export async function getAgentGroupMessage(
  orgId: string,
  sessionId: string,
  messageId: number
): Promise<AgentGroupMessage | null> {
  const sql = await groupSql(orgId);

  const row = await sql.one<MessageRow>(
    `SELECT ${MESSAGE_COLUMNS}
      WHERE m.org_id = $1 AND m.session_id = $2 AND m.id = $3 AND m.thread_root_id IS NULL`,
    [orgId, sessionId, messageId]
  );

  return row ? toMessage(row) : null;
}

/** The replies in one thread, oldest first. */
export async function listAgentGroupThreadMessages(
  orgId: string,
  sessionId: string,
  rootId: number
): Promise<AgentGroupMessage[]> {
  const sql = await groupSql(orgId);

  const rows = await sql.many<MessageRow>(
    `SELECT ${MESSAGE_COLUMNS}
      WHERE m.org_id = $1 AND m.session_id = $2 AND m.thread_root_id = $3 ORDER BY m.id`,
    [orgId, sessionId, rootId]
  );

  return rows.map(toMessage);
}

/** The text of the documents attached to these messages, by message id. */
export async function listGroupMessageDocuments(
  orgId: string,
  messageIds: number[]
): Promise<Map<number, GroupDocument[]>> {
  if (messageIds.length === 0) {
    return new Map();
  }

  const sql = await groupSql(orgId);

  const rows = await sql.many<{ documents: string; id: number }>(
    `SELECT id, documents FROM agent_group_messages
      WHERE org_id = $1 AND documents IS NOT NULL
      AND id IN (${messageIds.map((_, index) => `$${index + 2}`).join(",")})`,
    [orgId, ...messageIds]
  );

  return new Map(rows.map((row) => [row.id, parseDocuments(row.documents)]));
}

/**
 * Appends to a session and marks it as the latest activity. With `threadRootId`
 * the message joins that message's thread instead of the main chat. Throws once
 * the session or group is gone, which ends a run on a deleted conversation.
 */
export async function appendAgentGroupMessage(
  orgId: string,
  session: Pick<StoredGroupSession, "groupId" | "id">,
  authorProfileId: string | null,
  content: string,
  threadRootId?: number,
  documents: GroupDocument[] = [],
  memoryChanges: AgentGroupMemoryChange[] = []
): Promise<AgentGroupMessage> {
  const createdAt = new Date().toISOString();
  const files = documents.flatMap((d) => (d.path ? [] : [d.filename]));
  const images = documents.flatMap((d) => (d.path ? [d.path] : []));
  const sql = await groupSql(orgId);

  const id = await sql.transaction(async (tx) => {
    const inserted = await tx.one<{ id: number }>(
      `INSERT INTO agent_group_messages (org_id, group_id, session_id, author_profile_id, content,
        created_at, thread_root_id, documents, memory_changes)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
      [
        orgId,
        session.groupId,
        session.id,
        authorProfileId,
        content,
        createdAt,
        threadRootId ?? null,
        documents.length > 0 ? JSON.stringify(documents) : null,
        memoryChanges.length > 0 ? JSON.stringify(memoryChanges) : null,
      ]
    );

    await tx.run(
      "UPDATE agent_group_sessions SET updated_at = $1 WHERE id = $2",
      [createdAt, session.id]
    );

    return Number(inserted?.id);
  });

  return {
    authorProfileId,
    content,
    createdAt,
    ...(files.length > 0 && { files }),
    id,
    ...(images.length > 0 && { images }),
    ...(memoryChanges.length > 0 && { memoryChanges }),
    threadReplies: 0,
  };
}
