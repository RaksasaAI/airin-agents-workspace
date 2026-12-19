import type { SystemStatusResponse } from "@airin/core/contract";
import { Button } from "@airin/ui/button";
import { Card, CardContent } from "@airin/ui/card";
import { cn } from "@airin/ui/utils";
import type { Clock01Icon } from "hugeicons-react";
import { useMemo } from "react";
import { Link } from "react-router-dom";
import {
  WorkerActionBar,
  WorkerViewLogsButton,
} from "@/components/WorkerActionBar";
import { useAuth } from "@/context/use-auth";
import {
  useRefreshSystemStatus,
  useSystemStatusQuery,
} from "@/hooks/use-system-status";
import { usePluginWorkers } from "@/hooks/use-worker-actions";
import { formatError } from "@/lib/client";
import { t } from "@/lib/i18n";
import { PAGE_PATHS, pluginIcon } from "@/lib/navigation";
import { buildServiceColumns } from "@/pages/status-page.shared";

export { LlmUsageTab } from "@/pages/status/llm-usage-tab";

export function StatusPage() {
  const { data: status, error, isLoading } = useSystemStatusQuery();
  const { user } = useAuth();
  const refreshSystemStatus = useRefreshSystemStatus();
  const errorMessage = error ? formatError(error) : null;
  const canManageWorkers = user?.isPlatformAdmin === true;

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      {errorMessage ? (
        <div
          className="flex flex-wrap items-start justify-between gap-3 rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3"
          role="alert"
        >
          <p className="min-w-0 flex-1 text-destructive text-sm">
            {t("pages.status.loadStatusError", { error: errorMessage })}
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
        <StatusSkeleton />
      ) : status ? (
        <StatusDashboard canManageWorkers={canManageWorkers} status={status} />
      ) : null}
      <PluginWorkersSection />
    </div>
  );
}

function PluginWorkersSection() {
  const { data = [], error, refetch } = usePluginWorkers();
  const { user, activeOrg } = useAuth();
  const canManage = user?.isPlatformAdmin || activeOrg?.role === "admin";

  if (error) {
    return (
      <div
        className="flex flex-wrap items-start justify-between gap-3 rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3"
        role="alert"
      >
        <p className="min-w-0 flex-1 text-destructive text-sm">
          {t("pages.status.loadWorkersError", { error: formatError(error) })}
        </p>
        <Button
          className="shrink-0 border-destructive/30 bg-background text-destructive hover:bg-destructive/10"
          onClick={() => void refetch()}
          size="sm"
          type="button"
          variant="outline"
        >
          {t("pages.status.tryAgain")}
        </Button>
      </div>
    );
  }

  if (!data.length) {
    return null;
  }

  return (
    <section aria-label={t("pages.status.pluginWorkers")} className="space-y-3">
      <h2 className="type-section-title font-medium text-muted-foreground">
        {t("pages.status.pluginWorkers")}
      </h2>
      <Card className="w-full overflow-hidden shadow-none">
        <CardContent className="divide-y divide-border p-0">
          {data.map((worker) => {
            const running = worker.process.status === "online";

            const labels = {
              errored: t("pages.status.errored"),
              online: t("pages.status.online"),
              stopped: t("pages.status.offline"),
            };

            const status = worker.process.status;

            return (
              <WorkerServiceRow
                canManage={Boolean(canManage)}
                icon={pluginIcon(worker.pluginId)}
                key={worker.name}
                status={
                  status ? labels[status] : t("pages.status.pm2Unavailable")
                }
                title={worker.label}
                titleHref={`/plugins/${encodeURIComponent(worker.pluginId)}`}
                tone={running ? "ok" : status ? "bad" : "warn"}
                worker={{ process: worker.process, running }}
                workerName={worker.name}
              />
            );
          })}
        </CardContent>
      </Card>
    </section>
  );
}

function StatusDashboard({
  status,
  canManageWorkers,
}: {
  status: SystemStatusResponse;
  canManageWorkers: boolean;
}) {
  const services = useMemo(() => buildServiceColumns(status), [status]);

  const {
    automationWorker,
    telegramWorker,
    whatsappWorker,
    discordWorker,
    slackWorker,
    teamsWorker,
  } = status;

  const workerByTitle = new Map<
    string,
    {
      footerLink?: { label: string; to: string };
      worker: Pick<
        SystemStatusResponse["automationWorker"],
        "running" | "process"
      >;
      workerName: string;
    }
  >([
    ["Automation", { worker: automationWorker, workerName: "automation" }],
    ["Discord", { worker: discordWorker, workerName: "discord" }],
    ["Slack", { worker: slackWorker, workerName: "slack" }],
    ["Microsoft Teams", { worker: teamsWorker, workerName: "teams" }],
    ["Telegram", { worker: telegramWorker, workerName: "telegram" }],
    [
      "WhatsApp",
      {
        footerLink:
          whatsappWorker.configured &&
          whatsappWorker.running &&
          !whatsappWorker.paired
            ? { label: t("pages.status.scanQr"), to: PAGE_PATHS.settings }
            : undefined,
        worker: whatsappWorker,
        workerName: "whatsapp",
      },
    ],
  ]);

  const workerRows = services.flatMap((service) => {
    const worker = workerByTitle.get(service.title);

    return worker ? [{ ...service, ...worker }] : [];
  });

  return (
    <div className="space-y-8">
      <section
        aria-label={t("pages.status.automationActivity")}
        className="space-y-3"
      >
        <h2 className="type-section-title font-medium text-muted-foreground">
          {t("pages.status.automationActivity")}
        </h2>
        <Card className="w-full overflow-hidden shadow-none">
          <CardContent className="divide-y divide-border p-0">
            <QuickStat
              label={t("pages.status.scheduledJobs")}
              value={automationWorker.scheduledJobs}
            />
            <QuickStat
              active={automationWorker.activeRuns > 0}
              label={t("pages.status.runningNow")}
              value={automationWorker.activeRuns}
            />
          </CardContent>
        </Card>
      </section>
      <section aria-label={t("pages.status.services")} className="space-y-3">
        <h2 className="type-section-title font-medium text-muted-foreground">
          {t("pages.status.services")}
        </h2>
        <Card className="w-full overflow-hidden shadow-none">
          <CardContent className="divide-y divide-border p-0">
            {workerRows.map((row) => (
              <WorkerServiceRow
                canManage={canManageWorkers}
                footerLink={row.footerLink}
                icon={row.icon}
                key={row.title}
                status={row.status}
                title={
                  row.title === "Automation"
                    ? t("pages.status.automation")
                    : row.title
                }
                tone={row.tone}
                worker={row.worker}
                workerName={row.workerName}
              />
            ))}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}

function QuickStat({
  label,
  value,
  active = false,
}: {
  label: string;
  value: number;
  active?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex min-h-13 items-center justify-between gap-3 px-4 py-3",
        active && "bg-primary/5 dark:bg-primary/10"
      )}
    >
      <p className="text-foreground text-sm">{label}</p>
      <p
        className={cn(
          "font-medium text-foreground text-sm tabular-nums",
          active && "text-primary"
        )}
      >
        {value}
      </p>
    </div>
  );
}

type ServiceStatusTone = "ok" | "warn" | "bad" | "muted";

function ServiceStatusBadge({
  status,
  tone,
}: {
  status: string;
  tone: ServiceStatusTone;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 font-medium text-xs",
        tone === "ok" &&
          "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-200",
        tone === "warn" &&
          "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800/50 dark:bg-amber-950/30 dark:text-amber-100",
        tone === "bad" &&
          "border-destructive/30 bg-destructive/10 text-destructive",
        tone === "muted" && "border-border bg-muted text-muted-foreground"
      )}
    >
      {status}
    </span>
  );
}

function WorkerServiceRow({
  icon: Icon,
  title,
  titleHref,
  status,
  tone,
  worker,
  workerName,
  canManage,
  footerLink,
}: {
  icon: typeof Clock01Icon;
  title: string;
  titleHref?: string;
  status: string;
  tone: ServiceStatusTone;
  worker: Pick<SystemStatusResponse["automationWorker"], "running" | "process">;
  workerName: string;
  canManage: boolean;
  footerLink?: { label: string; to: string };
}) {
  const pm2Managed = worker.process?.managed ?? false;

  return (
    <div className="flex flex-col gap-2 px-4 py-3 sm:min-h-14 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
      <div className="flex min-w-0 flex-wrap items-center gap-3">
        <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        {titleHref ? (
          <Link
            className="font-medium text-foreground text-sm hover:underline"
            to={titleHref}
          >
            {title}
          </Link>
        ) : (
          <span className="font-medium text-foreground text-sm">{title}</span>
        )}
        <ServiceStatusBadge status={status} tone={tone} />
        {footerLink && (
          <Link
            className="text-primary text-xs underline underline-offset-4"
            to={footerLink.to}
          >
            {footerLink.label}
          </Link>
        )}
      </div>
      {canManage ? (
        <div className="flex flex-wrap items-center gap-2">
          <WorkerActionBar
            className="w-fit"
            pm2Managed={pm2Managed}
            running={worker.running}
            showLogs={false}
            workerName={workerName}
          />
          {pm2Managed && <WorkerViewLogsButton workerName={workerName} />}
        </div>
      ) : (
        <span className="text-muted-foreground text-xs">
          {t("pages.status.viewOnly")}
        </span>
      )}
    </div>
  );
}

function StatusSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label={t("pages.status.loadingStatus")}
      className="space-y-8"
    >
      <div className="h-24 animate-pulse rounded-md border border-border bg-muted/40" />
      <div className="h-72 animate-pulse rounded-md border border-border bg-muted/40" />
    </div>
  );
}
