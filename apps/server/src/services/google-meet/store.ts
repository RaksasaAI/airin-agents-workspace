import { randomUUID } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import {
  formatTranscript,
  type TranscriptSegment,
} from "@airin/core/google-meet";
import { getSharedSqlClient, type SqlClient } from "@airin/core/sql";
import { importLegacyMeetings } from "./store-legacy-import";

export type { Meeting } from "@airin/core/google-meet";

import type {
  MeetExtensionKey,
  Meeting,
  MeetingState,
} from "@airin/core/google-meet";

/** A paired browser stops working after this long without use. */
const EXTENSION_KEY_TTL_MS = 90 * 24 * 60 * 60_000;

/** Live keys one member can hold in one organization. */
const MAX_EXTENSION_KEYS = 20;

const MEETING_COLUMNS = `id, actor_id AS "actorId", profile_id AS "profileId", url, state,
  created_at AS "createdAt", updated_at AS "updatedAt", duration_minutes AS "durationMinutes",
  stop_requested AS "stopRequested", error, pending_seconds AS "pendingSeconds", title,
  source_name AS "sourceName"`;

const SEGMENT_COLUMNS = `sequence, id, text, received_at AS "receivedAt", speaker_id AS "speakerId",
  speaker_name AS "speakerName", start_ms AS "startMs", end_ms AS "endMs"`;

const EXTENSION_KEY_COLUMNS = `id, label, created_at AS "createdAt", last_used_at AS "lastUsedAt",
  expires_at AS "expiresAt"`;

const ACTIVE_STATES = "('queued','joining','recording','transcribing')";

// The legacy import running for a directory, shared by stores opened meanwhile.
const legacyImports = new Map<string, Promise<void>>();

/**
 * An organization's meetings in the shared Postgres database. Transcript
 * files stay in `directory/transcripts`. Every method is async; the first
 * call imports an old `meetings.sqlite` once and re-exports missing files.
 */
export class MeetingStore {
  private ready?: Promise<void>;

  constructor(
    private readonly directory: string,
    private readonly orgId: string,
    private readonly sql: SqlClient = getSharedSqlClient()
  ) {
    mkdirSync(directory, { mode: 0o700, recursive: true });
  }

  private open() {
    this.ready ??= (async () => {
      let legacy = legacyImports.get(this.directory);

      if (!legacy) {
        legacy = importLegacyMeetings(this.sql, this.directory, this.orgId);
        legacyImports.set(this.directory, legacy);
        // Only while it runs: a restored file is picked up by the next store.
        legacy
          .finally(() => legacyImports.delete(this.directory))
          .catch(() => undefined);
      }

      await legacy;
      await this.restoreTranscripts(false);
    })();
    // A failed open is retried on the next call.
    this.ready.catch(() => {
      this.ready = undefined;
    });

    return this.ready;
  }

  async create(
    url: string,
    actorId: string,
    profileId: string | undefined,
    durationMinutes: number
  ): Promise<Meeting> {
    if (
      !/^https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(url)
    ) {
      throw new Error(
        "Use a Google Meet link such as https://meet.google.com/abc-defg-hij"
      );
    }

    if (
      !Number.isInteger(durationMinutes) ||
      durationMinutes < 1 ||
      durationMinutes > 120
    ) {
      throw new Error("Meeting duration must be between 1 and 120 minutes");
    }

    await this.open();
    const id = randomUUID();

    try {
      await this.sql.run(
        "INSERT INTO google_meet_meetings (id,org_id,actor_id,profile_id,url,state,created_at,updated_at,duration_minutes) VALUES ($1,$2,$3,$4,$5,'queued',$6,$7,$8)",
        [
          id,
          this.orgId,
          actorId,
          profileId ?? null,
          url,
          Date.now(),
          Date.now(),
          durationMinutes,
        ]
      );
    } catch {
      throw new Error("An active meeting already exists in this organization");
    }

    return (await this.get(id))!;
  }

  async get(id: string): Promise<Meeting | null> {
    await this.open();

    return (await this.read(this.sql, id)) ?? null;
  }

  private read(sql: SqlClient, id: string) {
    return sql.one<Meeting>(
      `SELECT ${MEETING_COLUMNS} FROM google_meet_meetings WHERE id=$1 AND org_id=$2`,
      [id, this.orgId]
    );
  }

  async importFile(
    filename: string,
    content: string,
    actorId: string,
    profileId?: string
  ): Promise<Meeting> {
    await this.open();
    const id = randomUUID();

    try {
      await this.sql.transaction(async (tx) => {
        await tx.run(
          "INSERT INTO google_meet_meetings (id,org_id,actor_id,profile_id,url,state,created_at,updated_at,duration_minutes,source_name) VALUES ($1,$2,$3,$4,'',$5,$6,$7,0,$8)",
          [
            id,
            this.orgId,
            actorId,
            profileId ?? null,
            "finished",
            Date.now(),
            Date.now(),
            filename,
          ]
        );

        for (let offset = 0; offset < content.length; ) {
          let end = Math.min(offset + 32_000, content.length);

          if (
            end < content.length &&
            /[\uD800-\uDBFF]/.test(content[end - 1]!)
          ) {
            end--;
          }

          await tx.run(
            "INSERT INTO google_meet_segments (meeting_id,id,text,received_at) VALUES ($1,$2,$3,$4)",
            [id, `upload-${offset}`, content.slice(offset, end), Date.now()]
          );
          offset = end;
        }

        await this.saveTranscript(id, tx);
      });
    } catch (error) {
      rmSync(this.transcriptPath(id), { force: true });
      throw error;
    }

    return (await this.get(id))!;
  }

  /**
   * `pageOwnerId` adds that member's meetings without a profile (page imports
   * and captures) to a profile-scoped list.
   */
  async list(
    actorId: string | null = null,
    profileId: string | null = null,
    pageOwnerId: string | null = null
  ): Promise<Meeting[]> {
    await this.open();

    const rows = await this.sql.many<Meeting>(
      `SELECT ${MEETING_COLUMNS}, (SELECT substr(s.text, 1, 180) FROM google_meet_segments s
          WHERE s.meeting_id=m.id AND trim(s.text) != '' ORDER BY s.sequence LIMIT 1) AS preview
        FROM google_meet_meetings m WHERE m.org_id=$1 AND ($2::text IS NULL OR m.actor_id=$2)
          AND ($3::text IS NULL OR m.profile_id=$3 OR (m.profile_id IS NULL AND m.actor_id=$4::text))
        ORDER BY m.created_at DESC LIMIT 100`,
      [this.orgId, actorId, profileId, pageOwnerId]
    );

    return rows.map((meeting) => ({
      ...meeting,
      transcriptFile: existsSync(this.transcriptPath(meeting.id))
        ? `meeting-${meeting.id}.txt`
        : undefined,
    }));
  }

  async nextUntitled(id?: string) {
    await this.open();

    return (
      (await this.sql.one<{ id: string; text: string }>(
        `SELECT m.id, (SELECT string_agg(s.text, E'\\n' ORDER BY s.sequence) FROM google_meet_segments s
            WHERE s.meeting_id=m.id) AS text
          FROM google_meet_meetings m WHERE m.org_id=$1 AND ($2::text IS NULL OR m.id=$2)
            AND m.title IS NULL AND m.state IN ('finished','failed')
            AND EXISTS (SELECT 1 FROM google_meet_segments s WHERE s.meeting_id=m.id AND trim(s.text) != '')
          ORDER BY m.created_at DESC LIMIT 1`,
        [this.orgId, id ?? null]
      )) ?? null
    );
  }

  async setTitle(id: string, title: string) {
    await this.open();
    await this.sql.run(
      "UPDATE google_meet_meetings SET title=$1 WHERE id=$2 AND org_id=$3",
      [title, id, this.orgId]
    );
  }

  async recover() {
    await this.open();
    await this.sql.run(
      `UPDATE google_meet_meetings SET state='failed', error='Capture service restarted; partial transcript saved',updated_at=$1
        WHERE org_id=$2 AND state IN ${ACTIVE_STATES}`,
      [Date.now(), this.orgId]
    );
    await this.sql.run(
      "UPDATE google_meet_meetings SET pending_seconds=0 WHERE org_id=$1 AND state IN ('finished','failed')",
      [this.orgId]
    );
    await this.restoreTranscripts(true);
  }

  async update(id: string, state: MeetingState, error: string | null = null) {
    await this.open();
    await this.sql.run(
      "UPDATE google_meet_meetings SET state=$1,error=$2,updated_at=$3 WHERE id=$4 AND org_id=$5",
      [state, error, Date.now(), id, this.orgId]
    );
  }

  async setPending(id: string, seconds: number) {
    await this.open();
    await this.sql.run(
      "UPDATE google_meet_meetings SET pending_seconds=$1 WHERE id=$2 AND org_id=$3",
      [seconds, id, this.orgId]
    );
  }

  async stop(id: string) {
    await this.open();
    await this.sql.run(
      "UPDATE google_meet_meetings SET stop_requested=1 WHERE id=$1 AND org_id=$2",
      [id, this.orgId]
    );
  }

  async delete(id: string) {
    await this.open();
    await this.sql.transaction(async (tx) => {
      await lockMeeting(tx, id);
      const meeting = await this.read(tx, id);

      if (!(meeting && ["finished", "failed"].includes(meeting.state))) {
        throw new Error("Stop transcription before deleting this meeting");
      }

      rmSync(this.transcriptPath(id), { force: true });
      await tx.run("DELETE FROM google_meet_segments WHERE meeting_id=$1", [
        id,
      ]);
      await tx.run("DELETE FROM google_meet_meetings WHERE id=$1", [id]);
    });
  }

  async addSegment(meetingId: string, segment: TranscriptSegment) {
    if (!(await this.get(meetingId))) {
      throw new Error("Meeting not found");
    }

    await this.sql.run(
      `INSERT INTO google_meet_segments (meeting_id,id,text,received_at,speaker_id,speaker_name,start_ms,end_ms)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING`,
      [
        meetingId,
        segment.id,
        segment.text,
        segment.receivedAt,
        segment.speakerId ?? null,
        segment.speakerName ?? null,
        segment.startMs ?? null,
        segment.endMs ?? null,
      ]
    );
    await this.sql.transaction((tx) => this.saveTranscript(meetingId, tx));
  }

  private transcriptPath(id: string) {
    return join(this.directory, "transcripts", `meeting-${id}.txt`);
  }

  private async restoreTranscripts(overwrite: boolean) {
    const meetings = await this.sql.many<{ id: string }>(
      `SELECT m.id FROM google_meet_meetings m WHERE m.org_id=$1
        AND EXISTS (SELECT 1 FROM google_meet_segments s WHERE s.meeting_id=m.id)`,
      [this.orgId]
    );

    for (const meeting of meetings) {
      if (overwrite || !existsSync(this.transcriptPath(meeting.id))) {
        await this.sql.transaction((tx) => this.saveTranscript(meeting.id, tx));
      }
    }
  }

  /** Runs inside a transaction: `tx` must be one. */
  private async saveTranscript(id: string, tx: SqlClient) {
    // Serialize exports with segment writes so a concurrent reader cannot
    // replace a newer file with an older database snapshot.
    await lockMeeting(tx, id);

    const rows = await tx.many<TranscriptSegment>(
      `SELECT ${SEGMENT_COLUMNS} FROM google_meet_segments WHERE meeting_id=$1 ORDER BY sequence`,
      [id]
    );

    const imported = Boolean((await this.read(tx, id))?.sourceName);

    mkdirSync(join(this.directory, "transcripts"), {
      mode: 0o700,
      recursive: true,
    });
    const path = this.transcriptPath(id);
    const temporary = `${path}.${randomUUID()}.tmp`;

    try {
      writeFileSync(temporary, formatTranscript(rows, imported), {
        mode: 0o600,
      });
      renameSync(temporary, path);
    } finally {
      rmSync(temporary, { force: true });
    }
  }

  async transcript(id: string, after = 0) {
    await this.open();

    const rows = await this.sql.many<TranscriptSegment & { sequence: number }>(
      `SELECT ${SEGMENT_COLUMNS} FROM google_meet_segments s
        WHERE s.meeting_id=$1 AND s.sequence>$2
          AND EXISTS (SELECT 1 FROM google_meet_meetings m WHERE m.id=s.meeting_id AND m.org_id=$3)
        ORDER BY s.sequence LIMIT 2000`,
      [id, after, this.orgId]
    );

    let size = 0;

    // Bound transcript pages for HTTP responses and agent context.
    const end = rows.findIndex((row) => {
      size += JSON.stringify(row).length;

      return size > 500_000;
    });

    return end > 0 ? rows.slice(0, end) : rows;
  }

  /** Stores only the SHA-256 hash of the key. */
  async createExtensionKey(userId: string, keyHash: string, label: string) {
    await this.open();
    const id = randomUUID();
    const now = Date.now();

    await this.sql.transaction(async (tx) => {
      // Serializes concurrent adds by one member so the cap holds.
      await tx.one("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [
        `google-meet-keys:${this.orgId}:${userId}`,
      ]);

      const live = await tx.one<{ count: number }>(
        "SELECT count(*) AS count FROM google_meet_extension_keys WHERE org_id=$1 AND user_id=$2 AND revoked_at IS NULL AND expires_at>$3",
        [this.orgId, userId, now]
      );

      if ((live?.count ?? 0) >= MAX_EXTENSION_KEYS) {
        throw new Error("Remove a connected browser before adding another");
      }

      await tx.run(
        "INSERT INTO google_meet_extension_keys (id,org_id,user_id,key_hash,label,created_at,expires_at) VALUES ($1,$2,$3,$4,$5,$6,$7)",
        [
          id,
          this.orgId,
          userId,
          keyHash,
          label,
          now,
          now + EXTENSION_KEY_TTL_MS,
        ]
      );
    });

    return (await this.sql.one<MeetExtensionKey>(
      `SELECT ${EXTENSION_KEY_COLUMNS} FROM google_meet_extension_keys WHERE id=$1`,
      [id]
    ))!;
  }

  async findExtensionKey(keyHash: string) {
    await this.open();

    return (
      (await this.sql.one<{
        id: string;
        lastUsedAt: number | null;
        userId: string;
      }>(
        `SELECT id, user_id AS "userId", last_used_at AS "lastUsedAt" FROM google_meet_extension_keys
          WHERE org_id=$1 AND key_hash=$2 AND revoked_at IS NULL AND expires_at>$3`,
        [this.orgId, keyHash, Date.now()]
      )) ?? null
    );
  }

  /** Moves the expiry 90 days past this use. */
  async renewExtensionKey(id: string) {
    await this.open();
    const now = Date.now();

    await this.sql.run(
      "UPDATE google_meet_extension_keys SET last_used_at=$1,expires_at=$2 WHERE id=$3 AND org_id=$4 AND revoked_at IS NULL",
      [now, now + EXTENSION_KEY_TTL_MS, id, this.orgId]
    );
  }

  async listExtensionKeys(userId: string) {
    await this.open();

    return await this.sql.many<MeetExtensionKey>(
      `SELECT ${EXTENSION_KEY_COLUMNS} FROM google_meet_extension_keys
        WHERE org_id=$1 AND user_id=$2 AND revoked_at IS NULL AND expires_at>$3
        ORDER BY created_at DESC LIMIT ${MAX_EXTENSION_KEYS}`,
      [this.orgId, userId, Date.now()]
    );
  }

  /** Revokes one key, or every key of the user when `id` is null. */
  async revokeExtensionKeys(userId: string, id: string | null = null) {
    await this.open();

    return (
      (await this.sql.run(
        `UPDATE google_meet_extension_keys SET revoked_at=$1
          WHERE org_id=$2 AND user_id=$3 AND ($4::text IS NULL OR id=$4) AND revoked_at IS NULL`,
        [Date.now(), this.orgId, userId, id]
      )) > 0
    );
  }

  /** Kept for callers; the shared client stays open. */
  close() {
    // Nothing to release: the store holds no connection of its own.
  }
}

/** Serializes writers of one meeting's segments and transcript file. */
async function lockMeeting(tx: SqlClient, id: string) {
  await tx.one("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [
    `google-meet:${id}`,
  ]);
}
