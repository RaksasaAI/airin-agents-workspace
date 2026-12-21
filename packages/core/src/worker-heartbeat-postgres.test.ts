import { describe, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createWorkerHeartbeatStore } from "./worker-heartbeat";
import { advisoryLockKey, isPostgresUrl } from "./worker-lock-postgres";

const url = process.env.AIRIN_TEST_POSTGRES_URL;

test("only postgres URLs select the advisory lock", () => {
  expect(isPostgresUrl("postgres://u@h/db")).toBe(true);
  expect(isPostgresUrl("postgresql://u@h/db")).toBe(true);
  expect(isPostgresUrl("pglite")).toBe(false);
  expect(isPostgresUrl("file:data/sqlite/airin.sqlite")).toBe(false);
  expect(isPostgresUrl(undefined)).toBe(false);
});

test("a lock directory always maps to the same signed 64-bit key", () => {
  const key = BigInt(advisoryLockKey("/a/telegram/conn-1"));

  expect(advisoryLockKey("/a/telegram/conn-1")).toBe(key.toString());
  expect(advisoryLockKey("/a/telegram/conn-2")).not.toBe(key.toString());
  expect(key).toBe(BigInt.asIntN(64, key));
});

describe.skipIf(!url)("worker lock on Postgres", () => {
  const databaseUrl = url ?? "";

  test("only one worker acquires and release permits a replacement", async () => {
    const dir = await mkdtemp(join(tmpdir(), "airin-worker-pg-lock-"));

    const first = createWorkerHeartbeatStore({
      databaseUrl,
      getDir: () => dir,
    });

    const second = createWorkerHeartbeatStore({
      databaseUrl,
      getDir: () => dir,
    });

    try {
      expect(await second.isLeaseHeld()).toBe(false);
      await first.acquire();
      expect(await second.isLeaseHeld()).toBe(true);
      await expect(second.acquire()).rejects.toThrow();
      await first.clear();
      expect(await second.isLeaseHeld()).toBe(false);
      await second.acquire();
      await second.write({
        pid: process.pid,
        updatedAt: new Date().toISOString(),
      });
      expect(await second.isRunning()).toBe(true);
    } finally {
      await first.clear();
      await second.clear();
      await rm(dir, { force: true, recursive: true });
    }
  });

  test("a killed worker releases its advisory lock", async () => {
    const dir = await mkdtemp(join(tmpdir(), "airin-worker-pg-crash-"));

    const modulePath = fileURLToPath(
      new URL("./worker-heartbeat.ts", import.meta.url)
    );

    const script = `import {createWorkerHeartbeatStore} from ${JSON.stringify(modulePath)}; const store = createWorkerHeartbeatStore({databaseUrl: process.argv[2], getDir: () => process.argv[1]}); await store.acquire(); console.log("ready"); setInterval(() => store.read(), 1000);`;

    const child = Bun.spawn(
      [process.execPath, "-e", script, dir, databaseUrl],
      { stderr: "pipe", stdout: "pipe" }
    );

    const replacement = createWorkerHeartbeatStore({
      databaseUrl,
      getDir: () => dir,
    });

    try {
      const reader = child.stdout.getReader();
      const ready = await reader.read();
      expect(new TextDecoder().decode(ready.value)).toContain("ready");
      reader.releaseLock();
      await expect(replacement.acquire()).rejects.toThrow();
      child.kill("SIGKILL");
      await child.exited;
      // The server notices the closed socket a moment later.
      const deadline = Date.now() + 5000;

      while ((await replacement.isLeaseHeld()) && Date.now() < deadline) {
        await Bun.sleep(50);
      }

      await replacement.acquire();
      expect(await replacement.isLeaseHeld()).toBe(true);
    } finally {
      child.kill();
      await child.exited;
      await replacement.clear();
      await rm(dir, { force: true, recursive: true });
    }
  });
});
