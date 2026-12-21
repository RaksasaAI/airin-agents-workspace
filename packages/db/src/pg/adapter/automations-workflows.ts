import type { SqlClient } from "@airin/core/sql";
import type { DatabaseAdapter } from "../../types";
import {
  INTERRUPTED_RUN_ERROR,
  toWorkflowRecord,
  toWorkflowRunRecord,
  toWorkflowRunStepRecord,
} from "./mappers-1";
import type { WorkflowRow, WorkflowRunRow, WorkflowRunStepRow } from "./rows";

export type WorkflowMethods = Pick<
  DatabaseAdapter,
  | "deleteWorkflow"
  | "deleteWorkflowRun"
  | "failInterruptedRuns"
  | "getWorkflow"
  | "getWorkflowRun"
  | "insertWorkflowRun"
  | "insertWorkflowRunStep"
  | "listWorkflowRunSteps"
  | "listWorkflowRuns"
  | "listWorkflowsForOrg"
  | "updateWorkflowRun"
  | "updateWorkflowRunStep"
  | "upsertWorkflow"
>;

export function createWorkflowMethods(sql: SqlClient): WorkflowMethods {
  return {
    async deleteWorkflow(id) {
      return (await sql.run("DELETE FROM workflows WHERE id = $1", [id])) > 0;
    },

    async deleteWorkflowRun(workflowId, runId) {
      return (
        (await sql.run(
          "DELETE FROM workflow_runs WHERE workflow_id = $1 AND id = $2",
          [workflowId, runId]
        )) > 0
      );
    },

    async failInterruptedRuns() {
      const completedAt = new Date().toISOString();

      const workflows = await sql.run(
        `UPDATE workflow_runs
         SET status = 'failed', completed_at = $1, error = $2
         WHERE status = 'running'`,
        [completedAt, INTERRUPTED_RUN_ERROR]
      );

      // Steps follow their run: a failed run whose steps still read `running`
      // renders as work in progress under a finished run.
      await sql.run(
        `UPDATE workflow_run_steps
         SET status = 'failed', completed_at = $1, error = $2
         WHERE status = 'running'`,
        [completedAt, INTERRUPTED_RUN_ERROR]
      );

      return workflows;
    },

    async getWorkflow(id) {
      const row = await sql.one<WorkflowRow>(
        "SELECT * FROM workflows WHERE id = $1",
        [id]
      );

      return row ? toWorkflowRecord(row) : null;
    },

    async getWorkflowRun(workflowId, runId) {
      const row = await sql.one<WorkflowRunRow>(
        "SELECT * FROM workflow_runs WHERE workflow_id = $1 AND id = $2",
        [workflowId, runId]
      );

      return row ? toWorkflowRunRecord(row) : null;
    },

    async insertWorkflowRun(record) {
      await sql.run(
        `INSERT INTO workflow_runs (id, workflow_id, status, input, started_at, completed_at, output, error)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          record.id,
          record.workflowId,
          record.status,
          record.input,
          record.startedAt,
          record.completedAt,
          record.output,
          record.error,
        ]
      );
    },

    async insertWorkflowRunStep(record) {
      await sql.run(
        `INSERT INTO workflow_run_steps (id, run_id, step_id, kind, status, input, output, error, started_at, completed_at, position)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          record.id,
          record.runId,
          record.stepId,
          record.kind,
          record.status,
          record.input,
          record.output,
          record.error,
          record.startedAt,
          record.completedAt,
          record.position,
        ]
      );
    },

    async listWorkflowRunSteps(runId) {
      const rows = await sql.many<WorkflowRunStepRow>(
        "SELECT * FROM workflow_run_steps WHERE run_id = $1 ORDER BY position ASC",
        [runId]
      );

      return rows.map((row) => toWorkflowRunStepRecord(row));
    },

    async listWorkflowRuns(workflowId, limit = 20) {
      const rows = await sql.many<WorkflowRunRow>(
        `SELECT * FROM workflow_runs
         WHERE workflow_id = $1
         ORDER BY started_at DESC
         LIMIT $2`,
        [workflowId, limit]
      );

      return rows.map((row) => toWorkflowRunRecord(row));
    },

    async listWorkflowsForOrg(orgId) {
      const rows = await sql.many<WorkflowRow>(
        "SELECT * FROM workflows WHERE org_id = $1 ORDER BY updated_at DESC",
        [orgId]
      );

      return rows.map((row) => toWorkflowRecord(row));
    },

    async updateWorkflowRun(record) {
      await sql.run(
        `UPDATE workflow_runs
         SET status = $1, input = $2, completed_at = $3, output = $4, error = $5
         WHERE id = $6`,
        [
          record.status,
          record.input,
          record.completedAt,
          record.output,
          record.error,
          record.id,
        ]
      );
    },

    async updateWorkflowRunStep(record) {
      await sql.run(
        `UPDATE workflow_run_steps
         SET status = $1, input = $2, output = $3, error = $4, completed_at = $5
         WHERE id = $6`,
        [
          record.status,
          record.input,
          record.output,
          record.error,
          record.completedAt,
          record.id,
        ]
      );
    },

    async upsertWorkflow(record) {
      // created_at is only written on insert, so an existing row keeps its own.
      await sql.run(
        `INSERT INTO workflows (id, name, version, definition, profile_id, org_id, enabled, created_at, updated_at)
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
  };
}
