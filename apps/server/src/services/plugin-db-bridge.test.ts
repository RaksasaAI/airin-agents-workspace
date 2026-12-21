import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import type { SandboxProvider } from "@airin/core/sql";
import { createSandboxProvider } from "@airin/db";
import {
  createPluginDbSession,
  type PluginDbSession,
  pluginDbError,
} from "./plugin-db-bridge";

describe("plugin db bridge", () => {
  let provider: SandboxProvider;
  let session: PluginDbSession;

  beforeEach(async () => {
    provider = createSandboxProvider();
    const sandbox = await provider.openSandbox("plugin", "org_a/notes");
    await sandbox.exec(
      "CREATE TABLE items (id TEXT PRIMARY KEY, body BYTEA, n BIGINT)"
    );
    session = createPluginDbSession(sandbox);
  });

  afterEach(async () => {
    await session.close();
    await provider.close();
  });

  const rows = () =>
    session.handle({ op: "query", sql: "SELECT id FROM items ORDER BY id" });

  test("runs queries and carries bytes and bigints over JSON", async () => {
    await session.handle({
      op: "run",
      params: [
        "a",
        { __airinSqlBytes: Buffer.from([1, 2, 3]).toString("base64") },
        { __airinSqlBigint: "9007199254740993" },
      ],
      sql: "INSERT INTO items VALUES ($1, $2, $3)",
    });

    // SAFETY: SQL rows match the selected columns; the driver returns them untyped.
    const [row] = (await session.handle({
      op: "query",
      sql: "SELECT body, n::text AS n FROM items",
      // oxlint-disable-next-line anti-slop/no-unsafe-dictionary-type -- SQL rows are keyed by column names known only at runtime.
    })) as Array<Record<string, unknown>>;

    expect(row).toEqual({
      body: { __airinSqlBytes: Buffer.from([1, 2, 3]).toString("base64") },
      n: "9007199254740993",
    });
  });

  test("transactions commit, roll back, and nest", async () => {
    // SAFETY: SQL rows match the selected columns; the driver returns them untyped.
    const outer = (await session.handle({ op: "begin" })) as string;
    await session.handle({
      op: "run",
      params: ["kept"],
      sql: "INSERT INTO items (id) VALUES ($1)",
      tx: outer,
    });
    // SAFETY: SQL rows match the selected columns; the driver returns them untyped.
    const inner = (await session.handle({ op: "begin", tx: outer })) as string;
    await session.handle({
      op: "run",
      params: ["dropped"],
      sql: "INSERT INTO items (id) VALUES ($1)",
      tx: inner,
    });
    await session.handle({ op: "rollback", tx: inner });
    await session.handle({ op: "commit", tx: outer });
    expect(await rows()).toEqual([{ id: "kept" }]);

    // SAFETY: SQL rows match the selected columns; the driver returns them untyped.
    const abandoned = (await session.handle({ op: "begin" })) as string;
    await session.handle({
      op: "run",
      params: ["left open"],
      sql: "INSERT INTO items (id) VALUES ($1)",
      tx: abandoned,
    });
    // The child exited without ending it: close rolls it back.
    await session.close();
    session = createPluginDbSession(
      await provider.openSandbox("plugin", "org_a/notes")
    );
    expect(await rows()).toEqual([{ id: "kept" }]);
  });

  test("refuses transaction control statements and reports SQLSTATE", async () => {
    for (const sql of ["BEGIN", "COMMIT", "SELECT 1; ROLLBACK"]) {
      await expect(session.handle({ op: "exec", sql })).rejects.toThrow(
        /transaction\(\)/
      );
    }

    await session.handle({
      op: "run",
      params: ["a"],
      sql: "INSERT INTO items (id) VALUES ($1)",
    });

    const error = await session
      .handle({
        op: "run",
        params: ["a"],
        sql: "INSERT INTO items (id) VALUES ($1)",
      })
      // oxlint-disable-next-line anti-slop/no-unknown-parameters -- Accepts untyped SQL driver or JSON values and narrows them here.
      .catch((caught: unknown) => caught);

    expect(pluginDbError(error)).toMatchObject({ code: "23505" });
  });
});
