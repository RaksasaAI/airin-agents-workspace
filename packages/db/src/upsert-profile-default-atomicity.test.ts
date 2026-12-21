import { describe, expect, test } from "bun:test";
import type { SqlClient } from "@airin/core/sql";
import { createDatabase, createInMemoryDatabase } from "./index";
import type { DatabaseAdapter, StoredProfileRecord } from "./types";

const NOW = "2020-01-01T00:00:00.000Z";

const POSTGRES_URL = process.env.AIRIN_TEST_POSTGRES_URL?.trim();

function profile(
  id: string,
  orgId: string,
  isDefault: boolean
): StoredProfileRecord {
  return {
    createdAt: NOW,
    id,
    isDefault,
    isSuper: false,
    model: null,
    name: id,
    orgId,
    systemPrompt: "",
    updatedAt: NOW,
  };
}

async function insertOrg(sql: SqlClient, id: string): Promise<void> {
  await sql.run(
    "INSERT INTO organizations (id, name, slug, created_at, updated_at) VALUES ($1, $1, $1, $2, $2)",
    [id, NOW]
  );
}

async function defaultIds(
  adapter: DatabaseAdapter,
  orgId: string
): Promise<string[]> {
  return (await adapter.listProfilesForOrg(orgId))
    .filter((row) => row.isDefault)
    .map((row) => row.id);
}

describe("upsertProfile default atomicity", () => {
  test("keeps the prior default when clear-then-upsert rolls back", async () => {
    const database = createInMemoryDatabase({ foreignKeys: true });

    try {
      await insertOrg(database.sql, "org_test");
      await database.adapter.upsertProfile(
        profile("profile_a", "org_test", true)
      );
      await database.adapter.upsertProfile(
        profile("profile_b", "org_test", false)
      );
      await database.sql.exec(`
        CREATE FUNCTION fail_default_upsert_profile_b() RETURNS trigger AS $$
        BEGIN
          IF NEW.id = 'profile_b' AND NEW.is_default = 1 THEN
            RAISE EXCEPTION 'forced default upsert failure';
          END IF;
          RETURN NEW;
        END;
        $$ LANGUAGE plpgsql;
        CREATE TRIGGER fail_default_upsert_profile_b
        BEFORE UPDATE OF is_default ON profiles
        FOR EACH ROW EXECUTE FUNCTION fail_default_upsert_profile_b();
      `);

      await expect(
        database.adapter.upsertProfile(profile("profile_b", "org_test", true))
      ).rejects.toThrow();

      expect(await defaultIds(database.adapter, "org_test")).toEqual([
        "profile_a",
      ]);
    } finally {
      await database.close();
    }
  });

  test("concurrent default upserts leave exactly one default", async () => {
    const database = createInMemoryDatabase({ foreignKeys: true });

    try {
      await insertOrg(database.sql, "org_test");
      await database.adapter.upsertProfile(
        profile("profile_a", "org_test", false)
      );
      await Promise.all([
        database.adapter.upsertProfile(profile("profile_a", "org_test", true)),
        database.adapter.upsertProfile(profile("profile_b", "org_test", true)),
      ]);

      const defaults = await defaultIds(database.adapter, "org_test");

      expect(defaults).toHaveLength(1);
      expect(["profile_a", "profile_b"]).toContain(defaults[0]!);
    } finally {
      await database.close();
    }
  });

  test.skipIf(!POSTGRES_URL)(
    "concurrent default upserts on separate connections leave one default",
    async () => {
      const left = await createDatabase(POSTGRES_URL!);
      const right = await createDatabase(POSTGRES_URL!);
      const suffix = crypto.randomUUID();
      const orgId = `org_default_race_${suffix}`;

      try {
        await insertOrg(left.sql, orgId);
        await left.adapter.upsertProfile(profile(`a_${suffix}`, orgId, false));

        // New rows on both sides: only the per-org lock keeps this at one.
        for (let round = 0; round < 5; round += 1) {
          await Promise.all([
            left.adapter.upsertProfile(
              profile(`l${round}_${suffix}`, orgId, true)
            ),
            right.adapter.upsertProfile(
              profile(`r${round}_${suffix}`, orgId, true)
            ),
          ]);

          expect(await defaultIds(left.adapter, orgId)).toHaveLength(1);
        }
      } finally {
        await left.sql.run("DELETE FROM organizations WHERE id = $1", [orgId]);
        await left.close();
        await right.close();
      }
    }
  );
});
