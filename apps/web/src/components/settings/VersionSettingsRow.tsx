import type { AirinUpgradeResponse } from "@airin/core/contract";
import { Button } from "@airin/ui/button";
import { ConfirmDialog } from "@airin/ui/dialog";
import { Spinner } from "@airin/ui/spinner";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/use-auth";
import {
  useAirinUpgradeQuery,
  useAirinVersionQuery,
  useStartAirinUpgrade,
} from "@/hooks/use-app-queries";
import { formatError } from "@/lib/client";
import { intlLocale, t } from "@/lib/i18n";
import { queryKeys } from "@/lib/query-keys";

type UpgradeStatus = AirinUpgradeResponse["status"];

const UPGRADE_DOCS_URL = "/guide/13-admin-platform";

function VersionStatus({
  query,
}: {
  query: ReturnType<typeof useAirinVersionQuery>;
}) {
  if (query.error) {
    return (
      <p className="text-destructive text-xs" role="alert">
        {formatError(query.error)}
      </p>
    );
  }

  if (!query.data) {
    return null;
  }

  if (!query.data.updateAvailable) {
    return (
      <p className="text-muted-foreground text-xs">
        {t("admin.version.upToDate")}
      </p>
    );
  }

  return (
    <p className="text-xs" role="status">
      {t("admin.version.available", { version: query.data.latest })} ·{" "}
      <a
        className="underline underline-offset-2"
        href={query.data.releaseUrl}
        rel="noreferrer"
        target="_blank"
      >
        {t("admin.version.releaseNotes")}
      </a>
    </p>
  );
}

function UpgradeAction({
  available,
  latest,
  running,
}: {
  available: boolean;
  latest: string;
  running: boolean;
}) {
  const start = useStartAirinUpgrade();

  if (!available) {
    return (
      <div className="space-y-1">
        <pre className="overflow-x-auto rounded-md bg-muted px-3 py-2 font-mono text-xs">
          {`git fetch --tags && git checkout v${latest}\ndeployment/compose.sh server up -d --build`}
        </pre>
        <a
          className="text-xs underline underline-offset-2"
          href={UPGRADE_DOCS_URL}
          rel="noreferrer"
          target="_blank"
        >
          {t("admin.version.notOnCompose")}
        </a>
      </div>
    );
  }

  const busy = running || start.isPending;

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        disabled={busy}
        onClick={() => start.mutate({ version: latest })}
        size="sm"
        type="button"
      >
        {busy ? <Spinner className="mr-2" /> : null}
        {t("admin.version.updateTo", { version: latest })}
      </Button>
      {start.error ? (
        <p className="text-destructive text-xs" role="alert">
          {formatError(start.error)}
        </p>
      ) : null}
    </div>
  );
}

function RollbackAction({
  rollbacks,
}: {
  rollbacks: AirinUpgradeResponse["rollbacks"];
}) {
  const start = useStartAirinUpgrade();

  const [target, setTarget] = useState<(typeof rollbacks)[number] | null>(null);

  return (
    <div className="space-y-1">
      <p className="text-muted-foreground text-xs">
        {t("admin.version.previousVersions")}
      </p>
      {rollbacks.map((entry) => (
        <div className="flex items-center gap-3" key={entry.version}>
          <p className="font-mono text-sm tabular-nums">{entry.version}</p>
          <p className="text-muted-foreground text-xs">
            {new Date(entry.at).toLocaleString(intlLocale())}
          </p>
          <Button
            disabled={start.isPending}
            onClick={() => setTarget(entry)}
            size="sm"
            type="button"
            variant="ghost"
          >
            {t("admin.version.restore")}
          </Button>
        </div>
      ))}
      {target ? (
        <ConfirmDialog
          confirmLabel={t("admin.version.restore")}
          description={t("admin.version.restoreBody", {
            date: new Date(target.at).toLocaleString(intlLocale()),
            version: target.version,
          })}
          onClose={() => setTarget(null)}
          onConfirm={() =>
            start.mutateAsync({ rollback: true, version: target.version })
          }
          title={t("admin.version.restoreTitle", { version: target.version })}
        />
      ) : null}
    </div>
  );
}

function UpgradeMessage({ status }: { status: UpgradeStatus }) {
  if (!status) {
    return null;
  }

  const failed = status.state === "failed" || status.state === "rolled_back";

  return (
    <div className="space-y-1">
      <p
        className={failed ? "text-destructive text-xs" : "text-xs"}
        role="status"
      >
        {status.message}
      </p>
      {status.state === "running" && status.progress ? (
        <progress
          aria-label={t("admin.version.download")}
          className="h-1 w-40 appearance-none overflow-hidden rounded-full [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-primary"
          max={status.progress.total}
          value={status.progress.done}
        />
      ) : null}
    </div>
  );
}

/** A finished upgrade restarted the server, so its version and badge are stale. */
function useRefreshAfterUpgrade(status: UpgradeStatus) {
  const queryClient = useQueryClient();
  const doneAt = status?.state === "done" ? status.at : null;

  useEffect(() => {
    if (doneAt) {
      void queryClient.invalidateQueries({ queryKey: queryKeys.health });
      void queryClient.invalidateQueries({ queryKey: queryKeys.airinVersion });
    }
  }, [doneAt, queryClient]);
}

export function VersionSettingsRow({
  updateCheckEnabled,
  version,
}: {
  updateCheckEnabled: boolean;
  version: string;
}) {
  const isPlatformAdmin = useAuth().user?.isPlatformAdmin === true;
  const canCheck = updateCheckEnabled && isPlatformAdmin;
  const query = useAirinVersionQuery(canCheck);
  const upgrade = useAirinUpgradeQuery(canCheck);
  const status = upgrade.data?.status ?? null;
  const latest = query.data?.updateAvailable ? query.data.latest : null;

  useRefreshAfterUpgrade(status);

  return (
    <div className="space-y-3 px-4 py-3" id="version">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <p className="text-foreground text-sm">{t("admin.version.title")}</p>
          <VersionStatus query={query} />
          <UpgradeMessage status={status} />
        </div>
        <div className="flex items-center gap-2">
          <p className="font-mono text-foreground/70 text-sm tabular-nums">
            {version}
          </p>
          {canCheck ? (
            <Button
              disabled={query.isFetching}
              onClick={() => {
                void query.refetch();
              }}
              type="button"
              variant="outline"
            >
              {query.isFetching ? <Spinner className="mr-2" /> : null}
              {t("admin.version.checkUpdates")}
            </Button>
          ) : null}
        </div>
      </div>
      {upgrade.data?.available &&
      upgrade.data.rollbacks.length > 0 &&
      status?.state !== "running" ? (
        <RollbackAction rollbacks={upgrade.data.rollbacks} />
      ) : null}
      {latest ? (
        <UpgradeAction
          available={upgrade.data?.available === true}
          latest={latest}
          running={status?.state === "running"}
        />
      ) : null}
    </div>
  );
}
