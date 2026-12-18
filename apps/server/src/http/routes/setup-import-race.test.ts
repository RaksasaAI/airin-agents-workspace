import { describe, expect, test } from "bun:test";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { getUserConfigDir } from "@airin/core";
import { createAirinDataExport } from "../../services/data-portability";
import { setupTestConfigDir } from "../../test-config-dir";
import { createMinimalHonoApp } from "../test-app-helpers";

setupTestConfigDir("airin-setup-import-race-test-");

describe("setup import restore race", () => {
  test("a restore whose upload finishes after setup does not replace the install", async () => {
    const { app, databaseAdapter } = createMinimalHonoApp({
      agent: {
        listProfiles: async () => ({ profiles: [{ id: "default" }] }),
        providerConfigured: true,
      },
    });

    const configPath = join(getUserConfigDir(), "config.ini");
    await writeFile(configPath, "original");

    const archive = (
      await createAirinDataExport({ rootDir: getUserConfigDir() })
    ).data;

    await writeFile(configPath, "set up meanwhile");

    const half = Math.floor(archive.length / 2);

    let pulls = 0;

    const body = new ReadableStream<Uint8Array>({
      async pull(controller) {
        pulls += 1;

        if (pulls === 1) {
          controller.enqueue(archive.subarray(0, half));

          return;
        }

        // The operator completes setup while the upload is still running.
        await databaseAdapter.createUser({
          createdAt: new Date().toISOString(),
          email: "first-admin@example.com",
          id: "user_first_admin",
          passwordHash: "x",
          updatedAt: new Date().toISOString(),
        });
        controller.enqueue(archive.subarray(half));
        controller.close();
      },
    });

    const response = await app.fetch(
      new Request(
        "http://localhost:4310/v1/auth/setup/import/restore?confirm=true",
        {
          body,
          headers: { "Content-Type": "application/zip" },
          method: "POST",
        }
      )
    );

    expect(response.status).toBe(409);
    await expect(readFile(configPath, "utf8")).resolves.toBe(
      "set up meanwhile"
    );
  });
});
