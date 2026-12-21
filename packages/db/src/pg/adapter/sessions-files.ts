import type { SqlClient } from "@airin/core/sql";
import type { DatabaseAdapter } from "../../types";
import { toAttachmentRecord } from "./mappers-1";
import { toArtifactOwnerRecord } from "./mappers-2";
import { toArtifactShareRecord } from "./mappers-3";
import type { ArtifactOwnerRow, ArtifactShareRow, AttachmentRow } from "./rows";
import { requireWritableSession } from "./sessions-core";

export type SessionFileMethods = Pick<
  DatabaseAdapter,
  | "createArtifactShare"
  | "deleteArtifactRecord"
  | "deleteAttachment"
  | "getActiveArtifactShareByPath"
  | "getArtifactRecord"
  | "getArtifactShareById"
  | "getArtifactShareByTokenHash"
  | "getAttachment"
  | "handOverSharedAttachments"
  | "insertAttachment"
  | "listArtifactRecords"
  | "listArtifactSharesForProfile"
  | "listAttachmentsForSession"
  | "listEphemeralAttachments"
  | "listFilePins"
  | "renameFilePins"
  | "revokeArtifactShare"
  | "setFilePinned"
  | "updateArtifactShareSnapshot"
  | "upsertArtifactRecord"
>;

/** Attachments of retired (app user) sessions are invisible to the adapter. */
const LIVE_ATTACHMENT =
  "NOT EXISTS (SELECT 1 FROM sessions WHERE sessions.id = attachments.session_id AND sessions.app_user_id IS NOT NULL)";

const SHARE_COLUMNS = `id, org_id, profile_id, source_path, filename, mime_type, size_bytes,
  token_hash, storage_path, created_by_user_id, created_at, revoked_at`;

// Gives each attachment of a session to another live session whose messages
// still name it, so purging the first one leaves the file in place. The new
// owner must be on the attachment's own profile, the only place the file can
// be read from, and that profile must belong to the caller's org. A session
// elsewhere that names the same id keeps nothing alive. An attachment nobody
// else names keeps its owner and is deleted with it.
const HAND_OVER_SHARED_ATTACHMENTS_SQL = `
  UPDATE attachments
  SET session_id = COALESCE(
    (
      SELECT s.id
      FROM sessions AS s
      JOIN profiles AS p ON p.id = s.profile_id
      JOIN session_messages AS m ON m.session_id = s.id
      WHERE p.org_id = $2
        AND s.profile_id = attachments.profile_id
        AND s.app_user_id IS NULL
        AND s.id != $1
        AND strpos(m.payload, '"attachmentId":"' || attachments.id || '"') > 0
      LIMIT 1
    ),
    session_id
  )
  WHERE session_id = $1 AND org_id = $2
`;

/** Matches `path` itself and everything under it as a folder. */
const PIN_PATH_MATCH =
  "(path = $3::text OR substr(path, 1, length($3::text) + 1) = $3::text || '/')";

export function createSessionFileMethods(sql: SqlClient): SessionFileMethods {
  return {
    async createArtifactShare(record) {
      await sql.run(
        `INSERT INTO artifact_shares (${SHARE_COLUMNS})
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          record.id,
          record.orgId,
          record.profileId,
          record.sourcePath,
          record.filename,
          record.mimeType,
          record.sizeBytes,
          record.tokenHash,
          record.storagePath,
          record.createdByUserId,
          record.createdAt,
          record.revokedAt,
        ]
      );
    },

    async deleteArtifactRecord(orgId, profileId, filename) {
      await sql.run(
        "DELETE FROM artifacts WHERE org_id = $1 AND profile_id = $2 AND filename = $3",
        [orgId, profileId, filename]
      );
    },

    async deleteAttachment(id) {
      return (
        (await sql.run(
          `DELETE FROM attachments WHERE id = $1 AND ${LIVE_ATTACHMENT}`,
          [id]
        )) > 0
      );
    },

    async getActiveArtifactShareByPath(orgId, profileId, sourcePath) {
      const row = await sql.one<ArtifactShareRow>(
        `SELECT ${SHARE_COLUMNS} FROM artifact_shares
        WHERE org_id = $1 AND profile_id = $2 AND source_path = $3 AND revoked_at IS NULL
        LIMIT 1`,
        [orgId, profileId, sourcePath]
      );

      return row ? toArtifactShareRecord(row) : null;
    },

    async getArtifactRecord(orgId, profileId, filename) {
      const row = await sql.one<ArtifactOwnerRow>(
        `SELECT
          org_id, profile_id, filename, session_id, user_id, channel, created_at,
          NULL AS user_name
        FROM artifacts
        WHERE org_id = $1 AND profile_id = $2 AND filename = $3`,
        [orgId, profileId, filename]
      );

      return row ? toArtifactOwnerRecord(row) : null;
    },

    async getArtifactShareById(orgId, profileId, shareId) {
      const row = await sql.one<ArtifactShareRow>(
        `SELECT ${SHARE_COLUMNS} FROM artifact_shares
        WHERE org_id = $1 AND profile_id = $2 AND id = $3
        LIMIT 1`,
        [orgId, profileId, shareId]
      );

      return row ? toArtifactShareRecord(row) : null;
    },

    async getArtifactShareByTokenHash(tokenHash) {
      const row = await sql.one<ArtifactShareRow>(
        `SELECT ${SHARE_COLUMNS} FROM artifact_shares
        WHERE token_hash = $1 AND revoked_at IS NULL
        LIMIT 1`,
        [tokenHash]
      );

      return row ? toArtifactShareRecord(row) : null;
    },

    async getAttachment(id) {
      const row = await sql.one<AttachmentRow>(
        `SELECT * FROM attachments WHERE id = $1 AND ${LIVE_ATTACHMENT}`,
        [id]
      );

      return row ? toAttachmentRecord(row) : null;
    },

    async handOverSharedAttachments(sessionId, orgId) {
      await sql.run(HAND_OVER_SHARED_ATTACHMENTS_SQL, [sessionId, orgId]);
    },

    async insertAttachment(record) {
      if (record.sessionId) {
        await requireWritableSession(sql, record.sessionId);
      }

      await sql.run(
        `INSERT INTO attachments (
          id, org_id, profile_id, session_id, channel, kind, filename,
          media_type, size_bytes, storage_path, created_at, ephemeral
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          record.id,
          record.orgId,
          record.profileId,
          record.sessionId,
          record.channel,
          record.kind,
          record.filename,
          record.mediaType,
          record.sizeBytes,
          record.storagePath,
          record.createdAt,
          record.ephemeral ? 1 : 0,
        ]
      );
    },

    async listArtifactRecords(orgId, profileId) {
      // SQLite read these through the primary key index, so by filename.
      const rows = await sql.many<ArtifactOwnerRow>(
        `SELECT
          a.org_id, a.profile_id, a.filename, a.session_id, a.user_id,
          a.channel, a.created_at,
          COALESCE(NULLIF(u.name, ''), u.email) AS user_name
        FROM artifacts a
        LEFT JOIN users u ON u.id = a.user_id
        WHERE a.org_id = $1 AND a.profile_id = $2
        ORDER BY a.filename`,
        [orgId, profileId]
      );

      return rows.map((row) => toArtifactOwnerRecord(row));
    },

    async listArtifactSharesForProfile(orgId, profileId) {
      // SQLite returned rowid (insertion) order.
      const rows = await sql.many<ArtifactShareRow>(
        `SELECT ${SHARE_COLUMNS} FROM artifact_shares
        WHERE org_id = $1 AND profile_id = $2
        ORDER BY created_at, id`,
        [orgId, profileId]
      );

      return rows.map((row) => toArtifactShareRecord(row));
    },

    async listAttachmentsForSession(sessionId) {
      const rows = await sql.many<AttachmentRow>(
        `SELECT * FROM attachments WHERE session_id = $1 AND ${LIVE_ATTACHMENT}
        ORDER BY created_at, id`,
        [sessionId]
      );

      return rows.map((row) => toAttachmentRecord(row));
    },

    async listEphemeralAttachments() {
      const rows = await sql.many<AttachmentRow>(
        `SELECT * FROM attachments WHERE ephemeral = 1 AND ${LIVE_ATTACHMENT}
        ORDER BY created_at, id`
      );

      return rows.map((row) => toAttachmentRecord(row));
    },

    async listFilePins(orgId, userId, profileId) {
      const rows = await sql.many<{ path: string }>(
        "SELECT path FROM file_pins WHERE org_id = $1 AND user_id = $2 AND profile_id = $3 ORDER BY path",
        [orgId, userId, profileId]
      );

      return rows.map((row) => row.path);
    },

    async renameFilePins(orgId, profileId, oldPath, newPath) {
      if (oldPath === newPath) {
        return;
      }

      await sql.transaction(async (tx) => {
        await tx.run(
          `INSERT INTO file_pins (org_id, user_id, profile_id, path)
          SELECT org_id, user_id, profile_id, $4::text || substr(path, length($3::text) + 1)
          FROM file_pins WHERE org_id = $1 AND profile_id = $2
          AND ${PIN_PATH_MATCH}
          ON CONFLICT DO NOTHING`,
          [orgId, profileId, oldPath, newPath]
        );
        await tx.run(
          `DELETE FROM file_pins WHERE org_id = $1 AND profile_id = $2
          AND ${PIN_PATH_MATCH}`,
          [orgId, profileId, oldPath]
        );
      });
    },

    async revokeArtifactShare(id, revokedAt) {
      return (
        (await sql.run(
          "UPDATE artifact_shares SET revoked_at = $1 WHERE id = $2 AND revoked_at IS NULL",
          [revokedAt, id]
        )) > 0
      );
    },

    async setFilePinned(orgId, userId, profileId, path, pinned) {
      await sql.run(
        pinned
          ? "INSERT INTO file_pins (org_id, user_id, profile_id, path) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING"
          : "DELETE FROM file_pins WHERE org_id = $1 AND user_id = $2 AND profile_id = $3 AND path = $4",
        [orgId, userId, profileId, path]
      );
    },

    async updateArtifactShareSnapshot(id, snapshot) {
      await sql.run(
        `UPDATE artifact_shares
        SET filename = $1, mime_type = $2, size_bytes = $3, storage_path = $4
        WHERE id = $5`,
        [
          snapshot.filename,
          snapshot.mimeType,
          snapshot.sizeBytes,
          snapshot.storagePath,
          id,
        ]
      );
    },

    async upsertArtifactRecord(record) {
      await sql.run(
        `INSERT INTO artifacts (
          org_id, profile_id, filename, session_id, user_id, channel, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)
        ON CONFLICT (org_id, profile_id, filename) DO UPDATE SET
          session_id = EXCLUDED.session_id,
          user_id = EXCLUDED.user_id,
          channel = EXCLUDED.channel,
          created_at = EXCLUDED.created_at`,
        [
          record.orgId,
          record.profileId,
          record.filename,
          record.sessionId,
          record.userId,
          record.channel,
          record.createdAt,
        ]
      );
    },
  };
}
