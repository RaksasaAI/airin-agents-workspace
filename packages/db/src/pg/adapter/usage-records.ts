import type { SqlClient } from "@airin/core/sql";
import { WORKSPACE_SETTINGS_ID } from "../../constants";
import type {
  DatabaseAdapter,
  StoredPlatformBillingSettingsRecord,
  StoredWaitlistEntry,
} from "../../types";
import {
  toAuditEventRecord,
  toBillingSubscriptionRecord,
  toWorkspaceSettingsRecord,
} from "./mappers-2";
import { toRegressionCaseRecord, toRegressionCaseRunRecord } from "./mappers-3";
import type {
  AuditEventRow,
  BillingSubscriptionRow,
  RegressionCaseRow,
  RegressionCaseRunRow,
  WorkspaceSettingsRow,
} from "./rows";

export type UsageRecordMethods = Pick<
  DatabaseAdapter,
  | "createAuditEvent"
  | "createEventWaitlistEntry"
  | "createRegressionCase"
  | "createRegressionCaseRun"
  | "createWaitlistEntry"
  | "getBillingSubscription"
  | "getPlatformBillingSettings"
  | "getRegressionCase"
  | "getRegressionCaseRun"
  | "getWorkspaceSettings"
  | "listAuditEvents"
  | "listEventWaitlistEntries"
  | "listRegressionCasesForProfile"
  | "listWaitlistEntries"
  | "setRegressionCaseRunVerdict"
  | "upsertBillingSubscription"
  | "upsertPlatformBillingSettings"
  | "upsertWorkspaceSettings"
>;

const MAX_BIGINT = "9223372036854775807";

const billingColumns = `
  org_id, plan_id, status, "interval", seat_count, included_seats,
  trial_ends_at, current_period_start, current_period_end,
  cancel_at_period_end, pending_plan_id, pending_seat_count, pending_interval,
  setup_hours_entitled, setup_hours_used, created_at, updated_at
`;

const upsertBillingSubscriptionSql = `
  INSERT INTO billing_subscriptions (${billingColumns})
  VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
  ON CONFLICT (org_id) DO UPDATE SET
    plan_id = EXCLUDED.plan_id,
    status = EXCLUDED.status,
    "interval" = EXCLUDED."interval",
    seat_count = EXCLUDED.seat_count,
    included_seats = EXCLUDED.included_seats,
    trial_ends_at = EXCLUDED.trial_ends_at,
    current_period_start = EXCLUDED.current_period_start,
    current_period_end = EXCLUDED.current_period_end,
    cancel_at_period_end = EXCLUDED.cancel_at_period_end,
    pending_plan_id = EXCLUDED.pending_plan_id,
    pending_seat_count = EXCLUDED.pending_seat_count,
    pending_interval = EXCLUDED.pending_interval,
    setup_hours_entitled = EXCLUDED.setup_hours_entitled,
    setup_hours_used = EXCLUDED.setup_hours_used,
    updated_at = EXCLUDED.updated_at
`;

const createWaitlistEntrySql = `
  INSERT INTO waitlist_entries (
    email, created_at, contact_name, business_name, business_type, whatsapp
  )
  VALUES ($1, $2, $3, $4, $5, $6)
  ON CONFLICT (email) DO UPDATE SET
    contact_name = EXCLUDED.contact_name,
    business_name = EXCLUDED.business_name,
    business_type = EXCLUDED.business_type,
    whatsapp = EXCLUDED.whatsapp
  WHERE waitlist_entries.contact_name IS NULL
    AND waitlist_entries.business_name IS NULL
    AND waitlist_entries.business_type IS NULL
    AND waitlist_entries.whatsapp IS NULL
`;

const upsertWorkspaceSettingsSql = `
  INSERT INTO workspace_settings (
    id, vision_model, transcription_model, image_model, coding_agent_harnesses,
    selected_coding_agent_harness, coding_agent_provider_passthrough,
    automation_worker_poll_interval_ms, updated_at
  )
  VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
  ON CONFLICT (id) DO UPDATE SET
    vision_model = EXCLUDED.vision_model,
    transcription_model = EXCLUDED.transcription_model,
    image_model = EXCLUDED.image_model,
    coding_agent_harnesses = EXCLUDED.coding_agent_harnesses,
    selected_coding_agent_harness = EXCLUDED.selected_coding_agent_harness,
    coding_agent_provider_passthrough = EXCLUDED.coding_agent_provider_passthrough,
    automation_worker_poll_interval_ms = EXCLUDED.automation_worker_poll_interval_ms,
    updated_at = EXCLUDED.updated_at
`;

export function createUsageRecordMethods(sql: SqlClient): UsageRecordMethods {
  return {
    async createAuditEvent(record) {
      await sql.run(
        `INSERT INTO audit_events (
          id, actor_user_id, org_id, action, resource_type, resource_id,
          metadata, request_id, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          record.id,
          record.actorUserId,
          record.orgId,
          record.action,
          record.resourceType,
          record.resourceId,
          JSON.stringify(record.metadata),
          record.requestId,
          record.createdAt,
        ]
      );
    },

    async createEventWaitlistEntry(entry, createdAt) {
      await sql.run(
        `INSERT INTO event_waitlist_entries (
          waitlist, email, name, business_name, whatsapp, created_at
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT DO NOTHING`,
        [
          entry.waitlist,
          entry.email,
          entry.name,
          entry.businessName,
          entry.whatsapp,
          createdAt,
        ]
      );
    },

    async createRegressionCase(record) {
      await sql.run(
        `INSERT INTO regression_cases (
          id, org_id, profile_id, source_type, source_id, source_automation_id,
          input, expected_result, created_by_user_id, private_to_user_id, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          record.id,
          record.orgId,
          record.profileId,
          record.sourceType,
          record.sourceId,
          record.sourceAutomationId,
          record.input,
          record.expectedResult,
          record.createdByUserId,
          record.privateToUserId,
          record.createdAt,
        ]
      );
    },

    async createRegressionCaseRun(record) {
      await sql.run(
        `INSERT INTO regression_case_runs (
          id, org_id, case_id, status, output, error, verdict, verdict_by_user_id,
          verdict_at, created_by_user_id, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          record.id,
          record.orgId,
          record.caseId,
          record.status,
          record.output,
          record.error,
          record.verdict,
          record.verdictByUserId,
          record.verdictAt,
          record.createdByUserId,
          record.createdAt,
        ]
      );
    },

    async createWaitlistEntry(entry, createdAt) {
      await sql.run(createWaitlistEntrySql, [
        entry.email,
        createdAt,
        entry.contactName,
        entry.businessName,
        entry.businessType,
        entry.whatsapp,
      ]);
    },

    async getBillingSubscription(orgId) {
      const row = await sql.one<BillingSubscriptionRow>(
        `SELECT ${billingColumns} FROM billing_subscriptions WHERE org_id = $1 LIMIT 1`,
        [orgId]
      );

      return row ? toBillingSubscriptionRecord(row) : null;
    },

    async getPlatformBillingSettings() {
      const row = await sql.one<{ trial_days: number; updated_at: string }>(
        "SELECT trial_days, updated_at FROM platform_billing_settings WHERE id = 1 LIMIT 1"
      );

      if (!row) {
        return {
          trialDays: 14,
          updatedAt: "1970-01-01T00:00:00.000Z",
        } satisfies StoredPlatformBillingSettingsRecord;
      }

      return { trialDays: row.trial_days, updatedAt: row.updated_at };
    },

    async getRegressionCase(orgId, profileId, caseId) {
      const row = await sql.one<RegressionCaseRow>(
        `SELECT * FROM regression_cases
         WHERE org_id = $1 AND profile_id = $2 AND id = $3
         LIMIT 1`,
        [orgId, profileId, caseId]
      );

      return row ? toRegressionCaseRecord(row) : null;
    },

    async getRegressionCaseRun(orgId, caseId, runId) {
      const row = await sql.one<RegressionCaseRunRow>(
        `SELECT * FROM regression_case_runs
         WHERE org_id = $1 AND case_id = $2 AND id = $3
         LIMIT 1`,
        [orgId, caseId, runId]
      );

      return row ? toRegressionCaseRunRecord(row) : null;
    },

    async getWorkspaceSettings() {
      const row = await sql.one<WorkspaceSettingsRow>(
        "SELECT * FROM workspace_settings WHERE id = $1",
        [WORKSPACE_SETTINGS_ID]
      );

      return row ? toWorkspaceSettingsRecord(row) : null;
    },

    async listAuditEvents(options = {}) {
      const rows = await sql.many<AuditEventRow>(
        `SELECT
          id, actor_user_id, org_id, action, resource_type, resource_id,
          metadata, request_id, created_at
        FROM audit_events
        WHERE ($1::text IS NULL OR org_id = $1::text)
          AND ($2::text IS NULL OR action = $2::text)
        ORDER BY created_at COLLATE "C" DESC, id COLLATE "C" DESC
        LIMIT $3 OFFSET $4`,
        [
          options.orgId ?? null,
          options.action ?? null,
          options.limit ?? 100,
          options.offset ?? 0,
        ]
      );

      return rows.map(toAuditEventRecord);
    },

    async listEventWaitlistEntries(waitlist, before, limit) {
      return await sql.many<StoredWaitlistEntry>(
        `SELECT id, email, created_at AS "createdAt", name AS "contactName",
          business_name AS "businessName", NULL::text AS "businessType", whatsapp
        FROM event_waitlist_entries
        WHERE waitlist = $1 AND id < COALESCE($2::bigint, ${MAX_BIGINT})
        ORDER BY id DESC LIMIT $3`,
        [waitlist, before, limit]
      );
    },

    async listRegressionCasesForProfile(orgId, profileId, options = {}) {
      const rows = await sql.many<RegressionCaseRow>(
        `SELECT * FROM regression_cases
         WHERE org_id = $1 AND profile_id = $2
         ORDER BY created_at COLLATE "C" DESC, id COLLATE "C" DESC
         LIMIT $3 OFFSET $4`,
        [orgId, profileId, options.limit ?? 50, options.offset ?? 0]
      );

      return rows.map((row) => toRegressionCaseRecord(row));
    },

    async listWaitlistEntries(before, limit) {
      return await sql.many<StoredWaitlistEntry>(
        `SELECT id, email, created_at AS "createdAt", contact_name AS "contactName",
          business_name AS "businessName", business_type AS "businessType", whatsapp
        FROM waitlist_entries
        WHERE id < COALESCE($1::bigint, ${MAX_BIGINT})
        ORDER BY id DESC LIMIT $2`,
        [before, limit]
      );
    },

    async setRegressionCaseRunVerdict(orgId, caseId, runId, mark) {
      const row = await sql.one<RegressionCaseRunRow>(
        `UPDATE regression_case_runs
         SET verdict = $1, verdict_by_user_id = $2, verdict_at = $3
         WHERE org_id = $4 AND case_id = $5 AND id = $6
         RETURNING *`,
        [mark.verdict, mark.userId, mark.at, orgId, caseId, runId]
      );

      return row ? toRegressionCaseRunRecord(row) : null;
    },

    async upsertBillingSubscription(record) {
      await sql.run(upsertBillingSubscriptionSql, [
        record.orgId,
        record.planId,
        record.status,
        record.interval,
        record.seatCount,
        record.includedSeats,
        record.trialEndsAt,
        record.currentPeriodStart,
        record.currentPeriodEnd,
        record.cancelAtPeriodEnd ? 1 : 0,
        record.pendingPlanId,
        record.pendingSeatCount,
        record.pendingInterval,
        record.setupHoursEntitled,
        record.setupHoursUsed,
        record.createdAt,
        record.updatedAt,
      ]);
    },

    async upsertPlatformBillingSettings(record) {
      await sql.run(
        `INSERT INTO platform_billing_settings (id, trial_days, updated_at)
         VALUES (1, $1, $2)
         ON CONFLICT (id) DO UPDATE SET
           trial_days = EXCLUDED.trial_days,
           updated_at = EXCLUDED.updated_at`,
        [record.trialDays, record.updatedAt]
      );
    },

    async upsertWorkspaceSettings(record) {
      await sql.run(upsertWorkspaceSettingsSql, [
        WORKSPACE_SETTINGS_ID,
        record.visionModel,
        record.transcriptionModel,
        record.imageModel,
        JSON.stringify(record.codingAgentHarnesses),
        record.selectedCodingAgentHarness,
        record.codingAgentProviderPassthrough === false ? 0 : 1,
        record.automationWorkerPollIntervalMs ?? 5 * 60 * 1000,
        record.updatedAt,
      ]);
    },
  };
}
