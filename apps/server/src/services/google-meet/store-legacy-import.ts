import { Database } from "bun:sqlite";
import { existsSync, renameSync } from "node:fs";
import { join } from "node:path";
import type { SqlClient, SqlParam } from "@airin/core/sql";

type LegacyRow = Record<string, SqlParam>;

const MEETING_COLUMNS =
  "id, org_id, actor_id, profile_id, url, state, created_at, updated_at, duration_minutes, stop_requested, error, pending_seconds, title, source_name";

const SEGMENT_COLUMNS =
  "meeting_id, id, text, received_at, speaker_id, speaker_name, start_ms, end_ms";

const KEY_COLUMNS =
  "id, org_id, user_id, key_hash, label, created_at, last_used_at, expires_at, revoked_at";

function placeholders(count: number) {
  return Array.from({ length: count }, (_, i) => `$${i + 1}`).join(",");
}

/**
 * Copies an organization's old `meetings.sqlite` into Postgres once, when the
 * organization has no Meet rows yet, then renames the file to
 * `meetings.sqlite.migrated` so it is never read again.
 */
export async function importLegacyMeetings(
  sql: SqlClient,
  directory: string,
  orgId: string
): Promise<void> {
  const path = join(directory, "meetings.sqlite");

  if (!existsSync(path)) {
    return;
  }

  const db = new Database(path, { readonly: true });
  let imported = false;

  try {
    const tenant = db
      .query<{ orgId: string }, []>("SELECT orgId FROM tenant WHERE id=1")
      .get();

    if (tenant && tenant.orgId !== orgId) {
      throw new Error("Meeting data belongs to another organization");
    }

    const meetings = db.query<LegacyRow, []>("SELECT * FROM meetings").all();

    // In sequence order, so the new sequence numbers keep the speech order.
    const segments = db
      .query<LegacyRow, []>("SELECT * FROM segments ORDER BY sequence")
      .all();

    const keys = db.query<LegacyRow, []>("SELECT * FROM extension_keys").all();

    imported = await sql.transaction(async (tx) => {
      // Two servers starting together must not both import the same file.
      await tx.one("SELECT pg_advisory_xact_lock(hashtext($1))", [
        `google-meet:${orgId}`,
      ]);

      const existing = await tx.one(
        `SELECT 1 FROM google_meet_meetings WHERE org_id=$1
          UNION ALL SELECT 1 FROM google_meet_extension_keys WHERE org_id=$1 LIMIT 1`,
        [orgId]
      );

      if (existing) {
        return false;
      }

      for (const m of meetings) {
        await tx.run(
          `INSERT INTO google_meet_meetings (${MEETING_COLUMNS}) VALUES (${placeholders(14)})`,
          [
            m.id,
            orgId,
            m.actorId,
            m.profileId ?? null,
            m.url,
            m.state,
            m.createdAt,
            m.updatedAt,
            m.durationMinutes,
            m.stopRequested ?? 0,
            m.error ?? null,
            m.pendingSeconds ?? 0,
            m.title ?? null,
            m.sourceName ?? null,
          ]
        );
      }

      for (const s of segments) {
        await tx.run(
          `INSERT INTO google_meet_segments (${SEGMENT_COLUMNS}) VALUES (${placeholders(8)})
            ON CONFLICT DO NOTHING`,
          [
            s.meetingId,
            s.id,
            s.text,
            s.receivedAt,
            s.speakerId ?? null,
            s.speakerName ?? null,
            s.startMs ?? null,
            s.endMs ?? null,
          ]
        );
      }

      for (const k of keys) {
        await tx.run(
          `INSERT INTO google_meet_extension_keys (${KEY_COLUMNS}) VALUES (${placeholders(9)})`,
          [
            k.id,
            orgId,
            k.userId,
            k.keyHash,
            k.label,
            k.createdAt,
            k.lastUsedAt ?? null,
            k.expiresAt,
            k.revokedAt ?? null,
          ]
        );
      }

      return true;
    });
  } finally {
    db.close();
  }

  if (imported) {
    renameSync(path, `${path}.migrated`);
  }
}
