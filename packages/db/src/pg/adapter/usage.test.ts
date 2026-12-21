import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import type { StoredSkillRecord, StoredToolRecord } from "../../types";
import type { Database } from "../database";
import { createDatabase } from "../database";

const now = "2026-12-21T00:00:00.000Z";

const backends: [string, string][] = [[":memory:", ":memory:"]];

const realPostgresUrl = process.env.AIRIN_TEST_POSTGRES_URL?.trim();

if (realPostgresUrl) {
  backends.push(["postgres", realPostgresUrl]);
}

function uniqueId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replaceAll("-", "")}`;
}

function skill(orgId: string, key: string): StoredSkillRecord {
  return {
    createdAt: now,
    createdBy: "human",
    description: `Skill ${key}`,
    disableModelInvocation: false,
    enabled: true,
    hasTool: false,
    id: uniqueId("skill"),
    name: key,
    orgId,
    pluginId: "notes",
    pluginKey: key,
    sourcePath: `plugins/notes/${key}`,
    updatedAt: now,
  };
}

function tool(orgId: string, key: string): StoredToolRecord {
  return {
    createdAt: now,
    description: `Tool ${key}`,
    handlerConfig: { actionKey: key },
    handlerType: "plugin",
    id: uniqueId("tool"),
    name: `plugin_notes__${key}`,
    orgId,
    pluginId: "notes",
    pluginKey: key,
    updatedAt: now,
  };
}

describe.each(backends)("usage and plugin adapter (%s)", (_name, url) => {
  let database: Database;

  beforeAll(async () => {
    database = await createDatabase(url);
  });

  afterAll(async () => {
    await database.close();
  });

  async function createOrg(limits: { tokens?: number; turns?: number } = {}) {
    const id = uniqueId("org");
    await database.sql.run(
      `INSERT INTO organizations (
        id, name, slug, monthly_llm_turn_limit, monthly_llm_token_limit,
        created_at, updated_at
      ) VALUES ($1, $1, $1, $2, $3, $4, $4)`,
      [id, limits.turns ?? 0, limits.tokens ?? null, now]
    );

    return id;
  }

  async function createProfile(orgId: string) {
    const id = uniqueId("profile");
    await database.sql.run(
      "INSERT INTO profiles (id, name, org_id, created_at, updated_at) VALUES ($1, $1, $2, $3, $3)",
      [id, orgId, now]
    );

    return id;
  }

  test("accumulates usage stats and turn usage", async () => {
    const db = database.adapter;
    const orgId = await createOrg();

    const delta = {
      estimatedCostUsd: 0.25,
      inputTokens: 10,
      outputTokens: 5,
      requestCount: 1,
    };

    await Promise.all([
      db.incrementLlmUsageStats(orgId, delta, now),
      db.incrementLlmUsageStats(orgId, delta, now),
      db.incrementLlmUsageStatsByActor(orgId, { profileId: " " }, delta, now),
      db.incrementLlmUsageStatsByActor(orgId, {}, delta, now),
      db.incrementLlmUsageDailyStats(
        orgId,
        { day: "2026-12-21", modelId: "m", provider: "p" },
        delta
      ),
      db.incrementLlmTurnUsage(orgId, {
        estimated: true,
        inputTokens: 3,
        outputTokens: 4,
      }),
      db.incrementLlmTurnUsage(orgId, {
        estimated: false,
        inputTokens: 1,
        outputTokens: 1,
      }),
    ]);

    expect(await db.getLlmUsageStats(orgId)).toMatchObject({
      estimatedCostUsd: 0.5,
      inputTokens: 20,
      outputTokens: 10,
      requestCount: 2,
      trackedSince: now,
    });
    expect(await db.listLlmUsageStatsByActor(orgId)).toMatchObject([
      { profileId: null, requestCount: 2, userId: null },
    ]);
    expect(await db.listLlmUsageDailyStats(orgId, "2026-12-01")).toMatchObject([
      { day: "2026-12-21", modelId: "m", provider: "p", requestCount: 1 },
    ]);
    expect(await db.listLlmTurnUsage(orgId)).toMatchObject([
      { estimatedTurns: 1, inputTokens: 4, outputTokens: 5, turns: 2 },
    ]);
  });

  test("monthly quota reservations never overshoot under concurrency", async () => {
    const db = database.adapter;
    const orgId = await createOrg({ turns: 5 });

    const reserve = (index: number) =>
      db.tryReserveMonthlyLlmQuota({
        createdAt: new Date().toISOString(),
        existingTokens: 0,
        existingTurns: 2,
        orgId,
        reservationId: `${orgId}_r${index}`,
        reservedTokens: 100,
      });

    const results = await Promise.all(
      Array.from({ length: 12 }, (_, index) => reserve(index))
    );

    const granted = results.flatMap((ok, index) => (ok ? [index] : []));

    expect(granted).toHaveLength(3);

    const [first] = granted;
    await db.releaseMonthlyLlmQuota(orgId, `${orgId}_r${first}`);
    // A second release of the same hold frees nothing more.
    await db.releaseMonthlyLlmQuota(orgId, `${orgId}_r${first}`);

    expect(await reserve(100)).toBe(true);
    expect(await reserve(101)).toBe(false);
  });

  test("quota respects token limits, stale holds and archived orgs", async () => {
    const db = database.adapter;
    const orgId = await createOrg({ tokens: 1000 });

    const input = {
      createdAt: now,
      existingTokens: 700,
      existingTurns: 0,
      orgId,
      reservedTokens: 200,
    };

    expect(
      await db.tryReserveMonthlyLlmQuota({
        ...input,
        reservationId: `${orgId}_a`,
      })
    ).toBe(true);
    expect(
      await db.tryReserveMonthlyLlmQuota({
        ...input,
        reservationId: `${orgId}_b`,
      })
    ).toBe(false);
    // Two hours later the first hold is stale and no longer counts.
    expect(
      await db.tryReserveMonthlyLlmQuota({
        ...input,
        createdAt: "2026-12-21T02:00:00.000Z",
        reservationId: `${orgId}_c`,
      })
    ).toBe(true);

    await database.sql.run(
      "UPDATE organizations SET archived_at = $1 WHERE id = $2",
      [now, orgId]
    );
    expect(
      await db.tryReserveMonthlyLlmQuota({
        ...input,
        createdAt: "2026-12-21T05:00:00.000Z",
        reservationId: `${orgId}_d`,
      })
    ).toBe(false);
  });

  test("compare-and-set lets exactly one concurrent writer win", async () => {
    const db = database.adapter;
    const orgId = await createOrg();

    const write = (expectedRevision: number, lifecycleState: "disabled") =>
      db.compareAndSetOrgPluginState({
        databaseGeneration: null,
        expectedRevision,
        lifecycleState,
        now,
        orgId,
        pluginId: "notes",
        selectedVersion: "1.0.0",
      });

    const installs = await Promise.all([
      write(0, "disabled"),
      write(0, "disabled"),
      write(0, "disabled"),
    ]);

    expect(installs.filter((result) => result.ok)).toEqual([
      { ok: true, revision: 1 },
    ]);

    const updates = await Promise.all([
      write(1, "disabled"),
      write(1, "disabled"),
    ]);

    expect(updates.filter((result) => result.ok)).toEqual([
      { ok: true, revision: 2 },
    ]);
    expect(await write(1, "disabled")).toEqual({
      ok: false,
      reason: "stale_revision",
    });
    expect(await db.getOrgPlugin(orgId, "notes")).toMatchObject({
      revision: 2,
    });
  });

  test("publishes, re-publishes and deletes plugin contributions", async () => {
    const db = database.adapter;
    const orgId = await createOrg();
    const profileId = await createProfile(orgId);
    const sql = database.sql;

    const owned = async (table: "skills" | "tools") =>
      (
        await sql.many<{ plugin_key: string }>(
          `SELECT plugin_key FROM ${table} WHERE org_id = $1 AND plugin_id = 'notes' ORDER BY plugin_key`,
          [orgId]
        )
      ).map((row) => row.plugin_key);

    const first = await db.publishOrgPluginRelease({
      contributions: {
        skills: [skill(orgId, "notes")],
        tools: [tool(orgId, "list")],
      },
      databaseGeneration: "gen_1",
      expectedRevision: 0,
      lifecycleState: "disabled",
      now,
      orgId,
      pluginId: "notes",
      selectedVersion: "1.0.0",
    });

    expect(first).toEqual({ ok: true, revision: 1 });

    const [ownedTool] = await sql.many<{ id: string }>(
      "SELECT id FROM tools WHERE org_id = $1 AND plugin_key = 'list'",
      [orgId]
    );

    const [ownedSkill] = await sql.many<{ id: string }>(
      "SELECT id FROM skills WHERE org_id = $1 AND plugin_key = 'notes'",
      [orgId]
    );

    await sql.run(
      "INSERT INTO profile_tools (profile_id, tool_id) VALUES ($1, $2)",
      [profileId, ownedTool?.id ?? ""]
    );
    await sql.run(
      "INSERT INTO profile_skills (profile_id, skill_id) VALUES ($1, $2)",
      [profileId, ownedSkill?.id ?? ""]
    );

    expect(
      await db.publishOrgPluginRelease({
        contributions: { skills: [], tools: [tool(orgId, "bad name")] },
        databaseGeneration: "gen_1",
        expectedRevision: 1,
        lifecycleState: "disabled",
        now,
        orgId,
        pluginId: "notes",
        selectedVersion: "1.1.0",
      })
    ).toEqual({ ok: false, reason: "tool_name_invalid" });

    const second = await db.publishOrgPluginRelease({
      contributions: {
        skills: [],
        tools: [tool(orgId, "list"), tool(orgId, "add")],
      },
      databaseGeneration: "gen_1",
      expectedRevision: 1,
      lifecycleState: "disabled",
      now,
      orgId,
      pluginId: "notes",
      selectedVersion: "1.1.0",
    });

    expect(second).toEqual({ ok: true, revision: 2 });
    expect(await owned("skills")).toEqual([]);
    expect(await owned("tools")).toEqual(["add", "list"]);
    // The kept tool keeps its id; the profile with full access gets the new one.
    expect(
      (
        await sql.many<{ plugin_key: string; tool_id: string }>(
          `SELECT tools.plugin_key, profile_tools.tool_id FROM profile_tools
           JOIN tools ON tools.id = profile_tools.tool_id
           WHERE profile_tools.profile_id = $1 ORDER BY tools.plugin_key`,
          [profileId]
        )
      ).map((row) => row.plugin_key)
    ).toEqual(["add", "list"]);
    expect(
      await sql.one("SELECT 1 FROM tools WHERE id = $1", [ownedTool?.id ?? ""])
    ).toBeDefined();

    expect(await db.deleteOrgPlugin(orgId, "notes", 1)).toBe(false);
    expect(await db.deleteOrgPlugin(orgId, "notes", 2)).toBe(true);
    expect(await owned("tools")).toEqual([]);
    expect(await db.getOrgPlugin(orgId, "notes")).toBeNull();
  });

  test("plugin releases keep one digest per version", async () => {
    const db = database.adapter;
    const pluginId = uniqueId("plugin");

    const release = {
      createdAt: now,
      digest: "sha256:a",
      // SAFETY: SQL rows match the selected columns; the driver returns them untyped.
      manifest: {} as never,
      pluginId,
      version: "1.0.0",
    };

    const results = await Promise.all([
      db.upsertPluginRelease(release),
      db.upsertPluginRelease(release),
    ]);

    expect(results).toEqual([{ ok: true }, { ok: true }]);
    expect(
      await db.upsertPluginRelease({ ...release, digest: "sha256:b" })
    ).toEqual({ ok: false, reason: "digest_conflict" });
    expect(await db.getPluginRelease(pluginId, "1.0.0")).toMatchObject({
      digest: "sha256:a",
      source: "legacy",
    });
    expect(await db.deletePluginRelease(pluginId, "1.0.0")).toBe(true);
    expect(await db.listPluginReleases(pluginId)).toEqual([]);
  });

  test("checkHealth reads the migrated schema", async () => {
    await expect(database.adapter.checkHealth()).resolves.toBeUndefined();
  });
});
