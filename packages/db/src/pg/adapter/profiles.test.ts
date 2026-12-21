import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { join } from "node:path";
import type { SqlClient } from "@airin/core/sql";
import type { DatabaseAdapter, StoredProfileRecord } from "../../types";
import { createInMemoryDatabase } from "../database";

const NOW = "2020-01-01T00:00:00.000Z";

function profile(
  id: string,
  orgId: string,
  overrides: Partial<StoredProfileRecord> = {}
): StoredProfileRecord {
  return {
    createdAt: NOW,
    id,
    isDefault: false,
    isSuper: false,
    model: null,
    name: id,
    orgId,
    systemPrompt: "",
    updatedAt: NOW,
    ...overrides,
  };
}

async function insertOrg(
  sql: SqlClient,
  id: string,
  archivedAt: string | null = null
): Promise<void> {
  await sql.run(
    "INSERT INTO organizations (id, name, slug, created_at, updated_at, archived_at) VALUES ($1, $1, $1, $2, $2, $3)",
    [id, NOW, archivedAt]
  );
}

function tool(id: string, orgId: string | null) {
  return {
    createdAt: NOW,
    description: id,
    handlerConfig: {},
    handlerType: "builtin",
    id,
    name: id,
    orgId,
    updatedAt: NOW,
  };
}

function toolkit(id: string, orgId: string) {
  return {
    cachedTools: [],
    createdAt: NOW,
    displayName: id,
    id,
    lastError: null,
    orgId,
    status: "enabled" as const,
    toolkitSlug: id,
    updatedAt: NOW,
  };
}

describe("Postgres profile adapter", () => {
  let database: ReturnType<typeof createInMemoryDatabase>;
  let db: DatabaseAdapter;

  beforeEach(async () => {
    database = createInMemoryDatabase({ foreignKeys: true });
    db = database.adapter;
    await insertOrg(database.sql, "org_a");
    await insertOrg(database.sql, "org_b");
  });

  afterEach(async () => {
    await database.close();
  });

  describe("moveProfile", () => {
    const workspaceFrom = join("/data", "org_a", "mover");
    const workspaceTo = join("/data", "org_b", "mover");

    beforeEach(async () => {
      await db.upsertProfile(profile("mover", "org_a", { isDefault: true }));
      await db.upsertProfile(
        profile("successor", "org_a", { createdAt: "2020-01-02T00:00:00.000Z" })
      );
      await db.upsertTool(tool("tool_global", null));
      await db.upsertTool(tool("tool_org_a", "org_a"));
      await db.assignToolToProfile("mover", "tool_global");
      await db.assignToolToProfile("mover", "tool_org_a");
      await db.upsertComposioToolkit(toolkit("ctk_a", "org_a"));
      await db.replaceProfileComposioToolkits("mover", [
        { allowedActions: null, profileId: "mover", toolkitId: "ctk_a" },
      ]);
      await database.sql.run(
        "INSERT INTO skills (id, name, description, source_path, org_id, created_at, updated_at) VALUES ('skill_local', 'local', '', $1, 'org_a', $2, $2)",
        [join(workspaceFrom, "skills", "local", "SKILL.md"), NOW]
      );
      await database.sql.run(
        "INSERT INTO profile_skills (profile_id, skill_id) VALUES ('mover', 'skill_local')"
      );
    });

    test("moves the profile, promotes a successor and drops foreign assignments", async () => {
      await db.moveProfile(
        "mover",
        "org_a",
        "org_b",
        workspaceFrom,
        workspaceTo
      );

      expect(await db.getProfile("mover")).toMatchObject({
        isDefault: false,
        orgId: "org_b",
      });
      expect((await db.getDefaultProfileForOrg("org_a"))?.id).toBe("successor");
      expect(
        (await db.listToolsForProfile("mover")).map((row) => row.id)
      ).toEqual(["tool_global"]);
      expect(await db.listProfileComposioToolkits("mover")).toEqual([]);
      expect(
        await database.sql.one(
          "SELECT org_id, source_path FROM skills WHERE id = 'skill_local'"
        )
      ).toEqual({
        org_id: "org_b",
        source_path: join(workspaceTo, "skills", "local", "SKILL.md"),
      });
      // The skill now belongs to org_b, so the assignment survives.
      expect(
        await database.sql.one(
          "SELECT skill_id FROM profile_skills WHERE profile_id = 'mover'"
        )
      ).toEqual({ skill_id: "skill_local" });
    });

    test("refuses while another profile uses the profile's local skill", async () => {
      await database.sql.run(
        "INSERT INTO profile_skills (profile_id, skill_id) VALUES ('successor', 'skill_local')"
      );

      await expect(
        db.moveProfile("mover", "org_a", "org_b", workspaceFrom, workspaceTo)
        // oxlint-disable-next-line anti-slop/no-copy-assertions -- Postgres reports this outcome only as message text.
      ).rejects.toThrow("Unassign this profile's local skills");
      // Rolled back: the default promotion did not stick.
      expect((await db.getDefaultProfileForOrg("org_a"))?.id).toBe("mover");
    });

    test("rejects unknown, same-org, super and archived-target moves", async () => {
      await insertOrg(database.sql, "org_gone", NOW);
      await db.upsertProfile(profile("airin", "org_a", { isSuper: true }));

      await expect(
        db.moveProfile("missing", "org_a", "org_b", workspaceFrom, workspaceTo)
        // oxlint-disable-next-line anti-slop/no-copy-assertions -- Postgres reports this outcome only as message text.
      ).rejects.toThrow("Profile not found.");
      await expect(
        db.moveProfile("mover", "org_a", "org_a", workspaceFrom, workspaceTo)
        // oxlint-disable-next-line anti-slop/no-copy-assertions -- Postgres reports this outcome only as message text.
      ).rejects.toThrow("Choose another organization.");
      await expect(
        db.moveProfile("airin", "org_a", "org_b", workspaceFrom, workspaceTo)
        // oxlint-disable-next-line anti-slop/no-copy-assertions -- Postgres reports this outcome only as message text.
      ).rejects.toThrow("Airin cannot be moved.");
      await expect(
        db.moveProfile("mover", "org_a", "org_gone", workspaceFrom, workspaceTo)
        // oxlint-disable-next-line anti-slop/no-copy-assertions -- Postgres reports this outcome only as message text.
      ).rejects.toThrow("Destination organization is unavailable.");
    });
  });

  describe("deleteProfileAndPromoteDefault", () => {
    beforeEach(async () => {
      await db.upsertProfile(profile("first", "org_a", { isDefault: true }));
      await db.upsertProfile(profile("second", "org_a"));
    });

    test("refuses to delete the default without a successor", async () => {
      await expect(
        db.deleteProfileAndPromoteDefault("first", "org_a")
        // oxlint-disable-next-line anti-slop/no-copy-assertions -- Postgres reports this outcome only as message text.
      ).rejects.toThrow("Default profile changed during deletion.");
      expect(await db.getProfile("first")).not.toBeNull();
    });

    test("deletes the default and promotes the successor", async () => {
      expect(
        await db.deleteProfileAndPromoteDefault("first", "org_a", "second")
      ).toBe(true);
      expect(await db.getProfile("first")).toBeNull();
      expect((await db.getDefaultProfileForOrg("org_a"))?.id).toBe("second");
    });

    test("rolls back when the successor does not exist", async () => {
      await expect(
        db.deleteProfileAndPromoteDefault("first", "org_a", "missing")
        // oxlint-disable-next-line anti-slop/no-copy-assertions -- Postgres reports this outcome only as message text.
      ).rejects.toThrow("Successor profile not found.");
      expect((await db.getDefaultProfileForOrg("org_a"))?.id).toBe("first");
    });

    test("returns false for another org's profile", async () => {
      expect(
        await db.deleteProfileAndPromoteDefault("second", "org_b", "first")
      ).toBe(false);
      expect(await db.getProfile("second")).not.toBeNull();
    });
  });

  test("deleteTool removes the tool and every assignment", async () => {
    await db.upsertProfile(profile("p1", "org_a"));
    await db.upsertProfile(profile("p2", "org_a"));
    await db.upsertTool(tool("tool_x", null));
    await db.assignToolToProfile("p1", "tool_x");
    await db.assignToolToProfile("p2", "tool_x");
    await db.assignToolToProfile("p2", "tool_x");

    expect(await db.deleteTool("tool_x")).toBe(true);
    expect(await db.getTool("tool_x")).toBeNull();
    expect(await db.listToolsForProfile("p1")).toEqual([]);
    expect(await db.listToolsForProfile("p2")).toEqual([]);
    expect(await db.deleteTool("tool_x")).toBe(false);
  });

  test("deleteMcpServer removes the server and every assignment", async () => {
    await db.upsertProfile(profile("p1", "org_a"));
    await db.upsertMcpServer({
      cachedTools: [],
      config: { url: "https://mcp.example.com" },
      createdAt: NOW,
      enabled: true,
      id: "mcp_x",
      lastError: null,
      name: "mcp_x",
      orgId: "org_a",
      status: "disconnected",
      transport: "http",
      updatedAt: NOW,
    });
    await db.assignMcpServerToProfile("p1", "mcp_x");

    expect(await db.countProfileMcpAssignments()).toBe(1);
    expect(await db.listMcpServerProfileCounts()).toEqual({ mcp_x: 1 });
    expect((await db.getMcpServerByName("mcp_x", "org_a"))?.id).toBe("mcp_x");
    expect(await db.getMcpServerByName("mcp_x")).toBeNull();
    expect(await db.deleteMcpServer("mcp_x")).toBe(true);
    expect(await db.countProfileMcpAssignments()).toBe(0);
    expect(await db.listMcpServersForProfile("p1")).toEqual([]);
    expect(await db.deleteMcpServer("mcp_x")).toBe(false);
  });

  test("replaceProfileComposioToolkits keeps prior rows when an insert fails", async () => {
    await db.upsertProfile(profile("p1", "org_a"));
    await db.upsertComposioToolkit(toolkit("ctk_a", "org_a"));
    await db.replaceProfileComposioToolkits("p1", [
      { allowedActions: ["A"], profileId: "p1", toolkitId: "ctk_a" },
    ]);

    // Unknown toolkit: foreign key violation after the delete ran.
    await expect(
      db.replaceProfileComposioToolkits("p1", [
        { allowedActions: null, profileId: "p1", toolkitId: "ctk_missing" },
      ])
    ).rejects.toThrow();
    expect(await db.listProfileComposioToolkits("p1")).toEqual([
      { allowedActions: ["A"], profileId: "p1", toolkitId: "ctk_a" },
    ]);
  });
});
