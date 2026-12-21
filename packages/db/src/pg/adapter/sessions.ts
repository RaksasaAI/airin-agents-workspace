import type { SqlClient } from "@airin/core/sql";
import type { DatabaseAdapter } from "../../types";
import { createSessionCoreMethods } from "./sessions-core";
import { createSessionFileMethods } from "./sessions-files";
import { createSessionSummaryMethods } from "./sessions-summaries";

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

export function createSessionMethods(sql: SqlClient): SessionMethods {
  return {
    ...createSessionCoreMethods(sql),
    ...createSessionSummaryMethods(sql),
    ...createSessionFileMethods(sql),
  };
}
