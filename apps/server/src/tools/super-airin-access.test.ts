import { describe, expect, test } from "bun:test";
import type { ToolContext, ToolDefinition } from "@airin/core";
import { requireSuperAirinCaller } from "./super-airin-access";

function fakeTool(): ToolDefinition & { calls: number } {
  const tool = {
    calls: 0,
    description: "Assigns a tool.",
    name: "assign_tool_to_profile",
    parameters: { properties: {}, type: "object" as const },
    async run() {
      tool.calls += 1;

      return { ok: true };
    },
  };

  return tool;
}

const BASE: ToolContext = { orgId: "org_1", profileId: "profile_super" };

describe("requireSuperAirinCaller", () => {
  test("refuses a member, so a delegated or unattended turn gets no admin tools", async () => {
    const tool = fakeTool();
    const guarded = requireSuperAirinCaller(tool);

    await expect(
      guarded.run({}, { ...BASE, orgRole: "member" })
    ).rejects.toThrow("org admin");
    await expect(guarded.run({}, BASE)).rejects.toThrow("org admin");
    expect(tool.calls).toBe(0);
  });

  test("runs for an org admin and a platform admin", async () => {
    const tool = fakeTool();
    const guarded = requireSuperAirinCaller(tool);

    expect(await guarded.run({}, { ...BASE, orgRole: "admin" })).toEqual({
      ok: true,
    });
    expect(
      await guarded.run(
        {},
        { ...BASE, isPlatformAdmin: true, orgRole: "member" }
      )
    ).toEqual({ ok: true });
    expect(tool.calls).toBe(2);
  });

  test("keeps the tool's name, schema and description", () => {
    const tool = fakeTool();
    const guarded = requireSuperAirinCaller(tool);

    expect(guarded.name).toBe(tool.name);
    expect(guarded.parameters).toBe(tool.parameters);
    expect(guarded.description).toBe(tool.description);
  });
});
