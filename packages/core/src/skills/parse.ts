import type { ParsedSkillFile, SkillFrontmatter } from "./types";

const FRONTMATTER_PATTERN = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;

export function parseSkillMarkdown(
  content: string,
  sourcePath: string
): ParsedSkillFile {
  const trimmed = content.trim();

  if (!trimmed) {
    throw new Error(`Skill file is empty: ${sourcePath}`);
  }

  const match = trimmed.match(FRONTMATTER_PATTERN);

  if (!match) {
    throw new Error(
      `Skill file must start with YAML frontmatter: ${sourcePath}`
    );
  }

  const frontmatter = parseFrontmatter(match[1]!, sourcePath);
  const body = match[2]!.trim();

  return {
    body,
    frontmatter,
    sourcePath,
  };
}

/** `>` folds lines into one paragraph, `|` keeps them; `-`/`+` chomping and an indent digit may follow. */
const BLOCK_SCALAR_PATTERN = /^([|>])(?:[1-9]?[+-]?|[+-][1-9])$/;

const INDENTED_LINE_PATTERN = /^[ \t]/;

/**
 * Flat `key: value` lines, plus the multi-line values SKILL.md authors write:
 * YAML block scalars (`description: >-` with indented lines below) and plain
 * values continued on indented lines. Nested mappings and lists are skipped.
 */
function readFrontmatterFields(raw: string): Map<string, string> {
  const fields = new Map<string, string>();
  const lines = raw.split(/\r?\n/);
  let index = 0;

  while (index < lines.length) {
    const line = lines[index]!;
    const trimmed = line.trim();
    index += 1;

    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }

    const separator = trimmed.indexOf(":");

    if (separator === -1) {
      continue;
    }

    const key = trimmed.slice(0, separator).trim();
    const value = trimmed.slice(separator + 1).trim();

    // Everything indented below a key belongs to that key.
    const continuation: string[] = [];

    while (
      index < lines.length &&
      (INDENTED_LINE_PATTERN.test(lines[index]!) || !lines[index]!.trim())
    ) {
      continuation.push(lines[index]!);
      index += 1;
    }

    const block = value.match(BLOCK_SCALAR_PATTERN);

    if (block) {
      fields.set(key, readBlockScalar(continuation, block[1] === ">"));
    } else if (value) {
      const extra = continuation.flatMap((entry) => entry.trim() || []);

      fields.set(key, stripQuotes([value, ...extra].join(" ")));
    }
  }

  return fields;
}

function readBlockScalar(lines: string[], folded: boolean): string {
  const indent = Math.min(
    ...lines.flatMap((line) =>
      line.trim() ? [line.length - line.trimStart().length] : []
    )
  );

  const content = lines.map((line) => line.slice(indent).trimEnd());

  if (!folded) {
    return content.join("\n").trim();
  }

  // Folding joins the lines of a paragraph; a blank line ends a paragraph.
  return content
    .join("\n")
    .split(/\n{2,}/)
    .flatMap((paragraph) => paragraph.split("\n").join(" ").trim() || [])
    .join("\n");
}

function parseFrontmatter(raw: string, sourcePath: string): SkillFrontmatter {
  const fields = readFrontmatterFields(raw);

  const rawName = fields.get("name")?.trim() ?? "";
  const description = fields.get("description")?.trim() ?? "";

  if (!rawName) {
    throw new Error(`Skill frontmatter requires name: ${sourcePath}`);
  }

  if (!description) {
    throw new Error(`Skill frontmatter requires description: ${sourcePath}`);
  }

  const name = validateSkillName(rawName, sourcePath);

  return {
    description,
    disableModelInvocation: parseBooleanField(
      fields.get("disable-model-invocation")
    ),
    name,
    scripts: parseListField(fields.get("scripts")),
  };
}

/** Comma separated, because the frontmatter reader is flat key and value. */
function parseListField(value: string | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((entry) => stripQuotes(entry.trim()))
    .filter((entry) => entry.length > 0);
}

function stripQuotes(value: string): string {
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1);
  }

  return value;
}

function parseBooleanField(value: string | undefined): boolean | undefined {
  if (value === undefined) {
    return;
  }

  const normalized = value.trim().toLowerCase();

  if (normalized === "true") {
    return true;
  }

  if (normalized === "false") {
    return false;
  }
}

function validateSkillName(name: string, sourcePath: string): string {
  const normalized = name.toLowerCase();

  if (!/^[a-z0-9-]{1,64}$/.test(normalized)) {
    throw new Error(
      `Skill name must be lowercase letters, numbers, or hyphens (max 64 chars): ${sourcePath}`
    );
  }

  return normalized;
}
