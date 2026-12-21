import type { SqlClient } from "@airin/core/sql";
import type { DatabaseAdapter } from "../../types";
import { likeContains, toSessionSummaryRecord } from "./mappers-1";
import type { SessionSummaryRow } from "./rows";

// Keyset paging on the sort columns. `position` is each row's place in the
// whole list, so the caller can tell when chats crossed a cursor between two
// page requests. The preview is read only for the rows of the page, after the
// LIMIT, because it parses message JSON.
//
// $1 profile, $2 channels JSON, $3-$6 cursor (pinned, updated_at, created_at,
// id), $7 limit (NULL = all), $8 session id, $9 LIKE pattern, $10 user id,
// $11 shared channels JSON, $12 user id for the per-user order.
// JSON params go through `::text::jsonb`: Bun.SQL JSON-encodes a string bound
// straight to a jsonb parameter, which turns the array into a string scalar.
const LIST_SESSION_SUMMARIES_SQL = `
  WITH summaries AS (
    SELECT
      s.id,
      s.profile_id,
      s.channel,
      s.created_at,
      s.title,
      s.pinned,
      s.parent_session_id,
      s.branch_message_index,
      o.sort_position,
      COUNT(m.id) AS message_count,
      GREATEST(
        COALESCE(MAX(m.created_at), s.created_at),
        COALESCE(s.updated_at, s.created_at)
      ) AS updated_at
    FROM sessions s
    LEFT JOIN session_user_order o ON o.session_id = s.id AND o.user_id = $12::text
    LEFT JOIN session_messages m ON m.session_id = s.id
    WHERE s.profile_id = $1
      AND s.channel IN (SELECT jsonb_array_elements_text($2::text::jsonb))
      AND ($8::text IS NULL OR s.id = $8::text)
      AND (
        $10::text IS NULL
        OR s.user_id = $10::text
        OR s.channel IN (SELECT jsonb_array_elements_text($11::text::jsonb))
        -- A sub_agent chat under a shared chat is a web chat, shared too.
        OR EXISTS (
          SELECT 1
          FROM sessions parent
          WHERE parent.id = s.parent_session_id
            AND s.branch_message_index IS NULL
            AND parent.channel IN (SELECT jsonb_array_elements_text($11::text::jsonb))
        )
      )
      AND s.app_user_id IS NULL
      -- A closed chat leaves Recents but a search or a lookup by id still finds it.
      AND (s.closed_at IS NULL OR $8::text IS NOT NULL OR $9::text IS NOT NULL)
      -- Only message text is searched: content is a string or an array of
      -- parts, and matching the raw JSON would let "role" hit every chat.
      -- ILIKE keeps SQLite's case-insensitive LIKE (which folded ASCII only).
      AND (
        $9::text IS NULL
        OR s.title ILIKE $9::text ESCAPE '\\'
        OR EXISTS (
          SELECT 1
          FROM session_messages sm
          WHERE sm.session_id = s.id
            AND (sm.payload::jsonb ->> 'role') IN ('user', 'assistant')
            AND (
              (
                jsonb_typeof(sm.payload::jsonb -> 'content') = 'string'
                AND (sm.payload::jsonb ->> 'content') ILIKE $9::text ESCAPE '\\'
              )
              OR (
                jsonb_typeof(sm.payload::jsonb -> 'content') = 'array'
                AND EXISTS (
                  SELECT 1
                  -- Postgres may evaluate this before the jsonb_typeof check,
                  -- and a string content cannot be expanded.
                  FROM jsonb_array_elements(
                    CASE
                      WHEN jsonb_typeof(sm.payload::jsonb -> 'content') = 'array'
                      THEN sm.payload::jsonb -> 'content'
                      ELSE '[]'::jsonb
                    END
                  ) AS part(value)
                  WHERE (part.value ->> 'type') = 'text'
                    AND (part.value ->> 'text') ILIKE $9::text ESCAPE '\\'
                )
              )
            )
        )
      )
    GROUP BY s.id, o.sort_position
    HAVING COUNT(m.id) > 0
  ),
  ranked AS (
    SELECT
      *,
      row_number() OVER (
        ORDER BY pinned DESC, updated_at DESC, created_at DESC, id DESC
      ) AS position
    FROM summaries
  ),
  page AS (
    SELECT * FROM ranked
    WHERE $6::text IS NULL
      OR (pinned, updated_at, created_at, id) < ($3::bigint, $4::text, $5::text, $6::text)
    ORDER BY position
    LIMIT $7::bigint
  )
  SELECT
    page.*,
    (
      SELECT payload
      FROM session_messages
      WHERE session_id = page.id
        AND (payload::jsonb ->> 'role') = 'user'
      ORDER BY seq ASC
      LIMIT 1
    ) AS first_user_payload
  FROM page
  ORDER BY position
`;

export function createSessionSummaryMethods(
  sql: SqlClient
): Pick<DatabaseAdapter, "listSessionSummaries"> {
  return {
    async listSessionSummaries(profileId, channels, options = {}) {
      const { after, limit, query, sessionId, sharedChannels, userId } =
        options;

      const rows = await sql.many<SessionSummaryRow>(
        LIST_SESSION_SUMMARIES_SQL,
        [
          profileId,
          JSON.stringify(channels),
          after ? Number(after.pinned) : null,
          after?.updatedAt ?? null,
          after?.createdAt ?? null,
          after?.id ?? null,
          // LIMIT NULL means no limit, as SQLite's negative LIMIT did.
          limit ?? null,
          sessionId ?? null,
          query ? likeContains(query) : null,
          userId ?? null,
          JSON.stringify(sharedChannels ?? []),
          userId ?? null,
        ]
      );

      return rows.map((row) => toSessionSummaryRecord(row));
    },
  };
}
