import type { SqlClient, SqlParam } from "@airin/core/sql";
import type { DatabaseAdapter, StoredSessionMessageRecord } from "../../types";
import {
  parseAgentQuestionnaire,
  parseAgentTodos,
  toSessionMessageRecord,
  toSessionRecord,
} from "./mappers-1";
import type { SessionMessageRow, SessionRow } from "./rows";

export type SessionCoreMethods = Pick<
  DatabaseAdapter,
  | "appendMessagesForSession"
  | "deleteMessagesForSession"
  | "deleteSession"
  | "getSession"
  | "getSessionQuestionnaire"
  | "getSessionTodos"
  | "listChildSessions"
  | "listMessagesForSession"
  | "listSessions"
  | "listSessionsForUser"
  | "renameSessionTitle"
  | "replaceMessagesForSession"
  | "setSessionOrder"
  | "updateSessionClosedAt"
  | "updateSessionModel"
  | "updateSessionParent"
  | "updateSessionPinned"
  | "updateSessionQuestionnaire"
  | "updateSessionThinkingEffort"
  | "updateSessionTitle"
  | "updateSessionTodos"
  | "upsertSession"
>;

/** Rows per multi-row message INSERT; 5 params each stays far below 65535. */
const MESSAGE_INSERT_CHUNK = 500;

/**
 * Sessions owned by an app user (retired portal chats) are invisible to the
 * adapter: reads skip them and writes refuse them.
 */
export async function requireWritableSession(
  sql: SqlClient,
  sessionId: string
): Promise<void> {
  const retired = await sql.one(
    "SELECT 1 FROM sessions WHERE id = $1 AND app_user_id IS NOT NULL",
    [sessionId]
  );

  if (retired) {
    throw new Error("Session not found.");
  }
}

async function insertMessages(
  tx: SqlClient,
  sessionId: string,
  messages: StoredSessionMessageRecord[]
): Promise<void> {
  await requireWritableSession(tx, sessionId);

  for (let start = 0; start < messages.length; start += MESSAGE_INSERT_CHUNK) {
    const chunk = messages.slice(start, start + MESSAGE_INSERT_CHUNK);
    const params: SqlParam[] = [];

    const tuples = chunk.map((message, index) => {
      const base = index * 5;

      params.push(
        message.id,
        sessionId,
        message.seq,
        JSON.stringify(message.payload),
        message.createdAt
      );

      return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5})`;
    });

    await tx.run(
      `INSERT INTO session_messages (id, session_id, seq, payload, created_at) VALUES ${tuples.join(", ")}`,
      params
    );
  }
}

const DELETE_MESSAGES_SQL =
  "DELETE FROM session_messages WHERE session_id = $1 AND EXISTS (SELECT 1 FROM sessions WHERE sessions.id = session_messages.session_id AND sessions.app_user_id IS NULL)";

const updateSessionColumn = async (
  sql: SqlClient,
  column: string,
  value: SqlParam,
  sessionId: string
): Promise<boolean> =>
  (await sql.run(
    `UPDATE sessions SET ${column} = $1 WHERE id = $2 AND app_user_id IS NULL`,
    [value, sessionId]
  )) > 0;

export function createSessionCoreMethods(sql: SqlClient): SessionCoreMethods {
  return {
    async appendMessagesForSession(sessionId, messages) {
      await sql.transaction((tx) => insertMessages(tx, sessionId, messages));
    },

    async deleteMessagesForSession(sessionId) {
      await sql.run(DELETE_MESSAGES_SQL, [sessionId]);
    },

    async deleteSession(id) {
      return await sql.transaction(async (tx) => {
        await tx.run(
          "UPDATE sessions SET parent_session_id = NULL WHERE parent_session_id = $1",
          [id]
        );
        await tx.run("DELETE FROM session_user_order WHERE session_id = $1", [
          id,
        ]);

        return (
          (await tx.run(
            "DELETE FROM sessions WHERE id = $1 AND app_user_id IS NULL",
            [id]
          )) > 0
        );
      });
    },

    async getSession(id) {
      const row = await sql.one<SessionRow>(
        "SELECT * FROM sessions WHERE id = $1 AND app_user_id IS NULL",
        [id]
      );

      return row ? toSessionRecord(row) : null;
    },

    async getSessionQuestionnaire(sessionId) {
      const row = await sql.one<{ agent_questionnaire: string | null }>(
        "SELECT agent_questionnaire FROM sessions WHERE id = $1 AND app_user_id IS NULL",
        [sessionId]
      );

      return row ? parseAgentQuestionnaire(row.agent_questionnaire) : null;
    },

    async getSessionTodos(sessionId) {
      const row = await sql.one<{ agent_todos: string }>(
        "SELECT agent_todos FROM sessions WHERE id = $1 AND app_user_id IS NULL",
        [sessionId]
      );

      return row ? parseAgentTodos(row.agent_todos) : [];
    },

    async listChildSessions(parentSessionId) {
      // SQLite returned rowid (insertion) order; created_at, id is the
      // closest explicit equivalent.
      const rows = await sql.many<SessionRow>(
        "SELECT * FROM sessions WHERE parent_session_id = $1 AND app_user_id IS NULL ORDER BY created_at ASC, id ASC",
        [parentSessionId]
      );

      return rows.map((row) => toSessionRecord(row));
    },

    async listMessagesForSession(sessionId) {
      const rows = await sql.many<SessionMessageRow>(
        `SELECT * FROM session_messages
        WHERE session_id = $1 AND EXISTS (SELECT 1 FROM sessions WHERE sessions.id = session_messages.session_id AND sessions.app_user_id IS NULL)
        ORDER BY seq ASC`,
        [sessionId]
      );

      return rows.map((row) => toSessionMessageRecord(row));
    },

    async listSessions() {
      const rows = await sql.many<SessionRow>(
        "SELECT * FROM sessions WHERE app_user_id IS NULL ORDER BY created_at ASC, id ASC"
      );

      return rows.map((row) => toSessionRecord(row));
    },

    async listSessionsForUser(userId) {
      const rows = await sql.many<SessionRow>(
        "SELECT * FROM sessions WHERE user_id = $1 AND app_user_id IS NULL ORDER BY created_at ASC, id ASC",
        [userId]
      );

      return rows.map((row) => toSessionRecord(row));
    },

    async renameSessionTitle(sessionId, title) {
      return await updateSessionColumn(sql, "title", title, sessionId);
    },

    async replaceMessagesForSession(sessionId, messages) {
      await sql.transaction(async (tx) => {
        await requireWritableSession(tx, sessionId);
        await tx.run(DELETE_MESSAGES_SQL, [sessionId]);
        await insertMessages(tx, sessionId, messages);

        const updatedAt = messages.reduce(
          (latest, message) =>
            message.createdAt > latest ? message.createdAt : latest,
          new Date().toISOString()
        );

        await tx.run(
          "UPDATE sessions SET updated_at = $1 WHERE id = $2 AND app_user_id IS NULL",
          [updatedAt, sessionId]
        );
      });
    },

    async setSessionOrder(userId, sessionIds) {
      await sql.transaction(async (tx) => {
        for (const [index, sessionId] of sessionIds.entries()) {
          await tx.run(
            `INSERT INTO session_user_order (session_id, user_id, sort_position)
            VALUES ($1, $2, $3)
            ON CONFLICT (session_id, user_id) DO UPDATE SET sort_position = EXCLUDED.sort_position`,
            [sessionId, userId, index]
          );
        }
      });
    },

    async updateSessionClosedAt(sessionId, closedAt) {
      return await updateSessionColumn(sql, "closed_at", closedAt, sessionId);
    },

    async updateSessionModel(sessionId, model) {
      return await updateSessionColumn(sql, "model", model, sessionId);
    },

    async updateSessionParent(sessionId, parentSessionId) {
      return await updateSessionColumn(
        sql,
        "parent_session_id",
        parentSessionId,
        sessionId
      );
    },

    async updateSessionPinned(sessionId, pinned) {
      return await updateSessionColumn(
        sql,
        "pinned",
        pinned ? 1 : 0,
        sessionId
      );
    },

    async updateSessionQuestionnaire(sessionId, questionnaire) {
      await updateSessionColumn(
        sql,
        "agent_questionnaire",
        questionnaire ? JSON.stringify(questionnaire) : null,
        sessionId
      );
    },

    async updateSessionThinkingEffort(sessionId, effort) {
      return await updateSessionColumn(
        sql,
        "thinking_effort",
        effort,
        sessionId
      );
    },

    async updateSessionTitle(sessionId, title) {
      return (
        (await sql.run(
          "UPDATE sessions SET title = $1 WHERE id = $2 AND app_user_id IS NULL AND title IS NULL",
          [title, sessionId]
        )) > 0
      );
    },

    async updateSessionTodos(sessionId, todos) {
      await updateSessionColumn(
        sql,
        "agent_todos",
        JSON.stringify(todos),
        sessionId
      );
    },

    async upsertSession(record) {
      await requireWritableSession(sql, record.id);

      // org_id comes from the session's current profile on every upsert;
      // callers do not pass one, so it cannot drift from that profile.
      const orgId =
        (
          await sql.one<{ org_id: string | null }>(
            "SELECT org_id FROM profiles WHERE id = $1",
            [record.profileId]
          )
        )?.org_id ?? null;

      // org_id follows the profile's org. The profile move path keeps it in sync.
      await sql.run(
        `INSERT INTO sessions (id, profile_id, channel, created_at, updated_at, app_user_id, user_id, model, org_id, pinned, parent_session_id, branch_message_index, thinking_effort, coding_workspace_root, title)
        VALUES ($1, $2, $3, $4, $4, NULL, $5, $6, $7, $8, $9, $10, $11, $12, $13)
        ON CONFLICT (id) DO UPDATE SET
          profile_id = EXCLUDED.profile_id,
          channel = EXCLUDED.channel,
          user_id = COALESCE(EXCLUDED.user_id, sessions.user_id),
          model = EXCLUDED.model,
          org_id = EXCLUDED.org_id
        WHERE sessions.app_user_id IS NULL`,
        [
          record.id,
          record.profileId,
          record.channel,
          record.createdAt,
          record.userId ?? null,
          record.model,
          orgId,
          record.pinned ? 1 : 0,
          record.parentSessionId ?? null,
          record.branchMessageIndex ?? null,
          record.thinkingEffort ?? null,
          record.codingWorkspaceRoot ?? null,
          record.title ?? null,
        ]
      );
    },
  };
}
