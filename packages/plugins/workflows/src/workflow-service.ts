import type { PluginDatabase } from "@airin/core";
import type {
  CreateWorkflowRequest,
  StoredWorkflow,
  UpdateWorkflowRequest,
  WorkflowRunRecord,
  WorkflowRunStepRecord,
  WorkflowStep,
} from "@airin/core/contract";
import { validateWorkflowSteps, type WorkflowRecord } from "./workflow-ops";

function validateWorkflowInput(input: {
  name: string | undefined;
  steps: unknown;
}): void {
  const name = input.name?.trim() ?? "";

  if (!name) {
    throw new Error("Workflow name is required.");
  }

  if (!Array.isArray(input.steps) || input.steps.length === 0) {
    throw new Error("Workflow steps are required.");
  }
}

const RUN_LEASE_MS = 300_000;

type DataRow = { data: string };

export class WorkflowService {
  constructor(
    readonly db: PluginDatabase,
    private readonly orgId: string
  ) {}
  async listForOrg(): Promise<StoredWorkflow[]> {
    const rows = await this.db.query<DataRow>(
      "SELECT data FROM workflows ORDER BY seq DESC"
    );

    return rows.map((row) => JSON.parse(row.data));
  }
  async get(id: string): Promise<StoredWorkflow | null> {
    const [row] = await this.db.query<DataRow>(
      "SELECT data FROM workflows WHERE id = $1",
      [id]
    );

    return row ? JSON.parse(row.data) : null;
  }
  async create(
    input: CreateWorkflowRequest,
    profileId: string,
    allowedTools: Set<string>
  ) {
    validateWorkflowInput(input);
    validateWorkflowSteps(input.steps, allowedTools);
    const now = new Date().toISOString();

    const workflow: StoredWorkflow = {
      ...input,
      createdAt: now,
      description: input.description?.trim() || input.name.trim(),
      enabled: input.enabled ?? true,
      id: `workflow_${crypto.randomUUID()}`,
      name: input.name.trim(),
      orgId: this.orgId,
      profileId,
      steps: input.steps.map((step) => ({ ...step, id: step.id.trim() })),
      updatedAt: now,
      version: 1,
    };

    await this.db.run("INSERT INTO workflows (id, data) VALUES ($1, $2)", [
      workflow.id,
      JSON.stringify(workflow),
    ]);

    return workflow;
  }
  async update(
    id: string,
    input: UpdateWorkflowRequest,
    allowedTools: Set<string>
  ) {
    const existing = await this.get(id);

    if (!existing) {
      throw new Error("Workflow not found.");
    }

    const workflow = {
      ...existing,
      ...input,
      id,
      orgId: this.orgId,
      updatedAt: new Date().toISOString(),
      version: existing.version + 1,
    };

    validateWorkflowInput(workflow);
    validateWorkflowSteps(workflow.steps, allowedTools);
    await this.db.run("UPDATE workflows SET data = $1 WHERE id = $2", [
      JSON.stringify(workflow),
      id,
    ]);

    return workflow;
  }
  async delete(id: string) {
    await this.expireRuns();

    return this.db.transaction(async (tx) => {
      // FOR UPDATE conflicts with the key-share lock a run insert takes on
      // its workflow, so no run can start between the check and the delete.
      const [locked] = await tx.query(
        "SELECT id FROM workflows WHERE id = $1 FOR UPDATE",
        [id]
      );

      if (!locked) {
        return false;
      }

      const [running] = await tx.query(
        "SELECT id FROM runs WHERE workflow_id = $1 AND lease_until IS NOT NULL",
        [id]
      );

      if (running) {
        throw new Error("Workflow is running.");
      }

      return (await tx.run("DELETE FROM workflows WHERE id = $1", [id])) > 0;
    });
  }
  private async expireRuns() {
    await this.db.run(
      `UPDATE runs
          SET data = (data::jsonb || jsonb_build_object(
                'completedAt', $2::text,
                'error', 'Workflow execution was interrupted.',
                'status', 'failed'))::text,
              lease_until = NULL
        WHERE lease_until < $1::bigint`,
      [Date.now(), new Date().toISOString()]
    );
  }
  async listRuns(workflowId: string): Promise<WorkflowRunRecord[]> {
    await this.expireRuns();

    const rows = await this.db.query<DataRow>(
      "SELECT data FROM runs WHERE workflow_id = $1 ORDER BY seq DESC LIMIT 20",
      [workflowId]
    );

    return Promise.all(
      rows.map(async (row) => {
        const run = JSON.parse(row.data);

        return { ...run, steps: await this.steps(run.id) };
      })
    );
  }
  private async steps(runId: string): Promise<WorkflowRunStepRecord[]> {
    const rows = await this.db.query<DataRow>(
      "SELECT data FROM steps WHERE run_id = $1 ORDER BY position",
      [runId]
    );

    return rows.map((row) => JSON.parse(row.data));
  }
  async getRun(
    workflowId: string,
    runId: string
  ): Promise<WorkflowRunRecord | null> {
    await this.expireRuns();

    const [row] = await this.db.query<DataRow>(
      "SELECT data FROM runs WHERE workflow_id = $1 AND id = $2",
      [workflowId, runId]
    );

    return row
      ? { ...JSON.parse(row.data), steps: await this.steps(runId) }
      : null;
  }
  async deleteRun(workflowId: string, runId: string) {
    await this.expireRuns();

    return (
      (await this.db.run(
        "DELETE FROM runs WHERE id = $1 AND workflow_id = $2 AND lease_until IS NULL",
        [runId, workflowId]
      )) > 0
    );
  }
  async createRun(
    workflowId: string,
    input: WorkflowRecord
  ): Promise<WorkflowRunRecord> {
    await this.expireRuns();

    const run: WorkflowRunRecord = {
      completedAt: null,
      error: null,
      id: `wfrun_${crypto.randomUUID()}`,
      input,
      output: null,
      startedAt: new Date().toISOString(),
      status: "running",
      workflowId,
    };

    await this.db.transaction(async (tx) => {
      // The partial unique index admits one leased run per workflow; a
      // concurrent start waits on it and then inserts nothing.
      const claimed = await tx.query(
        `INSERT INTO runs (id, workflow_id, data, lease_until)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (workflow_id) WHERE lease_until IS NOT NULL DO NOTHING
         RETURNING id`,
        [run.id, workflowId, JSON.stringify(run), Date.now() + RUN_LEASE_MS]
      );

      if (claimed.length === 0) {
        throw new Error("Workflow is already running.");
      }

      await tx.run(
        `UPDATE workflows
            SET data = (data::jsonb || jsonb_build_object('lastRunAt', $1::text))::text
          WHERE id = $2`,
        [run.startedAt, workflowId]
      );
    });

    return run;
  }
  async createRunStep(runId: string, step: WorkflowStep, position: number) {
    const record: WorkflowRunStepRecord = {
      completedAt: null,
      error: null,
      id: `wfstep_${crypto.randomUUID()}`,
      input: null,
      kind: step.kind,
      output: null,
      runId,
      startedAt: new Date().toISOString(),
      status: "running",
      stepId: step.id,
    };

    await this.db.run(
      "INSERT INTO steps (id, run_id, position, data) VALUES ($1, $2, $3, $4)",
      [record.id, runId, position, JSON.stringify(record)]
    );

    return record;
  }
  async updateRunStep(
    runId: string,
    id: string,
    result: {
      error?: string;
      input?: unknown;
      output?: unknown;
      status: WorkflowRunStepRecord["status"];
    }
  ) {
    const record = (await this.steps(runId)).find((step) => step.id === id);

    if (!record) {
      throw new Error("Workflow run step not found.");
    }

    await this.db.run(
      "UPDATE steps SET data = $1 WHERE id = $2 AND run_id = $3",
      [
        JSON.stringify({
          ...record,
          ...result,
          completedAt: new Date().toISOString(),
        }),
        id,
        runId,
      ]
    );
  }
  async completeRun(
    id: string,
    workflowId: string,
    result: { error?: string; output?: string; skipped?: boolean }
  ): Promise<WorkflowRunRecord> {
    const [row] = await this.db.query<DataRow>(
      "SELECT data FROM runs WHERE id = $1 AND workflow_id = $2",
      [id, workflowId]
    );

    if (!row) {
      throw new Error("Workflow run not found.");
    }

    const { skipped, ...fields } = result;

    const run = {
      ...JSON.parse(row.data),
      ...fields,
      completedAt: new Date().toISOString(),
      status: result.error ? "failed" : skipped ? "skipped" : "completed",
    };

    // A run without a lease is already finished (for example expired); keep that result.
    const changes = await this.db.run(
      "UPDATE runs SET data = $1, lease_until = NULL WHERE id = $2 AND lease_until IS NOT NULL",
      [JSON.stringify(run), id]
    );

    if (!changes) {
      const [stored] = await this.db.query<DataRow>(
        "SELECT data FROM runs WHERE id = $1",
        [id]
      );

      if (!stored) {
        throw new Error("Workflow run not found.");
      }

      return { ...JSON.parse(stored.data), steps: await this.steps(id) };
    }

    return { ...run, steps: await this.steps(id) };
  }
  importLegacy(
    workflows: Array<{ workflow: StoredWorkflow; runs: WorkflowRunRecord[] }>
  ): Promise<{ imported: number }> {
    return this.db.transaction(async (tx) => {
      // Claiming the marker first makes a concurrent import wait, then skip.
      const claimed = await tx.query(
        `INSERT INTO metadata (key, value) VALUES ('legacy_imported', 'true')
         ON CONFLICT (key) DO NOTHING RETURNING key`
      );

      if (claimed.length === 0) {
        return { imported: 0 };
      }

      let imported = 0;

      for (const { workflow, runs } of workflows) {
        if (workflow.orgId !== this.orgId) {
          throw new Error("Workflow organization mismatch.");
        }

        const inserted = await tx.run(
          "INSERT INTO workflows (id, data) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING",
          [workflow.id, JSON.stringify(workflow)]
        );

        if (!inserted) {
          continue;
        }

        imported++;

        for (const run of runs) {
          if (run.workflowId !== workflow.id) {
            throw new Error("Workflow run mismatch.");
          }

          const { steps = [], ...data } = run;

          if (data.status === "running") {
            Object.assign(data, {
              completedAt: new Date().toISOString(),
              error: "Run interrupted before import.",
              status: "failed",
            });
          }

          await tx.run(
            "INSERT INTO runs (id, workflow_id, data, lease_until) VALUES ($1, $2, $3, NULL)",
            [run.id, workflow.id, JSON.stringify(data)]
          );

          for (const [position, step] of steps.entries()) {
            await tx.run(
              "INSERT INTO steps (id, run_id, position, data) VALUES ($1, $2, $3, $4)",
              [step.id, run.id, position, JSON.stringify(step)]
            );
          }
        }
      }

      return { imported };
    });
  }
}
