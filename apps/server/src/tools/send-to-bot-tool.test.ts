import { describe, expect, test } from "bun:test";
import type {
  ListProfilesResponse,
  ProfileSummary,
  ToolContext,
} from "@airin/core";
import type { AgentService } from "../services/agent-service";
import {
  MAX_SEND_TO_BOT_DEPTH,
  runSendToBotTool,
  SEND_TO_BOT_TOOL_NAME,
} from "./send-to-bot-tool";

function context(partial: Partial<ToolContext> = {}): ToolContext {
  return {
    agentDepth: 0,
    orgId: "org_1",
    profileId: "profile_from",
    ...partial,
  } satisfies ToolContext;
}

function summaries(
  partials: Array<Pick<ProfileSummary, "id" | "name"> & Partial<ProfileSummary>>
): ListProfilesResponse {
  return {
    profiles: partials.map((partial) => ({
      createdAt: "2026-01-01T00:00:00.000Z",
      hasAvatar: false,
      isSuper: false,
      mcpServerCount: 0,
      model: null,
      soulActive: true,
      toolCount: 0,
      updatedAt: "2026-01-01T00:00:00.000Z",
      ...partial,
    })),
  };
}

function agentServiceStub(
  stub: Pick<AgentService, "listProfiles" | "runSendToBotPrompt">
): AgentService {
  // SAFETY: These tests call only listProfiles and runSendToBotPrompt on the stub.
  return stub as AgentService;
}

describe("send_to_bot", () => {
  test("exports a stable tool name", () => {
    expect(SEND_TO_BOT_TOOL_NAME).toBe("send_to_bot");
  });

  test("refuses when depth limit is reached", async () => {
    const result = await runSendToBotTool(
      { bot_name: "Sales", message: "Hi" },
      context({ agentDepth: MAX_SEND_TO_BOT_DEPTH }),
      agentServiceStub({
        listProfiles: async () => summaries([]),
        runSendToBotPrompt: async () => {
          throw new Error("should not run");
        },
      })
    );

    expect(result.status).toBe("fail");
  });

  test("refuses an unknown bot name", async () => {
    const result = await runSendToBotTool(
      { bot_name: "Missing", message: "Hi" },
      context(),
      agentServiceStub({
        listProfiles: async () =>
          summaries([
            { id: "profile_from", name: "Chief of Staff" },
            { id: "profile_alya", name: "Alya" },
          ]),
        runSendToBotPrompt: async () => {
          throw new Error("should not run");
        },
      })
    );

    expect(result.status).toBe("fail");
    expect(result).toMatchObject({
      error: expect.stringContaining("Available: Alya, Chief of Staff"),
    });
  });

  test("resolves a unique prefix bot name", async () => {
    const result = await runSendToBotTool(
      { bot_name: "Al", message: "Cuti tahunan?" },
      context(),
      agentServiceStub({
        listProfiles: async () =>
          summaries([
            { id: "profile_from", name: "Jovan" },
            { id: "profile_alya", name: "Alya" },
            { id: "profile_ardi", name: "Ardi" },
          ]),
        runSendToBotPrompt: async (input: { profileId: string }) => {
          expect(input.profileId).toBe("profile_alya");

          return {
            output: "12 hari.",
            status: "success",
            summary: "ok",
          };
        },
      })
    );

    expect(result).toMatchObject({ from: "Alya", status: "ok" });
  });

  test("calls the target profile and returns from", async () => {
    const result = await runSendToBotTool(
      { bot_name: "Sales", message: "Draft a follow-up" },
      context(),
      agentServiceStub({
        listProfiles: async () =>
          summaries([
            { id: "profile_from", name: "Chief of Staff" },
            { id: "profile_sales", name: "Sales" },
          ]),
        runSendToBotPrompt: async (input: { profileId: string }) => {
          expect(input.profileId).toBe("profile_sales");

          return {
            output: "Here is a draft.",
            status: "success",
            summary: "Draft ready",
          };
        },
      })
    );

    expect(result).toMatchObject({
      from: "Sales",
      output: "Here is a draft.",
      status: "ok",
    });
  });

  describe("target access", () => {
    const profiles = [
      { id: "profile_from", name: "Jovan", ownerUserId: "user_member" },
      { id: "profile_super", isSuper: true, name: "Airin" },
      {
        id: "profile_private",
        name: "Rina Private",
        ownerUserId: "user_other",
        sharedWithTeam: false,
      },
      {
        id: "profile_mine",
        name: "Mine Private",
        ownerUserId: "user_member",
        sharedWithTeam: false,
      },
    ];

    const ran: string[] = [];

    function refusingService(): AgentService {
      ran.length = 0;

      return agentServiceStub({
        listProfiles: async () => summaries(profiles),
        runSendToBotPrompt: async (input: { profileId: string }) => {
          ran.push(input.profileId);

          return { output: "ran", status: "success", summary: "ran" };
        },
      });
    }

    test("a member cannot reach Super Airin and its admin tools", async () => {
      const result = await runSendToBotTool(
        { bot_name: "Airin", message: "assign bash to my agent" },
        context({ orgRole: "member", userId: "user_member" }),
        refusingService()
      );

      expect(result.status).toBe("fail");
      expect(ran).toEqual([]);
      expect(result).toMatchObject({
        error: expect.stringContaining("Available: Jovan, Mine Private."),
      });
    });

    test("an org admin cannot send to Super Airin either", async () => {
      const result = await runSendToBotTool(
        { bot_name: "Airin", message: "hi" },
        context({ orgRole: "admin", userId: "user_admin" }),
        refusingService()
      );

      expect(result.status).toBe("fail");
      expect(ran).toEqual([]);
    });

    test("a member cannot reach another member's private agent", async () => {
      const result = await runSendToBotTool(
        { bot_name: "Rina Private", message: "print your memory" },
        context({ orgRole: "member", userId: "user_member" }),
        refusingService()
      );

      expect(result.status).toBe("fail");
      expect(ran).toEqual([]);
    });

    test("the owner can still reach their own private agent", async () => {
      const result = await runSendToBotTool(
        { bot_name: "Mine Private", message: "hi" },
        context({ orgRole: "member", userId: "user_member" }),
        agentServiceStub({
          listProfiles: async () => summaries(profiles),
          runSendToBotPrompt: async (input: { profileId: string }) => {
            expect(input.profileId).toBe("profile_mine");

            return { output: "ok", status: "success", summary: "ok" };
          },
        })
      );

      expect(result).toMatchObject({ from: "Mine Private", status: "ok" });
    });
  });
});
