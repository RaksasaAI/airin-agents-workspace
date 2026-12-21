import type { SqlClient } from "@airin/core/sql";
import type {
  DatabaseAdapter,
  StoredAutomationRunStepRecord,
} from "../../types";
import {
  INTERRUPTED_RUN_ERROR,
  toAutomationRecord,
  toAutomationRunRecord,
} from "./mappers-1";
import type { AutomationRow, AutomationRunRow } from "./rows";

export type AutomationRunMethods = Pick<
  DatabaseAdapter,
  | "claimInterruptedAutomationRuns"
  | "completeAutomationRunStep"
  | "countUnreadAutomationRunsByOrg"
  | "deleteAutomation"
  | "getActiveAutomationRun"
  | "getAutomation"
  | "getAutomationRun"
  | "getAutomationRunReadThrough"
  | "insertAutomationRun"
  | "insertAutomationRunStep"
  | "listAutomationRunSteps"
  | "listAutomationRuns"
  | "listAutomations"
  | "listAutomationsForOrg"
  | "updateAutomationRun"
  | "upsertAutomation"
  | "upsertAutomationRunReadThrough"
>;

interface AutomationRunStepRow {
  args: string;
  completed_at: string | null;
  position: number;
  result: string | null;
  run_id: string;
  started_at: string;
  status: StoredAutomationRunStepRecord["status"];
  tool_call_id: string;
  tool_group_id: string | null;
  tool_name: string;
}

export function createAutomationRunMethods(
  sql: SqlClient
): AutomationRunMethods {
  return {
    async claimInterruptedAutomationRuns(maxResumes) {
      const completedAt = new Date().toISOString();

      const rows = await sql.transaction(async (tx) => {
        await tx.run(
          `UPDATE automation_runs
           SET status = 'failed', completed_at = $1, error = $2, input = NULL
           WHERE status = 'running' AND resume_count >= $3`,
          [completedAt, INTERRUPTED_RUN_ERROR, maxResumes]
        );

        return tx.many<{
          automation_id: string;
          id: string;
          input: string | null;
        }>(
          `UPDATE automation_runs
           SET resume_count = resume_count + 1
           WHERE status = 'running'
           RETURNING id, automation_id, input`
        );
      });

      return rows.map((row) => ({
        automationId: row.automation_id,
        id: row.id,
        input: row.input ?? undefined,
      }));
    },

    async completeAutomationRunStep(runId, toolCallId, result, completedAt) {
      await sql.run(
        `UPDATE automation_run_steps
         SET status = 'completed', result = $1, completed_at = $2
         WHERE run_id = $3 AND tool_call_id = $4`,
        [result, completedAt, runId, toolCallId]
      );
    },

    async countUnreadAutomationRunsByOrg(userId, orgId) {
      const rows = await sql.many<{
        automation_id: string;
        unread_count: number;
      }>(
        `SELECT ar.automation_id AS automation_id, COUNT(*) AS unread_count
         FROM automation_runs ar
         INNER JOIN automations a ON a.id = ar.automation_id
         LEFT JOIN automation_run_read_state rs
           ON rs.automation_id = ar.automation_id
           AND rs.user_id = $1
           AND rs.org_id = $2
         WHERE a.org_id = $2
           AND ar.status IN ('completed', 'failed')
           AND COALESCE(ar.completed_at, ar.started_at) > COALESCE(rs.read_through_at, '1970-01-01T00:00:00.000Z')
         GROUP BY ar.automation_id`,
        [userId, orgId]
      );

      return rows.map((row) => ({
        automationId: row.automation_id,
        unreadCount: Number(row.unread_count),
      }));
    },

    async deleteAutomation(id) {
      return (await sql.run("DELETE FROM automations WHERE id = $1", [id])) > 0;
    },

    async getActiveAutomationRun(automationId) {
      const row = await sql.one<AutomationRunRow>(
        `SELECT * FROM automation_runs
         WHERE automation_id = $1 AND status = 'running'
         ORDER BY started_at DESC
         LIMIT 1`,
        [automationId]
      );

      return row ? toAutomationRunRecord(row) : null;
    },

    async getAutomation(id) {
      const row = await sql.one<AutomationRow>(
        "SELECT * FROM automations WHERE id = $1",
        [id]
      );

      return row ? toAutomationRecord(row) : null;
    },

    async getAutomationRun(automationId, runId) {
      const row = await sql.one<AutomationRunRow>(
        `SELECT * FROM automation_runs
         WHERE automation_id = $1 AND id = $2
         LIMIT 1`,
        [automationId, runId]
      );

      return row ? toAutomationRunRecord(row) : null;
    },

    async getAutomationRunReadThrough(userId, orgId, automationId) {
      const row = await sql.one<{ read_through_at: string }>(
        `SELECT read_through_at
         FROM automation_run_read_state
         WHERE user_id = $1 AND org_id = $2 AND automation_id = $3`,
        [userId, orgId, automationId]
      );

      return row?.read_through_at ?? null;
    },

    async insertAutomationRun(record) {
      await sql.run(
        `INSERT INTO automation_runs (id, automation_id, status, started_at, completed_at, output, error, delivery_status, delivery_error, progress, source, input)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          record.id,
          record.automationId,
          record.status,
          record.startedAt,
          record.completedAt,
          record.output,
          record.error,
          record.deliveryStatus ?? null,
          record.deliveryError ?? null,
          record.progress ? JSON.stringify(record.progress) : null,
          record.source ?? null,
          record.input ?? null,
        ]
      );
    },

    async insertAutomationRunStep(step) {
      await sql.run(
        `INSERT INTO automation_run_steps (run_id, tool_call_id, tool_group_id, tool_name, args, result, status, started_at, completed_at, position)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         ON CONFLICT DO NOTHING`,
        [
          step.runId,
          step.toolCallId,
          step.toolGroupId,
          step.toolName,
          step.args,
          step.result,
          step.status,
          step.startedAt,
          step.completedAt,
          step.position,
        ]
      );
    },

    async listAutomationRunSteps(runId) {
      const rows = await sql.many<AutomationRunStepRow>(
        `SELECT * FROM automation_run_steps
         WHERE run_id = $1
         ORDER BY position ASC`,
        [runId]
      );

      return rows.map((row) => ({
        args: row.args,
        completedAt: row.completed_at,
        position: row.position,
        result: row.result,
        runId: row.run_id,
        startedAt: row.started_at,
        status: row.status,
        toolCallId: row.tool_call_id,
        toolGroupId: row.tool_group_id,
        toolName: row.tool_name,
      }));
    },

    async listAutomationRuns(automationId, limit = 20) {
      const rows = await sql.many<AutomationRunRow>(
        `SELECT * FROM automation_runs
         WHERE automation_id = $1
         ORDER BY started_at DESC
         LIMIT $2`,
        [automationId, limit]
      );

      return rows.map((row) => toAutomationRunRecord(row));
    },

    async listAutomations() {
      const rows = await sql.many<AutomationRow>("SELECT * FROM automations");

      return rows.map((row) => toAutomationRecord(row));
    },

    async listAutomationsForOrg(orgId) {
      const rows = await sql.many<AutomationRow>(
        "SELECT * FROM automations WHERE org_id = $1 ORDER BY updated_at DESC",
        [orgId]
      );

      return rows.map((row) => toAutomationRecord(row));
    },

    async updateAutomationRun(record) {
      await sql.run(
        `UPDATE automation_runs
         SET status = $1, completed_at = $2, output = $3, error = $4, delivery_status = $5, delivery_error = $6, progress = $7,
           input = CASE WHEN $1::text = 'running' THEN input ELSE NULL END
         WHERE id = $8`,
        [
          record.status,
          record.completedAt,
          record.output,
          record.error,
          record.deliveryStatus ?? null,
          record.deliveryError ?? null,
          record.progress ? JSON.stringify(record.progress) : null,
          record.id,
        ]
      );
    },

    async upsertAutomation(record) {
      // created_at is only written on insert, so an existing row keeps its own.
      await sql.run(
        `INSERT INTO automations (id, name, version, definition, profile_id, org_id, enabled, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name,
           version = EXCLUDED.version,
           definition = EXCLUDED.definition,
           profile_id = EXCLUDED.profile_id,
           org_id = EXCLUDED.org_id,
           enabled = EXCLUDED.enabled,
           updated_at = EXCLUDED.updated_at`,
        [
          record.id,
          record.name,
          record.version,
          JSON.stringify(record.definition),
          record.profileId,
          record.orgId ?? null,
          record.enabled ? 1 : 0,
          record.createdAt,
          record.updatedAt,
        ]
      );
    },

    async upsertAutomationRunReadThrough(
      userId,
      orgId,
      automationId,
      readThroughAt
    ) {
      await sql.run(
        `INSERT INTO automation_run_read_state (user_id, org_id, automation_id, read_through_at)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (user_id, org_id, automation_id) DO UPDATE SET
           read_through_at = EXCLUDED.read_through_at`,
        [userId, orgId, automationId, readThroughAt]
      );
    },
  };
}
