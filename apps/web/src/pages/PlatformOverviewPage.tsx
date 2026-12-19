import { Button } from "@airin/ui/button";
import { buttonVariants } from "@airin/ui/button-variants";
import { Card, CardContent } from "@airin/ui/card";
import { Input } from "@airin/ui/input";
import { Spinner } from "@airin/ui/spinner";
import { cn } from "@airin/ui/utils";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { formatUsd } from "@/lib/chat-usage";
import { client, formatError } from "@/lib/client";
import { intlLocale, t } from "@/lib/i18n";
import { PAGE_PATHS } from "@/lib/navigation";

/** Platform-admin install overview: orgs, users, LLM rollup. */
export function PlatformOverviewPage() {
  const { data, error, isLoading, refetch } = useQuery({
    queryFn: () => client.getPlatformOverview(),
    queryKey: ["platform", "overview"],
    staleTime: 30_000,
  });

  if (isLoading && !data) {
    return (
      <div className="flex justify-center py-16">
        <Spinner className="size-6 text-muted-foreground" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-8">
        <p className="text-destructive text-sm" role="alert">
          {formatError(error)}
        </p>
        <Button onClick={() => void refetch()} type="button" variant="outline">
          {t("pages.platformOverview.tryAgain")}
        </Button>
      </div>
    );
  }

  if (!data) {
    return null;
  }

  const { totals, organizations } = data;

  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-semibold text-foreground text-xl">
          {t("pages.platformOverview.title")}
        </h1>
        <Link
          className={cn(buttonVariants({ size: "sm", variant: "outline" }))}
          to={PAGE_PATHS.workers}
        >
          {t("pages.platformOverview.workersLink")}
        </Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label={t("pages.platformOverview.organizations")}
          value={String(totals.organizationCount)}
        />
        <StatCard
          label={t("pages.platformOverview.users")}
          value={String(totals.userCount)}
        />
        <StatCard
          label={t("pages.platformOverview.tokens")}
          value={totals.totalTokens.toLocaleString(intlLocale())}
        />
        <StatCard
          label={t("pages.platformOverview.estCost")}
          value={formatUsd(totals.estimatedCostUsd)}
        />
      </div>

      <Card className="shadow-none">
        <CardContent className="divide-y divide-border p-0">
          {organizations.length === 0 ? (
            <p className="px-4 py-6 text-muted-foreground text-sm">
              {t("pages.platformOverview.noOrgs")}
            </p>
          ) : (
            organizations.map((org) => (
              <div
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                key={org.id}
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-foreground text-sm">
                    {org.name}
                  </p>
                  <p className="truncate text-muted-foreground text-xs">
                    {org.slug}
                  </p>
                </div>
                <div className="text-right text-muted-foreground text-xs">
                  <p>
                    {t("pages.platformOverview.orgTokens", {
                      count: org.totalTokens.toLocaleString(intlLocale()),
                    })}
                  </p>
                  <p>{formatUsd(org.estimatedCostUsd)}</p>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
      <PlatformBillingSettings />
      <PlatformWaitlist />
    </div>
  );
}

function PlatformBillingSettings() {
  const queryClient = useQueryClient();

  const { data, error, isLoading } = useQuery({
    queryFn: () => client.getPlatformBillingSettings(),
    queryKey: ["platform", "billing", "settings"],
    staleTime: 30_000,
  });

  const [trialDays, setTrialDays] = useState("");

  useEffect(() => {
    if (data) {
      setTrialDays(String(data.trialDays));
    }
  }, [data]);

  const save = useMutation({
    mutationFn: () =>
      client.updatePlatformBillingSettings({
        trialDays: Number(trialDays),
      }),
    onSuccess: (next) => {
      queryClient.setQueryData(["platform", "billing", "settings"], next);
    },
  });

  return (
    <section aria-labelledby="platform-billing-heading" className="space-y-3">
      <h2 className="font-semibold text-lg" id="platform-billing-heading">
        {t("pages.platformOverview.trialDays")}
      </h2>
      {isLoading && !data ? (
        <Spinner
          aria-label={t("pages.platformOverview.loadingBilling")}
          className="size-5"
        />
      ) : null}
      {error ? (
        <p className="text-destructive text-sm" role="alert">
          {formatError(error)}
        </p>
      ) : null}
      {data ? (
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate();
          }}
        >
          <label className="space-y-1 text-sm">
            <span className="text-muted-foreground text-xs">
              {t("pages.platformOverview.days")}
            </span>
            <Input
              className="w-28"
              inputMode="numeric"
              max={365}
              min={0}
              name="trialDays"
              onChange={(event) => setTrialDays(event.target.value)}
              required
              type="number"
              value={trialDays}
            />
          </label>
          <Button disabled={save.isPending} size="sm" type="submit">
            {t("pages.platformOverview.save")}
          </Button>
          {save.error ? (
            <p className="text-destructive text-sm" role="alert">
              {formatError(save.error)}
            </p>
          ) : null}
        </form>
      ) : null}
    </section>
  );
}

function PlatformWaitlist() {
  const [pages, setPages] = useState<number[]>([]);
  const before = pages.at(-1) ?? null;

  const { data, error, isFetching, isLoading, refetch } = useQuery({
    placeholderData: keepPreviousData,
    queryFn: () => client.listPlatformWaitlist(before),
    queryKey: ["platform", "waitlist", before],
  });

  const nextCursor = data?.nextCursor;

  return (
    <section aria-labelledby="platform-waitlist-heading" className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold text-lg" id="platform-waitlist-heading">
          {t("pages.platformOverview.waitlist")}
        </h2>
        <Button
          disabled={isFetching}
          onClick={() => void refetch()}
          size="sm"
          type="button"
          variant="outline"
        >
          {t("pages.platformOverview.refresh")}
        </Button>
      </div>
      {isLoading && (
        <Spinner
          aria-label={t("pages.platformOverview.loadingWaitlist")}
          className="size-5"
        />
      )}
      {error && (
        <p className="text-destructive text-sm" role="alert">
          {formatError(error)}
        </p>
      )}
      {data && (
        <>
          <Card className="shadow-none">
            <CardContent className="divide-y divide-border p-0">
              {data.entries.length === 0 ? (
                <p className="px-4 py-6 text-muted-foreground text-sm">
                  {t("pages.platformOverview.noWaitlist")}
                </p>
              ) : (
                <ul className="divide-y divide-border">
                  {data.entries.map((entry) => (
                    <li
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
                      key={entry.id}
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="break-words font-semibold">
                          {entry.contactName ?? "—"}
                        </p>
                        <p className="break-words text-muted-foreground">
                          {[entry.businessName, entry.businessType]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                        <p className="break-all">{entry.email}</p>
                        {entry.whatsapp && <p>{entry.whatsapp}</p>}
                      </div>
                      <time
                        className="text-muted-foreground"
                        dateTime={entry.createdAt}
                      >
                        {new Date(entry.createdAt).toLocaleString(intlLocale())}
                      </time>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
          {(before !== null || nextCursor != null) && (
            <div className="flex justify-end gap-2">
              <Button
                disabled={before === null || isFetching}
                onClick={() => setPages((current) => current.slice(0, -1))}
                size="sm"
                type="button"
                variant="outline"
              >
                {t("pages.platformOverview.previous")}
              </Button>
              <Button
                disabled={nextCursor == null || isFetching}
                onClick={() => {
                  if (nextCursor != null) {
                    setPages((current) => [...current, nextCursor]);
                  }
                }}
                size="sm"
                type="button"
                variant="outline"
              >
                {t("pages.platformOverview.next")}
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <Card className="shadow-none">
      <CardContent className="space-y-1 p-4">
        <p className="text-muted-foreground text-xs">{label}</p>
        <p className="font-semibold text-foreground text-lg tabular-nums">
          {value}
        </p>
      </CardContent>
    </Card>
  );
}
