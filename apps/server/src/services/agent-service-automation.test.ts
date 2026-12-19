import { describe, expect, test } from "bun:test";
import {
  ensureBundledSkillFiles,
  type GenerateChatInput,
  type ToolDefinition,
} from "@airin/core";
import { createInMemoryDatabaseAdapter } from "@airin/db";
import { setupTestConfigDir } from "../test-config-dir";
import { AgentService } from "./agent-service";
import { createDefaultProfile } from "./agent-service-test-fixtures";
import { OrgVaultService } from "./org-vault-service";
import { SkillsService } from "./skills-service";

const ORG_ID = "org_test";

describe("AgentService organization knowledge base", () => {
  setupTestConfigDir("airin-org-knowledge-base-");

  test("serves organization documents through the profile service", async () => {
    const db = createInMemoryDatabaseAdapter();
    const service = new AgentService(null, null, db);

    const uploaded = await service.uploadOrganizationKnowledgeBaseDocument(
      ORG_ID,
      {
        data: Buffer.from("shared organization fact", "utf8").toString(
          "base64"
        ),
        filename: "shared.txt",
        mediaType: "text/plain",
      }
    );

    expect(uploaded.outcome).toBe("created");
    expect(uploaded.document.scope).toBe("organization");

    const listed = await service.listOrganizationKnowledgeBase(ORG_ID);
    expect(listed.documents.map((document) => document.id)).toEqual([
      uploaded.document.id,
    ]);

    const read = await service.readOrganizationKnowledgeBaseDocument(
      ORG_ID,
      uploaded.document.id
    );

    expect(read.filename).toBe("shared.txt");

    const deleted = await service.deleteOrganizationKnowledgeBaseDocument(
      ORG_ID,
      uploaded.document.id
    );

    expect(deleted.deleted).toBe(true);
    expect(deleted.documentId).toBe(uploaded.document.id);
  });
});

async function captureError<T>(run: () => Promise<T>): Promise<Error | null> {
  try {
    await run();

    return null;
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error));
  }
}

describe("AgentService automation resume", () => {
  setupTestConfigDir("airin-automation-resume-");

  async function setup() {
    const db = createInMemoryDatabaseAdapter();
    const now = new Date().toISOString();
    await db.upsertProfile(createDefaultProfile());
    await db.upsertAutomation({
      createdAt: now,
      definition: { trigger: { type: "manual" } },
      enabled: true,
      id: "auto_resume",
      name: "Resume",
      profileId: "profile_default",
      updatedAt: now,
      version: 1,
    });
    await db.insertAutomationRun({
      automationId: "auto_resume",
      completedAt: null,
      error: null,
      id: "run_resume",
      output: null,
      startedAt: now,
      status: "running",
    });
    const calls: string[] = [];
    const received: GenerateChatInput["messages"][] = [];

    const tool = (name: string, parallelSafe: boolean): ToolDefinition => ({
      description: name,
      name,
      parallelSafe,
      parameters: { properties: {}, type: "object" },
      run() {
        calls.push(name);

        return Promise.resolve({ ran: name });
      },
    });

    const tools = [
      tool("read_file", true),
      tool("writes", false),
      tool("sub_agent", true),
      tool("custom_write", true),
    ];

    const service = new AgentService(null, null, db);
    Object.assign(service, {
      _providerConfigured: true,
      createHarnessForProfile: () => ({
        provider: {
          name: "openai",
          streamChat(input: GenerateChatInput) {
            received.push(input.messages);

            return Promise.resolve({
              assistantMessage: { content: "Finished", role: "assistant" },
              content: "Finished",
              toolCalls: [],
            });
          },
        },
      }),
      resolveProfileSystemPrompt: () =>
        Promise.resolve({ soulActive: false, systemPrompt: "Test" }),
      resolveProfileTools: () => Promise.resolve(tools),
    });

    const step = (
      position: number,
      toolCallId: string,
      toolName: string,
      done: boolean
    ) => ({
      args: "{}",
      completedAt: done ? now : null,
      position,
      result: done ? '{"ran":"earlier"}' : null,
      runId: "run_resume",
      startedAt: now,
      status: done ? ("completed" as const) : ("running" as const),
      toolCallId,
      toolGroupId: "group_1",
      toolName,
    });

    return { calls, db, received, service, step };
  }

  test("continues from saved steps and repeats only read-only tools", async () => {
    const { calls, db, received, service, step } = await setup();
    await db.insertAutomationRunStep(step(0, "call_done", "writes", true));
    await db.insertAutomationRunStep(step(1, "call_read", "read_file", false));
    await db.insertAutomationRunStep(step(2, "call_write", "writes", false));
    await db.insertAutomationRunStep(step(3, "call_sub", "sub_agent", false));
    await db.insertAutomationRunStep(
      step(4, "call_custom", "custom_write", false)
    );

    const output = await service.runAutomationPrompt(
      ORG_ID,
      "profile_default",
      "Do the job",
      "auto_resume",
      "run_resume",
      undefined,
      true
    );

    expect(output).toBe("Finished");
    // The cut read-only call runs again; neither write runs a second time.
    expect(calls).toEqual(["read_file"]);
    const toolMessages = received[0]?.filter((m) => m.role === "tool") ?? [];
    expect(toolMessages.map((m) => m.toolCallId)).toEqual([
      "call_done",
      "call_read",
      "call_write",
      "call_sub",
      "call_custom",
    ]);
    expect(toolMessages[1]?.content).toContain("read_file");
    expect(toolMessages[2]?.content).toContain("error");
    expect(toolMessages[3]?.content).toContain("error");
    expect(toolMessages[4]?.content).toContain("error");

    const steps = await db.listAutomationRunSteps("run_resume");
    expect(steps.every((item) => item.status === "completed")).toBe(true);
  });

  test("saves each tool call of a fresh run", async () => {
    const { db, service } = await setup();
    Object.assign(service, {
      createHarnessForProfile: () => ({
        provider: {
          name: "openai",
          streamChat(input: GenerateChatInput) {
            const done = input.messages.at(-1)?.role === "tool";

            const toolCalls = done
              ? []
              : [{ arguments: { q: 1 }, id: "call_new", name: "read_file" }];

            return Promise.resolve({
              assistantMessage: {
                content: done ? "Done" : "",
                role: "assistant",
                toolCalls,
              },
              content: done ? "Done" : "",
              toolCalls,
            });
          },
        },
      }),
    });

    await service.runAutomationPrompt(
      ORG_ID,
      "profile_default",
      "Do the job",
      "auto_resume",
      "run_resume",
      { onChunk() {} }
    );

    const steps = await db.listAutomationRunSteps("run_resume");
    expect(steps).toHaveLength(1);
    expect(steps[0]?.status).toBe("completed");
    expect(steps[0]?.args).toBe('{"q":1}');
  });
});

describe("AgentService automation tool limit", () => {
  setupTestConfigDir("airin-automation-tool-limit-");

  async function setup() {
    const db = createInMemoryDatabaseAdapter();
    const now = new Date().toISOString();
    await db.upsertProfile(createDefaultProfile());
    await db.upsertOrgMember({
      createdAt: now,
      orgId: ORG_ID,
      role: "member",
      userId: "user_saver",
    });
    // Org memory and vault tools wait for content; one vault note gives it.
    await new OrgVaultService().createNote(ORG_ID, {
      content: "Support answers within one day.",
      title: "Support hours",
    });

    for (const name of ["read_file", "search_files"]) {
      await db.upsertTool({
        createdAt: now,
        description: name,
        handlerConfig: {},
        handlerType: "builtin",
        id: `tool_${name}`,
        name,
        updatedAt: now,
      });
      await db.assignToolToProfile("profile_default", `tool_${name}`);
    }

    for (const name of ["calendar", "drive"]) {
      await db.upsertMcpServer({
        cachedTools: [{ description: name, inputSchema: {}, name: "list" }],
        config: { url: "https://example.com/mcp" },
        createdAt: now,
        enabled: true,
        id: `mcp_${name}`,
        lastError: null,
        name,
        orgId: ORG_ID,
        status: "connected",
        transport: "http",
        updatedAt: now,
      });
      await db.assignMcpServerToProfile("profile_default", `mcp_${name}`);
    }

    const composioUsers: string[] = [];

    const toolkit = (slug: string) => ({
      allowedActions: null,
      orgToolkit: {
        cachedTools: [
          { description: slug, name: slug, slug: `${slug.toUpperCase()}_GO` },
        ],
        status: "enabled",
        toolkitSlug: slug,
      },
      userConnection: { status: "connected" },
    });

    const offered: string[][] = [];
    const service = new AgentService(null, null, db);
    // SAFETY: MCP tool definitions only touch the service when they run.
    service.setMcpService({} as never);
    // SAFETY: Composio tools call only these three connection methods.
    service.setMcpClientManager({
      connectHttpEndpoint: async () => undefined,
      disconnectHttpEndpoint: async () => undefined,
      isHttpEndpointConnected: () => true,
    } as never);
    // SAFETY: the Composio builders call only these four methods.
    service.setComposioService({
      connectToolkit: async () => undefined,
      getAssignedToolkitRecords: (_orgId: string, userId: string) => {
        composioUsers.push(userId);

        return Promise.resolve([toolkit("gmail"), toolkit("slack")]);
      },
      getProfileSessionEndpoint: async () => ({ url: "https://c.test/mcp" }),
      isAvailable: async () => true,
    } as never);
    Object.assign(service, {
      _providerConfigured: true,
      createHarnessForProfile: () => ({
        provider: {
          name: "openai",
          streamChat(input: GenerateChatInput) {
            offered.push(
              (input.tools ?? []).map(
                (tool) => `${tool.name} ${tool.description}`
              )
            );

            return Promise.resolve({
              assistantMessage: { content: "Done", role: "assistant" },
              content: "Done",
              toolCalls: [],
            });
          },
        },
      }),
      resolveProfileSystemPrompt: () =>
        Promise.resolve({ soulActive: false, systemPrompt: "Test" }),
    });

    const run = async (
      options: Parameters<AgentService["runAutomationPrompt"]>[8]
    ) => {
      await service.runAutomationPrompt(
        ORG_ID,
        "profile_default",
        "Brief me",
        undefined,
        undefined,
        undefined,
        false,
        undefined,
        options
      );

      return offered.at(-1) ?? [];
    };

    return { composioUsers, run };
  }

  const names = (tools: string[]) => tools.map((tool) => tool.split(" ")[0]);

  test("offers only the listed tools, MCP servers, and connectors", async () => {
    const { composioUsers, run } = await setup();

    const tools = await run({
      runAsUserId: "user_saver",
      toolLimit: {
        composioToolkits: ["gmail"],
        mcpServerIds: ["mcp_calendar"],
        toolIds: ["tool_read_file"],
      },
    });

    expect(names(tools)).toContain("read_file");
    expect(names(tools)).not.toContain("search_files");
    expect(names(tools)).not.toContain("org_memory_search");
    expect(tools.some((tool) => tool.startsWith("calendar"))).toBe(true);
    expect(tools.some((tool) => tool.startsWith("drive"))).toBe(false);

    const search = tools.find((tool) =>
      tool.startsWith("composio__search_actions")
    );

    expect(search).toContain("gmail");
    expect(search).not.toContain("slack");
    expect(composioUsers).toContain("user_saver");
  });

  test("keeps the full set without a limit", async () => {
    const { run } = await setup();

    const tools = await run({ runAsUserId: "user_saver" });

    expect(names(tools)).toContain("search_files");
    expect(names(tools)).toContain("org_memory_search");
    expect(tools.some((tool) => tool.startsWith("drive"))).toBe(true);
    expect(
      tools.find((tool) => tool.startsWith("composio__search_actions"))
    ).toContain("slack");
  });

  test("uses no connectors when the saver left the org", async () => {
    const { composioUsers, run } = await setup();

    const tools = await run({ runAsUserId: "user_gone" });

    expect(names(tools)).not.toContain("composio__search_actions");
    expect(composioUsers).toEqual([]);
  });
});

describe("rare platform tools load through find_tools", () => {
  setupTestConfigDir("airin-deferred-platform-tools-");

  async function setup() {
    const db = createInMemoryDatabaseAdapter();
    const now = new Date().toISOString();
    await db.upsertProfile(createDefaultProfile());
    await db.upsertTool({
      createdAt: now,
      description: "read_file",
      handlerConfig: {},
      handlerType: "builtin",
      id: "tool_read_file",
      name: "read_file",
      updatedAt: now,
    });
    await db.assignToolToProfile("profile_default", "tool_read_file");

    const skills = new SkillsService(db);
    await ensureBundledSkillFiles();
    await skills.syncDiscoveredSkills();

    const manage = (await skills.listSkills()).skills.find(
      (skill) => skill.name === "manage-skills"
    );

    await db.assignSkillToProfile("profile_default", manage!.id);

    const created: Record<string, string>[] = [];
    const service = new AgentService(null, null, db);
    service.setSkillsService(skills);
    service.setAutomationTools(
      ["create_automation", "list_automations"].map((name) => ({
        description: name,
        name,
        parameters: { properties: {}, type: "object" },
        run(input: Record<string, string>) {
          created.push(input);

          return Promise.resolve({ saved: true });
        },
      }))
    );

    return { created, service };
  }

  test("are not listed, then load with find_tools and run", async () => {
    const { created, service } = await setup();
    const requests: GenerateChatInput[] = [];

    const reply = (input: GenerateChatInput) => {
      requests.push(input);
      const last = input.messages.at(-1);

      const toolCalls =
        last?.role === "user"
          ? [
              {
                arguments: { query: "automation" },
                id: "c1",
                name: "find_tools",
              },
            ]
          : last?.role === "tool" && last.name === "find_tools"
            ? [
                {
                  arguments: { name: "Daily" },
                  id: "c2",
                  name: "create_automation",
                },
              ]
            : [];

      const content = toolCalls.length ? "" : "Saved.";

      return Promise.resolve({
        assistantMessage: { content, role: "assistant", toolCalls },
        content,
        toolCalls,
      });
    };

    Object.assign(service, {
      _providerConfigured: true,
      createHarnessForProfile: () => ({
        provider: { generateChat: reply, name: "openai", streamChat: reply },
      }),
    });

    const sessionId = await service.createSession(
      ORG_ID,
      "web",
      "profile_default",
      null,
      { orgRole: "admin" }
    );

    const session = await service.sessions.get(sessionId, ORG_ID);
    await session?.send({ message: "Remind me daily" });

    const listed = (index: number) =>
      (requests[index]?.tools ?? []).map((tool) => tool.name);

    const finder = requests[0]?.tools?.find(
      (tool) => tool.name === "find_tools"
    );

    for (const name of [
      "create_automation",
      "list_automations",
      "skill_manage",
    ]) {
      expect(listed(0)).not.toContain(name);
      expect(finder?.description).toContain(name);
    }

    expect(listed(0)).toContain("load_skill");
    expect(listed(1)).toContain("create_automation");
    expect(created).toEqual([{ name: "Daily" }]);
    expect(requests.at(-1)?.messages.at(-1)?.content).toContain("saved");
  });
});
