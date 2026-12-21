import { Database } from "bun:sqlite";
import { existsSync, renameSync } from "node:fs";
import { join } from "node:path";
import { getOrgConfigDir } from "@airin/core";
import type { SqlClient } from "@airin/core/sql";

type Row = Record<string, string | number | Uint8Array | null>;

/**
 * Copies an org's old agent-groups.sqlite into Postgres once, when the org has
 * no groups or pins there yet, then renames the file to `.migrated`. Message
 * ids are renumbered (the old ones were per file), so thread roots are mapped.
 */
export async function importLegacyAgentGroups(
  sql: SqlClient,
  orgId: string
): Promise<void> {
  const path = join(getOrgConfigDir(orgId), "agent-groups.sqlite");

  if (!existsSync(path)) {
    return;
  }

  const db = new Database(path, { readonly: true });

  try {
    await sql.transaction(async (tx) => {
      // Two servers starting together must not both import the same file.
      await tx.one("SELECT pg_advisory_xact_lock(hashtext($1))", [
        `agent-groups:${orgId}`,
      ]);

      const existing = await tx.one(
        `SELECT 1 FROM agent_groups WHERE org_id = $1
          UNION ALL SELECT 1 FROM agent_group_rail_pins WHERE org_id = $1 LIMIT 1`,
        [orgId]
      );

      if (!existing) {
        await copyRows(db, tx, orgId);
      }
    });
  } finally {
    db.close();
  }

  renameSync(path, `${path}.migrated`);
}

// Files from older releases lack later columns; those read as their default.
function column(db: Database, table: string, name: string, fallback: string) {
  const columns = db
    .query<{ name: string }, []>(`PRAGMA table_info(${table})`)
    .all();

  return columns.some((c) => c.name === name) ? name : `${fallback} AS ${name}`;
}

async function copyRows(db: Database, tx: SqlClient, orgId: string) {
  const all = (query: string) => db.query<Row, []>(query).all();

  for (const g of all(
    `SELECT id, owner_user_id, name, ${column(db, "groups", "brief", "''")},
      member_ids, ${column(db, "groups", "handles", "'{}'")}, created_at FROM groups`
  )) {
    await tx.run(
      "INSERT INTO agent_groups (id, org_id, owner_user_id, name, brief, member_ids, handles, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)",
      [
        g.id,
        orgId,
        g.owner_user_id,
        g.name,
        g.brief,
        g.member_ids,
        g.handles,
        g.created_at,
      ]
    );
  }

  for (const s of all("SELECT * FROM group_sessions")) {
    await tx.run(
      "INSERT INTO agent_group_sessions (id, org_id, group_id, title, pinned, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7)",
      [s.id, orgId, s.group_id, s.title, s.pinned, s.created_at, s.updated_at]
    );
  }

  const ids = new Map<number, number>();

  // Roots come before their replies, so a reply's root is already mapped.
  for (const m of all(
    `SELECT id, group_id, session_id, author_profile_id, content, created_at,
      ${column(db, "messages", "thread_root_id", "NULL")},
      ${column(db, "messages", "documents", "NULL")},
      ${column(db, "messages", "memory_changes", "NULL")} FROM messages ORDER BY id`
  )) {
    const root =
      m.thread_root_id === null ? null : ids.get(Number(m.thread_root_id));

    const inserted = await tx.one<{ id: number }>(
      `INSERT INTO agent_group_messages (org_id, group_id, session_id, author_profile_id, content,
        created_at, thread_root_id, documents, memory_changes)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
      [
        orgId,
        m.group_id,
        m.session_id,
        m.author_profile_id,
        m.content,
        m.created_at,
        root ?? null,
        m.documents,
        m.memory_changes,
      ]
    );

    ids.set(Number(m.id), Number(inserted?.id));
  }

  for (const a of all("SELECT * FROM group_avatars")) {
    await tx.run(
      "INSERT INTO agent_group_avatars (group_id, media_type, bytes, updated_at) VALUES ($1, $2, $3, $4)",
      [a.group_id, a.media_type, a.bytes, a.updated_at]
    );
  }

  // Oldest pin first, so the newest gets the highest seq.
  for (const p of all("SELECT * FROM rail_pins ORDER BY rowid")) {
    await tx.run(
      "INSERT INTO agent_group_rail_pins (org_id, user_id, item_id) VALUES ($1, $2, $3)",
      [orgId, p.user_id, p.item_id]
    );
  }
}
