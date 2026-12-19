import type {
  LlmUsageGroupStats,
  LlmUsageStats,
  LlmUsageStatus,
} from "@airin/core/contract";
import { Button } from "@airin/ui/button";
import { Card, CardContent } from "@airin/ui/card";
import { cn } from "@airin/ui/utils";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { OrgLlmQuotaCard } from "@/components/settings/OrgLlmQuotaCard";
import {
  useRefreshSystemStatus,
  useSystemStatusQuery,
} from "@/hooks/use-system-status";
import { formatUsd } from "@/lib/chat-usage";
import { formatError } from "@/lib/client";
import { intlLocale, t } from "@/lib/i18n";
import { PAGE_PATHS } from "@/lib/navigation";
import { UsageDashboard } from "@/pages/status/usage-dashboard";

export function LlmUsageTab() {
  const {
    data: status,
    dataUpdatedAt,
    error,
    isLoading,
  } = useSystemStatusQuery();

  const refreshSystemStatus = useRefreshSystemStatus();
  const errorMessage = error ? formatError(error) : null;
  const isStale = Boolean(errorMessage && status);

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <OrgLlmQuotaCard />
      {isStale ? (
        <div
          className="flex flex-wrap items-center gap-3 rounded-lg border border-primary/25 bg-primary/5 py-2.5 pr-2.5 pl-4"
          role="status"
        >
          <div className="min-w-0 flex-1 space-y-0.5">
            <p className="font-medium text-sm">
              {t("pages.status.showingDataFrom", {
                time: new Date(dataUpdatedAt).toLocaleTimeString(intlLocale(), {
                  hour: "numeric",
                  minute: "2-digit",
                }),
              })}
            </p>
            <p className="text-muted-foreground text-xs">{errorMessage}</p>
          </div>
          <Button
            className="shrink-0 bg-background"
            onClick={() => void refreshSystemStatus()}
            size="sm"
            type="button"
            variant="outline"
          >
            {t("pages.status.retry")}
          </Button>
        </div>
      ) : errorMessage ? (
        <div
          className="flex flex-wrap items-start justify-between gap-3 border-destructive/40 border-b bg-destructive/10 px-4 py-3"
          role="alert"
        >
          <p className="min-w-0 flex-1 text-destructive text-sm">
            {t("pages.status.loadUsageError", { error: errorMessage })}
          </p>
          <Button
            className="shrink-0 border-destructive/30 bg-background text-destructive hover:bg-destructive/10"
            onClick={() => void refreshSystemStatus()}
            size="sm"
            type="button"
            variant="outline"
          >
            {t("pages.status.tryAgain")}
          </Button>
        </div>
      ) : null}

      {isLoading && !status ? (
        <div
          aria-busy="true"
          aria-label={t("pages.status.loadingUsage")}
          className="h-80 animate-pulse bg-muted/40"
        />
      ) : status ? (
        <div className={cn(isStale && "opacity-60")}>
          <LlmUsageSection usage={status.llmUsage} />
        </div>
      ) : null}
    </div>
  );
}

function usesSavedModelPricing(provider: LlmUsageStatus["provider"]): boolean {
  return (
    provider === "openai_compatible" ||
    provider === "openrouter" ||
    provider === "cerebras" ||
    provider === "fireworks"
  );
}

function usesBrowsePricingHint(provider: LlmUsageStatus["provider"]): boolean {
  return (
    provider === "openrouter" ||
    provider === "cerebras" ||
    provider === "cloudflare" ||
    provider === "fireworks"
  );
}

function llmUsageCostNote(
  usage: LlmUsageStatus,
  modelLabel: string,
  trackedModelCount: number
): string {
  if (usage.costEstimated) {
    if (trackedModelCount > 1) {
      return t("pages.status.costNoteTracked", { count: trackedModelCount });
    }

    if (usesSavedModelPricing(usage.provider)) {
      return t("pages.status.costNoteSaved", { model: modelLabel });
    }

    return t("pages.status.costNoteBuiltIn");
  }

  if (usesBrowsePricingHint(usage.provider)) {
    return t("pages.status.costNoteBrowse");
  }

  return t("pages.status.costNoteAdd");
}

function LlmUsageTrackedBody({
  usage,
  modelLabel,
}: {
  usage: LlmUsageStatus;
  modelLabel: string;
}) {
  const trackedModelCount = usage.models.length;

  return (
    <div className="space-y-8">
      <UsageDashboard usage={usage} />

      {usage.agents?.length ? (
        <UsageGroupList
          costEstimated={usage.costEstimated}
          groups={usage.agents}
          title={t("pages.status.byAgent")}
        />
      ) : null}

      <p className="px-4 text-muted-foreground text-xs">
        {llmUsageCostNote(usage, modelLabel, trackedModelCount)}
      </p>
    </div>
  );
}

function UsageGroupList({
  title,
  groups,
  costEstimated,
}: {
  title: string;
  groups: LlmUsageGroupStats[];
  costEstimated: boolean;
}) {
  const maxTokens = Math.max(...groups.map((group) => group.totalTokens), 0);

  return (
    <div className="space-y-3">
      <h2 className="type-section-title font-medium text-muted-foreground">
        {title}
      </h2>
      <Card className="w-full overflow-hidden shadow-none">
        <CardContent className="p-0">
          {groups.map((group) => (
            <UsageRow
              costEstimated={costEstimated}
              key={group.id ?? ""}
              label={
                group.id
                  ? (group.name ?? group.id)
                  : t("pages.status.unattributed")
              }
              maxTokens={maxTokens}
              usage={group}
            />
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

function LlmUsageBody({ usage }: { usage: LlmUsageStatus }) {
  const modelLabel =
    usage.currentModel ??
    (usage.providerConfigured
      ? t("pages.status.defaultModel")
      : t("pages.status.notConfigured"));

  if (!usage.providerConfigured) {
    return (
      <LlmUsageEmptyState
        action={
          <Link
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 font-medium text-primary-foreground text-sm transition-colors hover:bg-primary/90"
            to={PAGE_PATHS.providers}
          >
            {t("pages.status.addProvider")}
          </Link>
        }
        description={t("pages.status.connectProviderBody")}
        title={t("pages.status.connectProviderTitle")}
      />
    );
  }

  if (usage.requestCount === 0) {
    return (
      <LlmUsageEmptyState
        description={t("pages.status.noCallsBody")}
        title={t("pages.status.noCallsTitle")}
      />
    );
  }

  return <LlmUsageTrackedBody modelLabel={modelLabel} usage={usage} />;
}

function LlmUsageSection({ usage }: { usage: LlmUsageStatus }) {
  return (
    <section className="min-w-0 space-y-8">
      <LlmUsageBody usage={usage} />

      <div className="px-4">
        <p className="text-muted-foreground text-xs">
          {t("pages.status.trackingSince", {
            date: formatDate(usage.trackedSince),
          })}
        </p>
      </div>
    </section>
  );
}

function LlmUsageEmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <Card className="w-full shadow-none">
      <CardContent className="flex flex-col items-center px-4 py-8 text-center">
        <p className="text-muted-foreground text-sm">{title}</p>
        <p className="mt-1 max-w-sm text-muted-foreground text-xs">
          {description}
        </p>
        {action ? <div className="mt-4">{action}</div> : null}
      </CardContent>
    </Card>
  );
}

function UsageRow({
  label,
  usage,
  costEstimated,
  maxTokens,
}: {
  label: string;
  usage: LlmUsageStats;
  costEstimated: boolean;
  maxTokens: number;
}) {
  return (
    <div className="border-border border-t px-4 py-3 first:border-t-0">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 space-y-2 lg:flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="truncate text-foreground text-sm">{label}</p>
            <p className="text-muted-foreground text-xs">
              {t("pages.status.tokens", {
                count: usage.totalTokens.toLocaleString(intlLocale()),
              })}
            </p>
          </div>
          <UsageShareBar max={maxTokens} value={usage.totalTokens} />
        </div>

        <div className="flex items-center justify-between gap-4 lg:min-w-[9rem] lg:justify-end">
          <UsageInlineMetric
            align="right"
            label={t("pages.status.req")}
            value={usage.requestCount.toLocaleString(intlLocale())}
          />
          <UsageInlineMetric
            align="right"
            label={t("pages.status.cost")}
            value={costEstimated ? formatUsd(usage.estimatedCostUsd) : "—"}
          />
        </div>
      </div>
    </div>
  );
}

function UsageShareBar({ value, max }: { value: number; max: number }) {
  const percent = max > 0 ? Math.max((value / max) * 100, 6) : 0;

  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-muted">
      <div
        className="h-full rounded-full bg-primary/80 transition-[width] duration-300 motion-reduce:transition-none"
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

function UsageInlineMetric({
  label,
  value,
  align = "left",
}: {
  label: string;
  value: string;
  align?: "left" | "right";
}) {
  return (
    <div
      className={cn("min-w-0", align === "right" ? "text-right" : undefined)}
    >
      <p className="text-2xs text-muted-foreground">{label}</p>
      <p className="truncate font-semibold text-foreground text-sm tabular-nums">
        {value}
      </p>
    </div>
  );
}

function formatDate(value: string): string {
  return new Date(value).toLocaleString(intlLocale());
}
