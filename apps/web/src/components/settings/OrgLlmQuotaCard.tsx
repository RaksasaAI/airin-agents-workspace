import type { OrgLlmQuotaStatusResponse } from "@airin/core/contract";
import { Card, CardContent } from "@airin/ui/card";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/use-auth";
import { client, formatError } from "@/lib/client";
import { intlLocale, t } from "@/lib/i18n";

/** One formatter per locale: the dashboard language can change at runtime. */
const compactNumberFormats = new Map<string, Intl.NumberFormat>();

function compactNumberFormat(locale: string): Intl.NumberFormat {
  const cached = compactNumberFormats.get(locale);

  if (cached) {
    return cached;
  }

  const format = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 1,
    notation: "compact",
  });

  compactNumberFormats.set(locale, format);

  return format;
}

export function OrgLlmQuotaCard() {
  const { activeOrg } = useAuth();

  const [quotaState, setQuotaState] = useState<{
    error: string | null;
    orgId: string;
    quota: OrgLlmQuotaStatusResponse | null;
  } | null>(null);

  const activeOrgId = activeOrg?.id;

  const quota =
    quotaState && quotaState.orgId === activeOrgId ? quotaState.quota : null;

  const error =
    quotaState && quotaState.orgId === activeOrgId ? quotaState.error : null;

  useEffect(() => {
    if (!activeOrg || activeOrg.role !== "admin") {
      return;
    }

    const orgId = activeOrg.id;
    let cancelled = false;
    void client
      .getOrganizationLlmQuotaStatus(orgId)
      .then((next) => {
        if (!cancelled) {
          setQuotaState({ error: null, orgId, quota: next });
        }
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setQuotaState({
            error: formatError(cause),
            orgId,
            quota: null,
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeOrg]);

  if (!activeOrg || activeOrg.role !== "admin") {
    return null;
  }

  if (quota && !quota.tokenLimit && !quota.turnLimit) {
    return (
      <p className="px-4 text-muted-foreground text-sm tabular-nums">
        {t("admin.llmQuota.noLimitSummary", {
          tokens: compactNumberFormat(intlLocale()).format(quota.tokens),
          turns: quota.turns.toLocaleString(intlLocale()),
        })}
      </p>
    );
  }

  return (
    <section className="space-y-3">
      <h2 className="font-medium text-muted-foreground text-sm">
        {t("admin.llmQuota.title")}
      </h2>
      <Card className="w-full overflow-hidden shadow-none">
        <CardContent className="divide-y divide-border p-0 text-sm">
          {error ? (
            <p className="px-4 py-3 text-destructive" role="alert">
              {error}
            </p>
          ) : null}
          {quota ? (
            <QuotaRows quota={quota} />
          ) : error ? null : (
            <p className="px-4 py-3 text-muted-foreground">
              {t("admin.llmQuota.loadingUsage")}
            </p>
          )}
        </CardContent>
      </Card>
    </section>
  );
}

function QuotaRows({ quota }: { quota: OrgLlmQuotaStatusResponse }) {
  return (
    <>
      {[
        { label: t("admin.llmQuota.month"), value: quota.month },
        { label: t("admin.llmQuota.status"), value: quota.status },
        {
          label: t("admin.llmQuota.turns"),
          value: `${quota.turns.toLocaleString(intlLocale())} / ${quota.turnLimit ? quota.turnLimit.toLocaleString(intlLocale()) : "∞"}`,
        },
        {
          label: t("admin.llmQuota.tokens"),
          value: `${quota.tokens.toLocaleString(intlLocale())} / ${quota.tokenLimit ? quota.tokenLimit.toLocaleString(intlLocale()) : "∞"}`,
        },
      ].map(({ label, value }) => (
        <div
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
          key={label}
        >
          <span>{label}</span>
          <span className="text-muted-foreground tabular-nums">{value}</span>
        </div>
      ))}
      <p className="px-4 py-3 text-muted-foreground text-xs">
        {t("admin.llmQuota.warningNote", { percent: quota.warningPercent })}
      </p>
    </>
  );
}
