import type { ChatContextUsage } from "@airin/core/contract";
import { t } from "@/lib/i18n";

export type { ChatContextUsage };

export function contextUsageRatio(usage: ChatContextUsage): number {
  if (usage.usableContextTokens <= 0) {
    return 0;
  }

  return Math.min(1, Math.max(0, usage.usedTokens / usage.usableContextTokens));
}

function formatTokenCount(tokens: number): string {
  if (tokens < 1000) {
    return String(Math.max(0, Math.round(tokens)));
  }

  if (tokens < 10_000) {
    return `${(tokens / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  }

  if (tokens < 1_000_000) {
    return `${Math.round(tokens / 1000)}k`;
  }

  return `${(tokens / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
}

/** One decimal for thousands so the popover header can show ~60.5k, not 61k. */
export function formatTokenCountDetailed(tokens: number): string {
  const value = Math.max(0, tokens);

  if (value < 1000) {
    return String(Math.round(value));
  }

  if (value < 1_000_000) {
    return `${(value / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  }

  return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
}

export type ContextUsageSegment = {
  colorClass: string;
  id: string;
  label: string;
  tokens: number;
};

const SEGMENT_META = [
  {
    colorClass: "bg-zinc-400 dark:bg-zinc-500",
    id: "systemPrompt",
    get label() {
      return t("data.context.systemPrompt");
    },
  },
  {
    colorClass: "bg-violet-500",
    id: "toolDefinitions",
    get label() {
      return t("data.context.toolDefinitions");
    },
  },
  {
    colorClass: "bg-rose-900",
    id: "conversation",
    get label() {
      return t("data.context.conversation");
    },
  },
] as const;

export function contextUsageSegments(
  usage: ChatContextUsage
): ContextUsageSegment[] {
  const used = Math.max(0, usage.usedTokens);
  const breakdown = usage.breakdown;

  if (!breakdown) {
    return used > 0
      ? [
          {
            colorClass: "bg-rose-900",
            id: "used",
            label: t("data.context.used"),
            tokens: used,
          },
        ]
      : [];
  }

  const parts: ContextUsageSegment[] = SEGMENT_META.flatMap((meta) => {
    const tokens = breakdown[meta.id];

    return tokens > 0 ? [{ ...meta, tokens }] : [];
  });

  const estimated = parts.reduce((sum, part) => sum + part.tokens, 0);

  if (used > estimated && used - estimated >= 1) {
    parts.push({
      colorClass: "bg-sky-600",
      id: "other",
      label: t("data.context.other"),
      tokens: used - estimated,
    });
  }

  return parts;
}

export function formatContextUsageLabel(usage: ChatContextUsage): string {
  const percent = Math.round(contextUsageRatio(usage) * 100);

  const sourceNote =
    usage.source === "estimate" ? ` · ${t("data.context.estimated")}` : "";

  return t("data.context.label", {
    note: sourceNote,
    percent,
    total: formatTokenCount(usage.usableContextTokens),
    used: formatTokenCount(usage.usedTokens),
  });
}
