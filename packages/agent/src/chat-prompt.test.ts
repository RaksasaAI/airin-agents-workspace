import { expect, test } from "bun:test";
import { AGENT_CHANNELS, type ToolDefinition } from "@airin/core";
import { buildChatSystemPrompt } from "./chat-prompt";

function tool(name: string): ToolDefinition {
  return {
    description: name,
    name,
    parameters: { properties: {}, type: "object" },
    run: async () => ({}),
  };
}

function prompt(
  tools: string[],
  options: Parameters<typeof buildChatSystemPrompt>[1] = {}
) {
  return buildChatSystemPrompt(tools.map(tool), {
    enableToolLoop: true,
    ...options,
  });
}

test.each([
  [["create_automation"], "create-automation skill"],
  [["skill_manage"], "[/learn]"],
  [["read_file", "edit_file"], "update-profile-memory skill"],
  [["write_file"], "load_skill with artifact-design"],
  [["save_artifact"], "load_skill with artifact-design"],
  [["browser_navigate"], "browser_read"],
  [["send_to_bot"], "send_to_bot (A2A)"],
] as const)("tool guidance follows available tools", (tools, marker) => {
  expect(prompt([...tools])).toContain(marker);
  expect(prompt([])).not.toContain(marker);
});

test("guidance for a tool behind find_tools says to load it first", () => {
  const deferred = prompt(["find_tools"], {
    discoverableToolNames: ["create_automation", "skill_manage"],
  });

  expect(deferred).toContain("create-automation skill");
  expect(deferred).toContain("[/learn]");
  expect(deferred).toContain('find_tools with query "automation"');
  expect(deferred).toContain('find_tools with query "skill_manage"');
  expect(prompt(["create_automation"])).not.toContain("find_tools");
});

// Every channel, so flipping one entry of MESSAGING_CHANNEL_PROMPT between a
// config and null fails here rather than silently changing the reply style.
test("buildChatSystemPrompt asks for interactive HTML widgets", () => {
  expect(prompt([])).toContain("Interactive HTML widgets");
  expect(prompt([])).toContain("```html");
});

test("buildChatSystemPrompt injects default reply language", () => {
  const indonesian = prompt([], { userLanguage: "id" });
  expect(indonesian).toContain("Bahasa Indonesia");
  expect(indonesian).toContain("unless the user clearly asks");

  const english = prompt([], { userLanguage: "en" });
  expect(english).toContain("Default reply language: English");
  expect(english).not.toContain("Bahasa Indonesia");

  // Missing preference still defaults to Indonesian for this product.
  expect(prompt([])).toContain("Bahasa Indonesia");
});

test("buildChatSystemPrompt gives messaging style to the chat channels only", () => {
  const styled = AGENT_CHANNELS.filter((channel) =>
    prompt([], { channel }).includes("Write like texting a friend")
  );

  expect(styled).toEqual(["telegram", "whatsapp", "discord", "slack", "teams"]);

  const telegram = prompt([], { channel: "telegram" });
  expect(telegram).not.toContain("Discord");
  expect(telegram).toContain("do not say you cannot attach");
  expect(telegram).toContain("Telegram document");

  const whatsapp = prompt([], { channel: "whatsapp", chatKind: "group" });
  expect(whatsapp).toContain("WhatsApp channel");
});
