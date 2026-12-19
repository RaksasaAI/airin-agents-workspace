import { describe, expect, test } from "bun:test";
import { parseSkillMarkdown } from "./parse";

describe("parseSkillMarkdown", () => {
  test("parses frontmatter and body", () => {
    const parsed = parseSkillMarkdown(
      `---
name: weather
description: Get weather forecasts. Use when the user asks about weather.
---

# Weather

Call the weather tool with a city name.
`,
      "/tmp/skills/weather/SKILL.md"
    );

    expect(parsed.frontmatter.name).toBe("weather");
    expect(parsed.frontmatter.description).toContain("weather forecasts");
    expect(parsed.body).toContain("# Weather");
  });

  test("rejects missing frontmatter", () => {
    expect(() =>
      parseSkillMarkdown("# No frontmatter", "/tmp/SKILL.md")
    ).toThrow("YAML frontmatter");
  });

  test.each([
    [">-", "Map of the app pages. Use for settings: providers and tools."],
    [">", "Map of the app pages. Use for settings: providers and tools."],
    ["|-", "Map of the app pages.\nUse for settings: providers and tools."],
    ["|", "Map of the app pages.\nUse for settings: providers and tools."],
  ])("reads a %s block scalar description", (indicator, expected) => {
    const parsed = parseSkillMarkdown(
      `---
name: guide
description: ${indicator}
  Map of the app pages.
  Use for settings: providers and tools.
disable-model-invocation: true
---

Body.
`,
      "/tmp/skills/guide/SKILL.md"
    );

    expect(parsed.frontmatter.description).toBe(expected);
    expect(parsed.frontmatter.disableModelInvocation).toBe(true);
  });

  test("folds paragraphs and plain continuation lines", () => {
    const parsed = parseSkillMarkdown(
      `---
name: notes
description: >-
  First paragraph
  continues here.

  Second paragraph.
scripts: a.py,
  b.py
metadata:
  name: nested-name
---
Body.
`,
      "/tmp/skills/notes/SKILL.md"
    );

    expect(parsed.frontmatter.name).toBe("notes");
    expect(parsed.frontmatter.description).toBe(
      "First paragraph continues here.\nSecond paragraph."
    );
    expect(parsed.frontmatter.scripts).toEqual(["a.py", "b.py"]);
  });
});
