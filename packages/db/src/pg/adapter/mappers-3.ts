import type {
  StoredArtifactShareRecord,
  StoredBrowserSessionRecord,
  StoredRegressionCaseRecord,
  StoredRegressionCaseRunRecord,
} from "../../types";
import type { JsonValue } from "./mappers-1";
import type {
  ArtifactShareRow,
  BrowserSessionRow,
  RegressionCaseRow,
  RegressionCaseRunRow,
} from "./rows";

export function toArtifactShareRecord(
  row: ArtifactShareRow
): StoredArtifactShareRecord {
  return {
    createdAt: row.created_at,
    createdByUserId: row.created_by_user_id,
    filename: row.filename,
    id: row.id,
    mimeType: row.mime_type,
    orgId: row.org_id,
    profileId: row.profile_id,
    revokedAt: row.revoked_at,
    sizeBytes: row.size_bytes,
    sourcePath: row.source_path,
    storagePath: row.storage_path,
    tokenHash: row.token_hash,
  };
}

export const MAX_SESSION_USER_AGENT_LENGTH = 512;

/** Capped so a client cannot grow the session row with a huge header. */
export function capSessionUserAgent(userAgent: string | null | undefined) {
  const trimmed = userAgent?.trim();

  return trimmed ? trimmed.slice(0, MAX_SESSION_USER_AGENT_LENGTH) : null;
}

export function toRegressionCaseRecord(
  row: RegressionCaseRow
): StoredRegressionCaseRecord {
  return {
    createdAt: row.created_at,
    createdByUserId: row.created_by_user_id,
    expectedResult: row.expected_result,
    id: row.id,
    input: row.input,
    orgId: row.org_id,
    privateToUserId: row.private_to_user_id,
    profileId: row.profile_id,
    sourceAutomationId: row.source_automation_id,
    sourceId: row.source_id,
    // SAFETY: The table CHECK constrains this column to the union values.
    sourceType: row.source_type as StoredRegressionCaseRecord["sourceType"],
  };
}

export function toRegressionCaseRunRecord(
  row: RegressionCaseRunRow
): StoredRegressionCaseRunRecord {
  return {
    caseId: row.case_id,
    createdAt: row.created_at,
    createdByUserId: row.created_by_user_id,
    error: row.error,
    id: row.id,
    orgId: row.org_id,
    output: row.output,
    // SAFETY: The table CHECK constrains this column to the union values.
    status: row.status as StoredRegressionCaseRunRecord["status"],
    // SAFETY: The table CHECK constrains this column to the union values.
    verdict: row.verdict as StoredRegressionCaseRunRecord["verdict"],
    verdictAt: row.verdict_at,
    verdictByUserId: row.verdict_by_user_id,
  };
}

export function toBrowserSessionRecord(
  row: BrowserSessionRow
): StoredBrowserSessionRecord {
  return {
    activeOrgId: row.active_org_id ?? null,
    createdAt: row.created_at,
    csrfTokenHash: row.csrf_token_hash,
    expiresAt: row.expires_at,
    id: row.id,
    lastUsedAt: row.last_used_at,
    revokedAt: row.revoked_at,
    sessionTokenHash: row.session_token_hash,
    userAgent: row.user_agent ?? null,
    userId: row.user_id,
  };
}

export function parseJson(value: string): JsonValue {
  return JSON.parse(value);
}
