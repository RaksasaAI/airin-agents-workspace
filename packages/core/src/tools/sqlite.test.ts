import { Database } from "bun:sqlite";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
// Core cannot depend on @airin/db (db depends on core); tests reach the
// provider through its source path.
import { createSandboxProvider } from "../../../db/src/pg/sandbox";
import { type SandboxProvider, setSandboxProvider } from "../sql/sandbox";
import {
  getOrgWorkflowSqlitePath,
  inspectWorkflowSqlite,
  runSqliteTool,
} from "./sqlite";

const previousConfigDir = process.env.AIRIN_CONFIG_DIR;

let provider: SandboxProvider;

beforeEach(() => {
  provider = createSandboxProvider();
  setSandboxProvider(provider);
});

afterEach(async () => {
  setSandboxProvider(undefined);
  await provider.close();

  if (previousConfigDir === undefined) {
    delete process.env.AIRIN_CONFIG_DIR;
  } else {
    process.env.AIRIN_CONFIG_DIR = previousConfigDir;
  }
});

const org = (name: string) => ({ orgId: name });

describe("sqlite tool (Postgres sandbox)", () => {
  test("stops at the row limit instead of reading every row", async () => {
    const result = await runSqliteTool(
      { sql: "SELECT i FROM generate_series(1, 3000000) AS i" },
      org("org_rows")
    );

    expect(result).toMatchObject({ truncated: true });
    expect("rows" in result && result.rows).toHaveLength(1000);
  });

  test("stops at the size limit when rows are large", async () => {
    const result = await runSqliteTool(
      {
        sql: "SELECT i, repeat('x', 100000) AS big FROM generate_series(1, 100) AS i",
      },
      org("org_size")
    );

    expect(result).toMatchObject({ truncated: true });
    expect("rows" in result && result.rows.length).toBeLessThan(11);
  });

  test("creates, writes and reads in the org's own schema", async () => {
    await runSqliteTool(
      { sql: "CREATE TABLE items (name TEXT, qty BIGINT)" },
      org("org_a")
    );
    expect(
      await runSqliteTool(
        {
          params: ["alpha", 2],
          sql: "INSERT INTO items (name, qty) VALUES ($1, $2)",
        },
        org("org_a")
      )
    ).toEqual({ changes: 1 });
    expect(
      await runSqliteTool(
        {
          params: ["alpha"],
          sql: "SELECT name, qty FROM items WHERE name = $1",
        },
        org("org_a")
      )
    ).toEqual({ columns: ["name", "qty"], rows: [{ name: "alpha", qty: 2 }] });
    expect(
      await runSqliteTool(
        { sql: "UPDATE items SET qty = qty + 1 RETURNING qty" },
        org("org_a")
      )
    ).toEqual({ columns: ["qty"], rows: [{ qty: 3 }] });
    // Another org has its own sandbox and does not see the table.
    await expect(
      runSqliteTool({ sql: "SELECT * FROM items" }, org("org_b"))
    ).rejects.toThrow();
  });

  test("a WITH that writes still runs", async () => {
    await runSqliteTool({ sql: "CREATE TABLE log (v TEXT)" }, org("org_w"));
    expect(
      await runSqliteTool(
        {
          sql: "WITH added AS (INSERT INTO log VALUES ('x') RETURNING v) SELECT v FROM added",
        },
        org("org_w")
      )
    ).toEqual({ columns: ["v"], rows: [{ v: "x" }] });
  });

  test("rejects several statements and transaction control", async () => {
    await expect(
      runSqliteTool({ sql: "SELECT 1; SELECT 2" }, org("org_t"))
    ).rejects.toThrow("one SQL statement");
    await expect(runSqliteTool({ sql: "BEGIN" }, org("org_t"))).rejects.toThrow(
      "Transaction"
    );
    // A `;` inside a string is not a second statement.
    expect(
      await runSqliteTool({ sql: "SELECT 'a;b' AS v;" }, org("org_t"))
    ).toEqual({ columns: ["v"], rows: [{ v: "a;b" }] });
  });

  test("requires orgId", async () => {
    await expect(runSqliteTool({ sql: "SELECT 1" }, {})).rejects.toThrow(
      "orgId"
    );
  });

  test("inspects tables and preview rows", async () => {
    await runSqliteTool(
      { sql: "CREATE TABLE items (name TEXT)" },
      org("org_i")
    );
    await runSqliteTool(
      { params: ["alpha"], sql: "INSERT INTO items (name) VALUES ($1)" },
      org("org_i")
    );
    expect(await inspectWorkflowSqlite("org_i")).toEqual({
      preview: null,
      tables: [{ name: "items", rowCount: 1 }],
    });
    expect(
      (await inspectWorkflowSqlite("org_i", { table: "items" })).preview
    ).toEqual({
      columns: ["name"],
      rows: [{ name: "alpha" }],
      table: "items",
      total: 1,
    });
  });

  test("inspects a missing sandbox as empty and rejects unknown tables", async () => {
    await expect(inspectWorkflowSqlite("org_none")).resolves.toEqual({
      preview: null,
      tables: [],
    });
    await expect(
      inspectWorkflowSqlite("org_none", { table: "items" })
    ).rejects.toThrow("Table not found");
    await runSqliteTool(
      { sql: "CREATE TABLE items (name TEXT)" },
      org("org_none")
    );
    await expect(
      inspectWorkflowSqlite("org_none", { table: "items; DROP TABLE items" })
    ).rejects.toThrow("Table not found");
  });

  test("imports the org's old SQLite file on first use", async () => {
    const dir = await mkdtemp(join(tmpdir(), "airin-sqlite-legacy-"));
    process.env.AIRIN_CONFIG_DIR = dir;

    try {
      const legacy = getOrgWorkflowSqlitePath("org_old");
      await mkdir(dirname(legacy), { recursive: true });
      const source = new Database(legacy);
      source.exec(
        "CREATE TABLE leads (id INTEGER PRIMARY KEY, name TEXT); INSERT INTO leads VALUES (1, 'Ana')"
      );
      source.close();

      expect(
        await runSqliteTool(
          { sql: "SELECT id, name FROM leads" },
          org("org_old")
        )
      ).toEqual({ columns: ["id", "name"], rows: [{ id: 1, name: "Ana" }] });
      expect(existsSync(`${legacy}.migrated`)).toBe(true);
    } finally {
      await rm(dir, { force: true, recursive: true });
    }
  });

  test("resolves the legacy per-org file under the config dir", () => {
    process.env.AIRIN_CONFIG_DIR = "/tmp/airin-config-test";
    expect(getOrgWorkflowSqlitePath("org_abc")).toBe(
      join("/tmp/airin-config-test", "orgs", "org_abc", "workflow-data.sqlite")
    );
  });
});
