import { describe, expect, test } from "bun:test";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import type { Catalog } from "./define";
import { catalog, translate } from "./index";

const messagesDir = join(import.meta.dir, "messages");

const areas = readdirSync(messagesDir);

const placeholders = (text: string) =>
  [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();

describe("i18n catalogs", () => {
  test("every area keeps its keys under its own prefix, with no key in two areas", async () => {
    const owner = new Map<string, string>();

    for (const area of areas) {
      // SAFETY: every messages/<area>/index.ts default-exports a Catalog
      // (defineMessages or mergeMessages).
      const { default: messages } = (await import(
        join(messagesDir, area, "index.ts")
      )) as { default: Catalog<string> };

      for (const key of Object.keys(messages.en)) {
        if (area !== "core") {
          expect(key.startsWith(`${area}.`)).toBe(true);
        }

        expect(owner.get(key)).toBeUndefined();
        owner.set(key, area);
      }
    }

    expect(owner.size).toBe(Object.keys(catalog.en).length);
  });

  test("Indonesian has every English key, with the same placeholders and no empty text", () => {
    // SAFETY: catalog values are strings; widening the key lets the test
    // index both languages by the same runtime key.
    const en = catalog.en as Record<string, string>;
    // SAFETY: as above, same keys and string values as `en`.
    const id = catalog.id as Record<string, string>;

    expect(Object.keys(id).sort()).toEqual(Object.keys(en).sort());

    for (const key of Object.keys(en)) {
      expect(en[key]?.trim()).not.toBe("");
      expect(id[key]?.trim()).not.toBe("");
      expect([key, placeholders(id[key] ?? "")]).toEqual([
        key,
        placeholders(en[key] ?? ""),
      ]);
    }
  });

  test("translate fills placeholders in the chosen language", () => {
    expect(translate("en", "owner.agentsCount", { count: 3 })).toBe("3 agents");
    expect(translate("id", "owner.agentsCount", { count: 3 })).not.toBe(
      "3 agents"
    );
  });
});
