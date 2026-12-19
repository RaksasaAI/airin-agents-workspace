import type { SoulStackFiles } from "@airin/core/contract";
import { t } from "@/lib/i18n";

export const SOUL_FILES = [
  {
    get description() {
      return t("soul.soulFiles.soul");
    },
    key: "soul" as const,
    label: "SOUL.md",
    writable: true,
  },
  {
    get description() {
      return t("soul.soulFiles.style");
    },
    key: "style" as const,
    label: "STYLE.md",
    writable: true,
  },
  {
    get description() {
      return t("soul.soulFiles.instructions");
    },
    key: "instructions" as const,
    label: "INSTRUCTIONS.md",
    writable: true,
  },
  {
    get description() {
      return t("soul.soulFiles.memory");
    },
    key: "memory" as const,
    label: "MEMORY.md",
    writable: true,
  },
] satisfies Array<{
  key: keyof SoulStackFiles;
  label: string;
  description: string;
  writable: boolean;
}>;
