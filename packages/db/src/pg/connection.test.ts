import { describe, expect, test } from "bun:test";
import type { SqlConnection } from "@airin/core/sql";
import { isUniqueViolation } from "@airin/core/sql";
import {
  openPostgresServer,
  openSqlConnection,
  redactDatabaseUrl,
} from "./connection";
import { lazySqlClient, openMemoryDatabase } from "./memory";
import { MIGRATIONS, migratePostgres } from "./migrations";

const serverUrl = process.env.AIRIN_TEST_POSTGRES_URL;

async function withConnection(
  open: () => Promise<SqlConnection>,
  run: (sql: SqlConnection) => Promise<void>
) {
  const sql = await open();

  try {
    await run(sql);
  } finally {
    await sql.close();
  }
}

/** A pool spreads queries over connections, so tests cannot use TEMP tables. */
async function scratchTable(sql: SqlConnection): Promise<string> {
  const name = `scratch_${crypto.randomUUID().replaceAll("-", "")}`;
  await sql.exec(`CREATE TABLE ${name} (id TEXT PRIMARY KEY)`);

  return name;
}

function contract(open: () => Promise<SqlConnection>) {
  test("normalizes int8 and binds booleans as integers", async () => {
    await withConnection(open, async (sql) => {
      const row = await sql.one<{ b: number; c: number; flag: number }>(
        "SELECT 5::bigint AS b, count(*) AS c, $1::bigint AS flag",
        [true]
      );

      expect(row).toEqual({ b: 5, c: 1, flag: 1 });
    });
  });

  test("keeps quoted camelCase aliases", async () => {
    await withConnection(open, async (sql) => {
      const row = await sql.one('SELECT 1 AS "camelCase"');
      expect(row).toEqual({ camelCase: 1 });
    });
  });

  test("commits, rolls back and nests with savepoints", async () => {
    await withConnection(open, async (sql) => {
      const t = await scratchTable(sql);
      await sql.transaction(async (tx) => {
        await tx.run(`INSERT INTO ${t} VALUES ($1)`, ["a"]);
        await tx
          .transaction(async (inner) => {
            await inner.run(`INSERT INTO ${t} VALUES ($1)`, ["b"]);
            throw new Error("inner");
          })
          .catch(() => undefined);
      });
      await sql
        .transaction(async (tx) => {
          await tx.run(`INSERT INTO ${t} VALUES ($1)`, ["c"]);
          throw new Error("outer");
        })
        .catch(() => undefined);
      const rows = await sql.many<{ id: string }>(`SELECT id FROM ${t}`);
      expect(rows.map((row) => row.id)).toEqual(["a"]);
    });
  });

  test("reports affected rows and unique violations", async () => {
    await withConnection(open, async (sql) => {
      const u = await scratchTable(sql);
      expect(
        await sql.run(`INSERT INTO ${u} VALUES ($1), ($2)`, ["a", "b"])
      ).toBe(2);
      expect(await sql.run(`UPDATE ${u} SET id = id || 'x'`)).toBe(2);

      const error = await sql
        .run(`INSERT INTO ${u} VALUES ($1)`, ["ax"])
        // oxlint-disable-next-line anti-slop/no-unknown-parameters -- Accepts untyped SQL driver or JSON values and narrows them here.
        .catch((caught: unknown) => caught);

      expect(isUniqueViolation(error)).toBe(true);
    });
  });
}

describe("PGlite", () => {
  contract(() => openSqlConnection(":memory:"));

  test("memory databases start migrated and skip foreign keys", async () => {
    await withConnection(openMemoryDatabase, async (sql) => {
      const applied = await sql.many<{ id: string }>(
        "SELECT id FROM schema_migrations"
      );

      expect(applied.map((row) => row.id)).toEqual(
        MIGRATIONS.map((migration) => migration.id)
      );
      await sql.run(
        "INSERT INTO org_members (org_id, user_id, role, created_at) VALUES ($1, $2, $3, $4)",
        ["missing-org", "missing-user", "member", "now"]
      );
    });
  });

  test("migrations are idempotent", async () => {
    await withConnection(openMemoryDatabase, async (sql) => {
      expect(await migratePostgres(sql)).toEqual([]);
    });
  });

  test("audit events stay append-only in tests", async () => {
    await withConnection(openMemoryDatabase, async (sql) => {
      await sql.run(
        "INSERT INTO audit_events (id, action, resource_type, created_at) VALUES ($1, $2, $3, $4)",
        ["e1", "a", "r", "now"]
      );
      expect(sql.run("DELETE FROM audit_events")).rejects.toThrow(
        "append-only"
      );
    });
  });

  test("lazy client opens on first use", async () => {
    const lazy = lazySqlClient(openMemoryDatabase);
    expect(await lazy.client.one("SELECT 1 AS one")).toEqual({ one: 1 });
    await lazy.close();
  });
});

describe.skipIf(!serverUrl)("Postgres server", () => {
  contract(() => openSqlConnection(serverUrl ?? ""));

  test("pool connections run concurrent transactions", async () => {
    const sql = openPostgresServer(serverUrl ?? "");

    try {
      const results = await Promise.all(
        [1, 2, 3].map((value) =>
          sql.transaction(async (tx) =>
            tx.one<{ v: number }>("SELECT $1::int AS v", [value])
          )
        )
      );

      expect(results.map((row) => row?.v)).toEqual([1, 2, 3]);
    } finally {
      await sql.close();
    }
  });
});

describe("redactDatabaseUrl", () => {
  test("hides the password of a postgres URL and leaves other targets alone", () => {
    expect(redactDatabaseUrl("postgres://airin:s3cret@db:5432/airin")).toBe(
      "postgres://airin:***@db:5432/airin"
    );
    expect(redactDatabaseUrl("file:data/pglite")).toBe("file:data/pglite");
  });
});
