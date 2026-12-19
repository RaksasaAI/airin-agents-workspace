import type { DiscoveredSkill } from "./types";

export const AGENT_BROWSER_SKILL_NAME = "agent-browser";

export function composeAgentBrowserCapabilityPrompt(
  skills: Pick<DiscoveredSkill, "name">[],
  options: { cloudBrowser?: boolean } = {}
): string {
  const skill = skills.find((entry) => entry.name === AGENT_BROWSER_SKILL_NAME);

  if (!skill) {
    return "";
  }

  return `# Browser automation (agent-browser skill)

The **agent-browser** skill is assigned (see Available Agent Skills). Skills are workflow instructions, not callable tools — run this one with \`bash\` + the agent-browser CLI. For login walls, forms, clicks, screenshots, and dynamic pages; prefer \`web_fetch\` for plain public text.

\`agent-browser open <url>\` → act or \`screenshot artifacts/<file>.png\` → \`close\`. Full workflow: \`load_skill\` with \`agent-browser\`. Missing CLI → tell the operator to install it. Host \`AGENT_BROWSER_EXECUTABLE_PATH\` / \`AGENT_BROWSER_ARGS\` (optional Cloak stealth Chromium) are inherited by bash; if unset, stock Chrome from \`agent-browser install\` is correct.${
    options.cloudBrowser
      ? `

Cloud browser is on. For websites, use the browser_* tools when they are available; they drive the user's own cloud browser.`
      : ""
  }`;
}

/**
 * A skill that ships code nothing here can run used to read exactly like a
 * prose-only skill. Its SKILL.md still says to run the script, so the model
 * followed the instructions, found no tool, and answered from the source it
 * had just read. Saying it out loud is what stops that.
 */
function describeSkillTooling(skill: DiscoveredSkill): string {
  if (skill.hasTool) {
    return " (includes tool)";
  }

  const count = skill.scriptIssues.length;

  if (count === 0) {
    return "";
  }

  return ` (ships ${count} script${count === 1 ? "" : "s"} that cannot run here; do not answer from their source, say they are unavailable)`;
}

export const LOAD_SKILL_TOOL_NAME = "load_skill";

/** Longest description the catalog shows; `load_skill` returns the rest. */
const SKILL_CATALOG_DESCRIPTION_CHARS = 100;

/** One line cut at a word, so each listed skill costs one short line. */
function summarizeSkillDescription(description: string): string {
  const line = description.replace(/\s+/g, " ").trim();

  if (line.length <= SKILL_CATALOG_DESCRIPTION_CHARS) {
    return line;
  }

  const cut = line.slice(0, SKILL_CATALOG_DESCRIPTION_CHARS);
  const boundary = cut.lastIndexOf(" ");

  return `${(boundary > 0 ? cut.slice(0, boundary) : cut).replace(/[\s,;:.—-]+$/, "")}…`;
}

/**
 * The model picks skills from this list and loads one with `load_skill`.
 * Skills that only run on `/skill <name>` stay out of it.
 */
export function composeSkillsCatalog(skills: DiscoveredSkill[]): string {
  const listed = skills.filter((skill) => !skill.disableModelInvocation);

  if (listed.length === 0) {
    return "";
  }

  const lines = [
    "# Available Agent Skills",
    `Before a task that matches a skill below, call \`${LOAD_SKILL_TOOL_NAME}\` with its name and follow it. Do not claim to have used a skill from its description alone.`,
    ...listed.map(
      (skill) =>
        `- **${skill.name}**: ${summarizeSkillDescription(skill.description)}${describeSkillTooling(skill)}${skill.sourceOrganization ? ` (shared from ${JSON.stringify(skill.sourceOrganization.name)}; source is read-only)` : ""}`
    ),
  ];

  return lines.join("\n");
}

/** A skill's full instructions, from `load_skill` or a `/skill <name>` message. */
export function composeLoadedSkillPrompt(skill: DiscoveredSkill): string {
  // The body below is the whole instruction file. Saying so stops agents from
  // reading it again, which costs its size on every later call of the turn.
  const location = `Instruction file: ${JSON.stringify(skill.skillFilePath)}. Its full text is below; do not read it again. Skill directory: ${JSON.stringify(skill.directory)}. Resolve relative references and assets to full paths from there and read them with read_file.`;

  const source = skill.sourceOrganization
    ? `Shared from ${JSON.stringify(skill.sourceOrganization.name)}. The source is read-only. Use the published-skill paths only with read_file.`
    : "";

  return [
    `# Active Skill: ${skill.name}`,
    skill.description.trim(),
    source,
    location,
    "Follow the instructions below and read any references they require before starting the task.",
    skill.body.trim().replaceAll("<skill directory>", skill.directory),
  ]
    .filter(Boolean)
    .join("\n");
}
