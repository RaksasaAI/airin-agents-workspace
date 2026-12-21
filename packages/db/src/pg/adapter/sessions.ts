import type { SqlClient } from "@airin/core/sql";
import type { DatabaseAdapter } from "../../types";
import { notPorted } from "./not-ported";

export type SessionMethods = Pick<
  DatabaseAdapter,
  | "appendMessagesForSession"
  | "createArtifactShare"
  | "deleteArtifactRecord"
  | "deleteAttachment"
  | "deleteMessagesForSession"
  | "deleteSession"
  | "getActiveArtifactShareByPath"
  | "getArtifactRecord"
  | "getArtifactShareById"
  | "getArtifactShareByTokenHash"
  | "getAttachment"
  | "getSession"
  | "getSessionQuestionnaire"
  | "getSessionTodos"
  | "handOverSharedAttachments"
  | "insertAttachment"
  | "listArtifactRecords"
  | "listArtifactSharesForProfile"
  | "listAttachmentsForSession"
  | "listChildSessions"
  | "listEphemeralAttachments"
  | "listFilePins"
  | "listMessagesForSession"
  | "listSessionSummaries"
  | "listSessions"
  | "listSessionsForUser"
  | "renameFilePins"
  | "renameSessionTitle"
  | "replaceMessagesForSession"
  | "revokeArtifactShare"
  | "setFilePinned"
  | "setSessionOrder"
  | "updateArtifactShareSnapshot"
  | "updateSessionClosedAt"
  | "updateSessionModel"
  | "updateSessionParent"
  | "updateSessionPinned"
  | "updateSessionQuestionnaire"
  | "updateSessionThinkingEffort"
  | "updateSessionTitle"
  | "updateSessionTodos"
  | "upsertArtifactRecord"
  | "upsertSession"
>;

export function createSessionMethods(_sql: SqlClient): SessionMethods {
  return notPorted<SessionMethods>([
    "appendMessagesForSession",
    "createArtifactShare",
    "deleteArtifactRecord",
    "deleteAttachment",
    "deleteMessagesForSession",
    "deleteSession",
    "getActiveArtifactShareByPath",
    "getArtifactRecord",
    "getArtifactShareById",
    "getArtifactShareByTokenHash",
    "getAttachment",
    "getSession",
    "getSessionQuestionnaire",
    "getSessionTodos",
    "handOverSharedAttachments",
    "insertAttachment",
    "listArtifactRecords",
    "listArtifactSharesForProfile",
    "listAttachmentsForSession",
    "listChildSessions",
    "listEphemeralAttachments",
    "listFilePins",
    "listMessagesForSession",
    "listSessionSummaries",
    "listSessions",
    "listSessionsForUser",
    "renameFilePins",
    "renameSessionTitle",
    "replaceMessagesForSession",
    "revokeArtifactShare",
    "setFilePinned",
    "setSessionOrder",
    "updateArtifactShareSnapshot",
    "updateSessionClosedAt",
    "updateSessionModel",
    "updateSessionParent",
    "updateSessionPinned",
    "updateSessionQuestionnaire",
    "updateSessionThinkingEffort",
    "updateSessionTitle",
    "updateSessionTodos",
    "upsertArtifactRecord",
    "upsertSession",
  ]);
}
