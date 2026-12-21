import type { SqlClient } from "@airin/core/sql";
import { LLM_USAGE_STATS_ID } from "../../constants";
import type { DatabaseAdapter } from "../../types";
import {
  toLlmUsageActorStatsRecord,
  toLlmUsageDailyStatsRecord,
  toLlmUsageModelStatsRecord,
  toLlmUsageStatsRecord,
} from "./mappers-1";
import type {
  LlmUsageActorStatsRow,
  LlmUsageDailyStatsRow,
  LlmUsageModelStatsRow,
  LlmUsageStatsRow,
} from "./rows";

export type UsageStatsMethods = Pick<
  DatabaseAdapter,
  | "getLlmUsageStats"
  | "incrementLlmTurnUsage"
  | "incrementLlmUsageDailyStats"
  | "incrementLlmUsageStats"
  | "incrementLlmUsageStatsByActor"
  | "incrementLlmUsageStatsByModel"
  | "listLlmTurnUsage"
  | "listLlmUsageDailyStats"
  | "listLlmUsageStatsByActor"
  | "listLlmUsageStatsByModel"
  | "releaseMonthlyLlmQuota"
  | "tryReserveMonthlyLlmQuota"
>;

const QUOTA_HOLD_TTL_MS = 60 * 60 * 1000;

const incrementLlmUsageStatsSql = `
  INSERT INTO llm_usage_stats (
    org_id, id, request_count, input_tokens, output_tokens,
    estimated_cost_usd, tracked_since, updated_at
  )
  VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
  ON CONFLICT (org_id, id) DO UPDATE SET
    request_count = llm_usage_stats.request_count + EXCLUDED.request_count,
    input_tokens = llm_usage_stats.input_tokens + EXCLUDED.input_tokens,
    output_tokens = llm_usage_stats.output_tokens + EXCLUDED.output_tokens,
    estimated_cost_usd = llm_usage_stats.estimated_cost_usd + EXCLUDED.estimated_cost_usd,
    updated_at = EXCLUDED.updated_at
`;

const incrementLlmUsageStatsByModelSql = `
  INSERT INTO llm_usage_model_stats (
    org_id, model_id, request_count, input_tokens, output_tokens,
    estimated_cost_usd, tracked_since, updated_at
  )
  VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
  ON CONFLICT (org_id, model_id) DO UPDATE SET
    request_count = llm_usage_model_stats.request_count + EXCLUDED.request_count,
    input_tokens = llm_usage_model_stats.input_tokens + EXCLUDED.input_tokens,
    output_tokens = llm_usage_model_stats.output_tokens + EXCLUDED.output_tokens,
    estimated_cost_usd = llm_usage_model_stats.estimated_cost_usd + EXCLUDED.estimated_cost_usd,
    updated_at = EXCLUDED.updated_at
`;

// An empty string stands for "no agent" or "no user": a NULL in a key column
// never matches another NULL, so NULL would split the unattributed group.
const incrementLlmUsageStatsByActorSql = `
  INSERT INTO llm_usage_actor_stats (
    org_id, profile_id, user_id, request_count, input_tokens, output_tokens,
    estimated_cost_usd, tracked_since, updated_at
  )
  VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
  ON CONFLICT (org_id, profile_id, user_id) DO UPDATE SET
    request_count = llm_usage_actor_stats.request_count + EXCLUDED.request_count,
    input_tokens = llm_usage_actor_stats.input_tokens + EXCLUDED.input_tokens,
    output_tokens = llm_usage_actor_stats.output_tokens + EXCLUDED.output_tokens,
    estimated_cost_usd = llm_usage_actor_stats.estimated_cost_usd + EXCLUDED.estimated_cost_usd,
    updated_at = EXCLUDED.updated_at
`;

const incrementLlmUsageDailyStatsSql = `
  INSERT INTO llm_usage_daily_stats (
    org_id, day, model_id, provider, request_count, input_tokens,
    output_tokens, estimated_cost_usd, updated_at
  )
  VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
  ON CONFLICT (org_id, day, model_id, provider) DO UPDATE SET
    request_count = llm_usage_daily_stats.request_count + EXCLUDED.request_count,
    input_tokens = llm_usage_daily_stats.input_tokens + EXCLUDED.input_tokens,
    output_tokens = llm_usage_daily_stats.output_tokens + EXCLUDED.output_tokens,
    estimated_cost_usd = llm_usage_daily_stats.estimated_cost_usd + EXCLUDED.estimated_cost_usd,
    updated_at = EXCLUDED.updated_at
`;

const incrementLlmTurnUsageSql = `
  INSERT INTO llm_turn_usage (
    org_id, bucket, arm, turns, input_tokens, output_tokens, estimated_turns, updated_at
  )
  VALUES ($1, $2, $3, 1, $4, $5, $6, $7)
  ON CONFLICT (org_id, bucket, arm) DO UPDATE SET
    turns = llm_turn_usage.turns + 1,
    input_tokens = llm_turn_usage.input_tokens + EXCLUDED.input_tokens,
    output_tokens = llm_turn_usage.output_tokens + EXCLUDED.output_tokens,
    estimated_turns = llm_turn_usage.estimated_turns + EXCLUDED.estimated_turns,
    updated_at = EXCLUDED.updated_at
`;

// One row per LLM call in flight. Usage already spent comes from the ledger
// ($5, $6), so a hold only has to cover calls that have not reported yet.
// ponytail: a hold older than an hour ($7 is the cutoff) belongs to a call that
// died without releasing (crash, hung provider) and is ignored; nothing sweeps
// those rows.
const tryReserveMonthlyLlmQuotaSql = `
  WITH held AS (
    SELECT COUNT(*) AS turns, COALESCE(SUM(reserved_tokens), 0)::bigint AS tokens
    FROM org_llm_quota_reservations
    WHERE org_id = $1::text
      AND created_at > $7::text
  )
  INSERT INTO org_llm_quota_reservations (id, org_id, reserved_tokens, created_at)
  SELECT $2::text, o.id, $3::bigint, $4::text
  FROM organizations AS o, held
  WHERE o.id = $1::text
    AND o.archived_at IS NULL
    AND (o.monthly_llm_turn_limit IS NULL OR o.monthly_llm_turn_limit <= 0
      OR $5::bigint + held.turns + 1 <= o.monthly_llm_turn_limit)
    AND (o.monthly_llm_token_limit IS NULL OR o.monthly_llm_token_limit <= 0
      OR $6::bigint + held.tokens + $3::bigint <= o.monthly_llm_token_limit)
`;

function holdCutoff(createdAt: string): string | null {
  const createdAtMs = Date.parse(createdAt);

  // An unparsable time made SQLite's strftime return NULL, so no hold counted.
  return Number.isFinite(createdAtMs)
    ? new Date(createdAtMs - QUOTA_HOLD_TTL_MS).toISOString()
    : null;
}

export function createUsageStatsMethods(sql: SqlClient): UsageStatsMethods {
  return {
    async getLlmUsageStats(orgId) {
      const row = await sql.one<LlmUsageStatsRow>(
        "SELECT * FROM llm_usage_stats WHERE org_id = $1 AND id = $2",
        [orgId, LLM_USAGE_STATS_ID]
      );

      return row ? toLlmUsageStatsRecord(row) : null;
    },

    async incrementLlmTurnUsage(orgId, delta) {
      const updatedAt = new Date().toISOString();
      await sql.run(incrementLlmTurnUsageSql, [
        orgId,
        updatedAt.slice(0, 10),
        // Legacy arm column, see migrateLlmTurnUsageTable.
        "none",
        delta.inputTokens,
        delta.outputTokens,
        delta.estimated ? 1 : 0,
        updatedAt,
      ]);
    },

    async incrementLlmUsageDailyStats(orgId, key, delta) {
      await sql.run(incrementLlmUsageDailyStatsSql, [
        orgId,
        key.day,
        key.modelId,
        key.provider,
        delta.requestCount,
        delta.inputTokens,
        delta.outputTokens,
        delta.estimatedCostUsd,
        new Date().toISOString(),
      ]);
    },

    async incrementLlmUsageStats(orgId, delta, trackedSince) {
      await sql.run(incrementLlmUsageStatsSql, [
        orgId,
        LLM_USAGE_STATS_ID,
        delta.requestCount,
        delta.inputTokens,
        delta.outputTokens,
        delta.estimatedCostUsd,
        trackedSince,
        new Date().toISOString(),
      ]);
    },

    async incrementLlmUsageStatsByActor(orgId, actor, delta, trackedSince) {
      await sql.run(incrementLlmUsageStatsByActorSql, [
        orgId,
        actor.profileId?.trim() ?? "",
        actor.userId?.trim() ?? "",
        delta.requestCount,
        delta.inputTokens,
        delta.outputTokens,
        delta.estimatedCostUsd,
        trackedSince,
        new Date().toISOString(),
      ]);
    },

    async incrementLlmUsageStatsByModel(orgId, modelId, delta, trackedSince) {
      await sql.run(incrementLlmUsageStatsByModelSql, [
        orgId,
        modelId,
        delta.requestCount,
        delta.inputTokens,
        delta.outputTokens,
        delta.estimatedCostUsd,
        trackedSince,
        new Date().toISOString(),
      ]);
    },

    async listLlmTurnUsage(orgId) {
      const rows = await sql.many<{
        bucket: string;
        estimated_turns: number;
        input_tokens: number;
        org_id: string;
        output_tokens: number;
        turns: number;
      }>(
        `SELECT * FROM llm_turn_usage WHERE org_id = $1 ORDER BY bucket COLLATE "C" ASC`,
        [orgId]
      );

      return rows.map((row) => ({
        bucket: row.bucket,
        estimatedTurns: row.estimated_turns,
        inputTokens: row.input_tokens,
        orgId: row.org_id,
        outputTokens: row.output_tokens,
        turns: row.turns,
      }));
    },

    async listLlmUsageDailyStats(orgId, sinceDay) {
      const rows = await sql.many<LlmUsageDailyStatsRow>(
        `SELECT * FROM llm_usage_daily_stats
         WHERE org_id = $1 AND day >= $2
         ORDER BY day COLLATE "C" ASC, model_id COLLATE "C" ASC, provider COLLATE "C" ASC`,
        [orgId, sinceDay]
      );

      return rows.map((row) => toLlmUsageDailyStatsRecord(row));
    },

    async listLlmUsageStatsByActor(orgId) {
      const rows = await sql.many<LlmUsageActorStatsRow>(
        `SELECT * FROM llm_usage_actor_stats
         WHERE org_id = $1
         ORDER BY request_count DESC, input_tokens + output_tokens DESC`,
        [orgId]
      );

      return rows.map((row) => toLlmUsageActorStatsRecord(row));
    },

    async listLlmUsageStatsByModel(orgId) {
      const rows = await sql.many<LlmUsageModelStatsRow>(
        `SELECT * FROM llm_usage_model_stats
         WHERE org_id = $1
         ORDER BY request_count DESC, input_tokens + output_tokens DESC, model_id COLLATE "C" ASC`,
        [orgId]
      );

      return rows.map((row) => toLlmUsageModelStatsRecord(row));
    },

    // Deleting the row is the release, so a second call for the same id frees
    // nothing and the held total cannot go below zero.
    async releaseMonthlyLlmQuota(orgId, reservationId) {
      await sql.run(
        "DELETE FROM org_llm_quota_reservations WHERE id = $1 AND org_id = $2",
        [reservationId, orgId]
      );
    },

    async tryReserveMonthlyLlmQuota(input) {
      // SQLite serialized writers; Postgres does not. Locking the org row makes
      // concurrent reservations for one org queue, and the INSERT then runs as
      // a new statement whose snapshot sees every hold committed before it.
      return await sql.transaction(async (tx) => {
        await tx.one(
          "SELECT 1 FROM organizations WHERE id = $1 FOR NO KEY UPDATE",
          [input.orgId]
        );

        const inserted = await tx.run(tryReserveMonthlyLlmQuotaSql, [
          input.orgId,
          input.reservationId,
          input.reservedTokens,
          input.createdAt,
          input.existingTurns,
          input.existingTokens,
          holdCutoff(input.createdAt),
        ]);

        return inserted === 1;
      });
    },
  };
}
