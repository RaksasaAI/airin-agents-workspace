import { afterEach, describe, expect, test } from "bun:test";
import { createDatabase, createInMemoryDatabase } from "../database";
import {
  INTERRUPTED_RUN_ERROR,
  NOTIFICATION_WEBHOOK_DELIVERY_RETENTION_MS,
} from "./mappers-1";

const T0 = Date.parse("2026-01-01T00:00:00.000Z");

const at = (ms: number) => new Date(T0 + ms).toISOString();

const serverUrl = process.env.AIRIN_TEST_POSTGRES_URL;

const closers: Array<() => Promise<void>> = [];

afterEach(async () => {
  for (const close of closers.splice(0)) {
    await close();
  }
});

function memory() {
  const database = createInMemoryDatabase();
  closers.push(database.close);

  return database;
}

function automation(id: string, orgId = "org_1") {
  return {
    createdAt: at(0),
    definition: { trigger: { type: "manual" } },
    enabled: true,
    id,
    name: id,
    orgId,
    profileId: "profile_1",
    updatedAt: at(0),
    version: 1,
  };
}

function run(
  id: string,
  status: "running" | "completed" | "failed",
  startedAt = at(0)
) {
  return {
    automationId: "auto_1",
    completedAt: status === "running" ? null : startedAt,
    error: null,
    id,
    input: '{"payload":1}',
    output: null,
    startedAt,
    status,
  };
}

describe("automation webhook delivery claims", () => {
  test("claims once, replays false, prunes past the window, releases", async () => {
    const { adapter: db } = memory();
    const retention = NOTIFICATION_WEBHOOK_DELIVERY_RETENTION_MS;

    expect(await db.claimAutomationWebhookDelivery("a", "d1", at(0))).toBe(
      true
    );
    expect(await db.claimAutomationWebhookDelivery("a", "d1", at(1))).toBe(
      false
    );
    // Same delivery id on another automation is its own key.
    expect(await db.claimAutomationWebhookDelivery("b", "d1", at(1))).toBe(
      true
    );
    // Still inside the window at exactly the retention boundary.
    expect(
      await db.claimAutomationWebhookDelivery("a", "d1", at(retention))
    ).toBe(false);
    expect(
      await db.claimAutomationWebhookDelivery("a", "d1", at(retention + 1))
    ).toBe(true);

    await db.releaseAutomationWebhookDelivery("a", "d1");
    expect(
      await db.claimAutomationWebhookDelivery("a", "d1", at(retention + 2))
    ).toBe(true);
  });
});

describe("notification webhook delivery claims", () => {
  test("claims once per destination and event, prunes old rows", async () => {
    const { adapter: db, sql } = memory();
    const retention = NOTIFICATION_WEBHOOK_DELIVERY_RETENTION_MS;

    expect(await db.claimNotificationWebhookDelivery("dst", "e1", at(0))).toBe(
      true
    );
    expect(await db.claimNotificationWebhookDelivery("dst", "e1", at(5))).toBe(
      false
    );
    expect(await db.claimNotificationWebhookDelivery("dst", "e2", at(5))).toBe(
      true
    );
    expect(
      await db.claimNotificationWebhookDelivery("dst", "e3", at(retention + 1))
    ).toBe(true);

    const rows = await sql.many<{ event_id: string }>(
      "SELECT event_id FROM notification_webhook_deliveries ORDER BY event_id"
    );

    expect(rows.map((row) => row.event_id)).toEqual(["e2", "e3"]);
  });
});

describe("claimInterruptedAutomationRuns", () => {
  test("counts resumes and fails runs that used them up", async () => {
    const { adapter: db, sql } = memory();
    await db.upsertAutomation(automation("auto_1"));
    await db.insertAutomationRun(run("r_live", "running"));
    await db.insertAutomationRun(run("r_done", "completed"));

    expect(await db.claimInterruptedAutomationRuns(2)).toEqual([
      { automationId: "auto_1", id: "r_live", input: '{"payload":1}' },
    ]);
    expect(await db.claimInterruptedAutomationRuns(2)).toHaveLength(1);
    expect(await db.claimInterruptedAutomationRuns(2)).toEqual([]);

    const row = await sql.one<{
      error: string;
      input: string | null;
      resume_count: number;
      status: string;
    }>(
      "SELECT status, error, input, resume_count FROM automation_runs WHERE id = 'r_live'"
    );

    expect(row).toEqual({
      error: INTERRUPTED_RUN_ERROR,
      input: null,
      resume_count: 2,
      status: "failed",
    });
    expect((await db.getAutomationRun("auto_1", "r_done"))?.status).toBe(
      "completed"
    );
  });
});

describe("automation runs", () => {
  test("records run steps in order and ignores duplicate inserts", async () => {
    const { adapter: db } = memory();

    const step = (toolCallId: string, position: number) => ({
      args: "{}",
      completedAt: null,
      position,
      result: null,
      runId: "r1",
      startedAt: at(0),
      status: "running" as const,
      toolCallId,
      toolGroupId: null,
      toolName: "web_search",
    });

    await db.insertAutomationRunStep(step("c2", 1));
    await db.insertAutomationRunStep(step("c1", 0));
    await db.insertAutomationRunStep({ ...step("c1", 5), toolName: "other" });
    await db.completeAutomationRunStep("r1", "c1", "ok", at(10));

    expect(await db.listAutomationRunSteps("r1")).toEqual([
      {
        ...step("c1", 0),
        completedAt: at(10),
        result: "ok",
        status: "completed",
      },
      step("c2", 1),
    ]);
  });

  test("updates a run, drops its input when done, finds the active one", async () => {
    const { adapter: db, sql } = memory();
    await db.upsertAutomation(automation("auto_1"));
    await db.insertAutomationRun(run("r1", "running", at(1)));
    await db.insertAutomationRun(run("r2", "running", at(2)));

    expect((await db.getActiveAutomationRun("auto_1"))?.id).toBe("r2");

    await db.updateAutomationRun({
      ...run("r2", "running", at(2)),
      progress: [],
    });

    const input = async (id: string) =>
      (
        await sql.one<{ input: string | null }>(
          "SELECT input FROM automation_runs WHERE id = $1",
          [id]
        )
      )?.input;

    expect(await input("r2")).toBe('{"payload":1}');

    await db.updateAutomationRun({
      ...run("r2", "completed", at(2)),
      output: "ok",
    });
    expect(await input("r2")).toBeNull();
    expect((await db.getActiveAutomationRun("auto_1"))?.id).toBe("r1");
    expect((await db.listAutomationRuns("auto_1", 1)).map((r) => r.id)).toEqual(
      ["r2"]
    );
  });

  test("counts unread finished runs per automation after read-through", async () => {
    const { adapter: db } = memory();
    await db.upsertAutomation(automation("auto_1"));
    await db.upsertAutomation({ ...automation("auto_2"), orgId: "org_2" });
    await db.insertAutomationRun(run("r1", "completed", at(1)));
    await db.insertAutomationRun(run("r2", "failed", at(2)));
    await db.insertAutomationRun(run("r3", "running", at(3)));
    await db.insertAutomationRun({
      ...run("r4", "completed", at(4)),
      automationId: "auto_2",
    });

    expect(await db.countUnreadAutomationRunsByOrg("u1", "org_1")).toEqual([
      { automationId: "auto_1", unreadCount: 2 },
    ]);

    expect(await db.getAutomationRunReadThrough("u1", "org_1", "auto_1")).toBe(
      null
    );
    await db.upsertAutomationRunReadThrough("u1", "org_1", "auto_1", at(0));
    await db.upsertAutomationRunReadThrough("u1", "org_1", "auto_1", at(1));
    expect(await db.getAutomationRunReadThrough("u1", "org_1", "auto_1")).toBe(
      at(1)
    );
    expect(await db.countUnreadAutomationRunsByOrg("u1", "org_1")).toEqual([
      { automationId: "auto_1", unreadCount: 1 },
    ]);
    expect(await db.countUnreadAutomationRunsByOrg("u2", "org_1")).toEqual([
      { automationId: "auto_1", unreadCount: 2 },
    ]);
  });

  test("upsert keeps created_at and lists by org", async () => {
    const { adapter: db } = memory();
    await db.upsertAutomation(automation("auto_1"));
    await db.upsertAutomation({
      ...automation("auto_1"),
      createdAt: at(99),
      enabled: false,
      name: "renamed",
      updatedAt: at(5),
    });

    expect(await db.getAutomation("auto_1")).toMatchObject({
      createdAt: at(0),
      enabled: false,
      name: "renamed",
      updatedAt: at(5),
    });
    expect(await db.listAutomationsForOrg("org_1")).toHaveLength(1);
    expect(await db.listAutomations()).toHaveLength(1);
    expect(await db.deleteAutomation("auto_1")).toBe(true);
    expect(await db.deleteAutomation("auto_1")).toBe(false);
  });
});

describe("workflow runs", () => {
  test("runs through insert, step updates, completion, and deletes", async () => {
    const { adapter: db } = memory();
    await db.upsertWorkflow({
      ...automation("wf_1"),
      definition: { steps: [] },
    });

    const wfRun = {
      completedAt: null,
      error: null,
      id: "wr_1",
      input: "{}",
      output: null,
      startedAt: at(0),
      status: "running" as const,
      workflowId: "wf_1",
    };

    const step = {
      completedAt: null,
      error: null,
      id: "ws_1",
      input: null,
      kind: "tool",
      output: null,
      position: 0,
      runId: "wr_1",
      startedAt: at(0),
      status: "running" as const,
      stepId: "fetch",
    };

    await db.insertWorkflowRun(wfRun);
    await db.insertWorkflowRunStep(step);
    await db.updateWorkflowRunStep({
      ...step,
      completedAt: at(1),
      output: "data",
      status: "completed",
    });
    await db.updateWorkflowRun({
      ...wfRun,
      completedAt: at(2),
      output: "done",
      status: "completed",
    });

    expect(await db.getWorkflowRun("wf_1", "wr_1")).toMatchObject({
      completedAt: at(2),
      output: "done",
      status: "completed",
    });
    expect(await db.listWorkflowRunSteps("wr_1")).toMatchObject([
      { output: "data", status: "completed" },
    ]);
    expect(await db.failInterruptedRuns()).toBe(0);
    expect(await db.listWorkflowRuns("wf_1")).toHaveLength(1);
    expect(await db.listWorkflowsForOrg("org_1")).toHaveLength(1);

    expect(await db.deleteWorkflowRun("wf_1", "wr_1")).toBe(true);
    expect(await db.getWorkflowRun("wf_1", "wr_1")).toBeNull();
    expect(await db.deleteWorkflow("wf_1")).toBe(true);
    expect(await db.getWorkflow("wf_1")).toBeNull();
  });
});

describe.skipIf(!serverUrl)("delivery claims on a Postgres server", () => {
  test("exactly one of many concurrent claims wins", async () => {
    const database = await createDatabase(serverUrl ?? "");
    const { adapter: db, sql } = database;
    const tag = crypto.randomUUID().replaceAll("-", "");
    const org = `org_${tag}`;
    const now = new Date().toISOString();

    try {
      await sql.run(
        "INSERT INTO organizations (id,name,slug,created_at,updated_at) VALUES ($1,'Org',$1,$2,$2)",
        [org, now]
      );
      await sql.run(
        "INSERT INTO profiles (id,name,org_id,created_at,updated_at) VALUES ($1,'P',$1,$2,$2)",
        [org, now]
      );
      await db.upsertAutomation({
        ...automation(`auto_${tag}`, org),
        profileId: org,
      });
      await db.upsertNotificationDestination({
        channel: "telegram",
        config: { chatId: 1, topicId: null },
        createdAt: now,
        id: `dst_${tag}`,
        name: "Ops",
        orgId: org,
        secretHash: "hash",
        updatedAt: now,
      });

      const attempts = Array.from({ length: 16 });

      const automationClaims = await Promise.all(
        attempts.map(() =>
          db.claimAutomationWebhookDelivery(`auto_${tag}`, "d1", now)
        )
      );

      const notificationClaims = await Promise.all(
        attempts.map(() =>
          db.claimNotificationWebhookDelivery(`dst_${tag}`, "e1", now)
        )
      );

      expect(automationClaims.filter(Boolean)).toHaveLength(1);
      expect(notificationClaims.filter(Boolean)).toHaveLength(1);
    } finally {
      // Cascades to the profile, automation, destination, and claim rows.
      await sql.run("DELETE FROM organizations WHERE id = $1", [org]);
      await database.close();
    }
  });
});
