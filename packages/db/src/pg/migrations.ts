import type { SqlClient } from "@airin/core/sql";
import baselineTablesA from "../../sql/pg/0001_baseline_01_tables.sql" with {
  type: "text",
};
import baselineTablesB from "../../sql/pg/0001_baseline_02_tables.sql" with {
  type: "text",
};
import baselineIndexes from "../../sql/pg/0001_baseline_03_indexes.sql" with {
  type: "text",
};
import baselineTriggers from "../../sql/pg/0001_baseline_04_triggers.sql" with {
  type: "text",
};
import agentGroups from "../../sql/pg/0002_agent_groups.sql" with {
  type: "text",
};
import googleMeet from "../../sql/pg/0003_google_meet.sql" with {
  type: "text",
};
import kbSearch from "../../sql/pg/0004_kb_search.sql" with { type: "text" };
import sandboxes from "../../sql/pg/0005_sandboxes.sql" with { type: "text" };
import legacyImport from "../../sql/pg/0006_legacy_import.sql" with {
  type: "text",
};
import skillVersionUnique from "../../sql/pg/0007_skill_version_unique.sql" with {
  type: "text",
};

interface Migration {
  id: string;
  sql: string;
}

/**
 * Ordered schema migrations. Never edit an applied entry: append a new one.
 * The SQL files are imported as text so `bun build` bundles them into the
 * server and no file has to be found on disk at runtime.
 */
export const MIGRATIONS: readonly Migration[] = [
  {
    id: "0001_baseline",
    sql: [
      baselineTablesA,
      baselineTablesB,
      baselineIndexes,
      baselineTriggers,
    ].join("\n"),
  },
  { id: "0002_agent_groups", sql: agentGroups },
  { id: "0003_google_meet", sql: googleMeet },
  { id: "0004_kb_search", sql: kbSearch },
  { id: "0005_sandboxes", sql: sandboxes },
  { id: "0006_legacy_import", sql: legacyImport },
  { id: "0007_skill_version_unique", sql: skillVersionUnique },
];

/** Any constant works; it only has to be the same for every server process. */
const MIGRATION_LOCK_KEY = 4_310_001;

/**
 * Applies pending migrations, each in its own transaction, under an advisory
 * lock so two servers starting together cannot both apply one.
 */
export async function migratePostgres(sql: SqlClient): Promise<string[]> {
  return await sql.transaction(async (tx) => {
    await tx.one("SELECT pg_advisory_xact_lock($1)", [MIGRATION_LOCK_KEY]);
    await tx.exec(
      "CREATE TABLE IF NOT EXISTS schema_migrations (id TEXT PRIMARY KEY, applied_at TEXT NOT NULL)"
    );

    const applied = new Set(
      (await tx.many<{ id: string }>("SELECT id FROM schema_migrations")).map(
        (row) => row.id
      )
    );

    const ran: string[] = [];

    for (const migration of MIGRATIONS) {
      if (applied.has(migration.id)) {
        continue;
      }

      await tx.exec(migration.sql);
      await tx.run(
        "INSERT INTO schema_migrations (id, applied_at) VALUES ($1, $2)",
        [migration.id, new Date().toISOString()]
      );
      ran.push(migration.id);
    }

    return ran;
  });
}
