import type {
  PluginPackageRequest,
  PluginUsageOrg,
} from "@airin/core/contract";
import { Button } from "@airin/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@airin/ui/dialog";
import { Spinner } from "@airin/ui/spinner";
import { formatPluginTrustLines, useUnplugPlugin } from "@/hooks/use-plugins";
import { formatError } from "@/lib/client";
import { t } from "@/lib/i18n";
import { PluginPackageForm } from "@/pages/plugins/local-plugin-installer";
import {
  confirmLabel,
  dialogTitle,
  type PluginDialog,
  useRemovalBlockers,
} from "@/pages/plugins/use-plugin-management";

export function PluginConfirmDialog({
  dialog,
  busy,
  error,
  onClose,
  onConfirm,
  onPreview,
}: {
  dialog: PluginDialog | null;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: () => void;
  onPreview(source: PluginPackageRequest): void;
}) {
  const title = dialogTitle(dialog);
  const { blocked, inUse } = useRemovalBlockers(dialog);

  return (
    <Dialog
      onOpenChange={(open) => {
        if (!(open || busy)) {
          onClose();
        }
      }}
      open={dialog !== null}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {dialog?.type === "package" ? (
            <DialogDescription>
              {t("studio.plugins.packageTrustWarning")}
            </DialogDescription>
          ) : (
            <DialogDescription className="sr-only">{title}</DialogDescription>
          )}
        </DialogHeader>
        {error ? (
          <p className="break-words text-destructive text-sm" role="alert">
            {error}
          </p>
        ) : null}
        {dialog?.type === "package-entry" ? (
          <PluginPackageForm
            busy={busy}
            onClose={onClose}
            onPreview={onPreview}
          />
        ) : (
          <>
            {inUse ? <PluginUsageList {...inUse} /> : null}
            {dialog && !blocked ? <DialogBody dialog={dialog} /> : null}
            <DialogFooter>
              <Button
                disabled={busy}
                onClick={onClose}
                type="button"
                variant="outline"
              >
                {t("studio.plugins.cancel")}
              </Button>
              <Button
                disabled={busy || blocked}
                onClick={onConfirm}
                type="button"
              >
                {busy ? <Spinner className="size-4" /> : null}
                {confirmLabel(dialog)}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function PluginUsageList({
  orgs,
  pluginId,
}: {
  orgs: PluginUsageOrg[];
  pluginId: string;
}) {
  const unplug = useUnplugPlugin();

  return (
    <div className="min-w-0 space-y-3">
      <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-amber-900 text-sm dark:text-amber-200">
        {t("studio.plugins.stillInUse")}
      </p>
      {unplug.error ? (
        <p className="break-words text-destructive text-sm" role="alert">
          {formatError(unplug.error)}
        </p>
      ) : null}
      <ul className="divide-y divide-border rounded-xl border border-border">
        {orgs.map((org) => (
          <li className="flex flex-wrap items-center gap-3 p-3" key={org.orgId}>
            <div className="min-w-0 flex-1 space-y-1.5">
              <p className="break-words font-medium text-sm">{org.name}</p>
              {org.agents.length > 0 ? (
                <ul
                  aria-label={t("studio.plugins.agentsUsingIt")}
                  className="flex flex-wrap gap-1.5"
                >
                  {org.agents.map((agent) => (
                    <li
                      className="rounded-full bg-muted px-2 py-0.5 text-xs"
                      key={agent.id}
                    >
                      {agent.name}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted-foreground text-xs">
                  {t("studio.plugins.noAgentsUseIt")}
                </p>
              )}
            </div>
            <Button
              disabled={unplug.isPending}
              onClick={() => unplug.mutate({ org, pluginId })}
              size="sm"
              type="button"
              variant="outline"
            >
              {unplug.isPending && unplug.variables?.org.orgId === org.orgId ? (
                <Spinner className="size-4" />
              ) : null}
              {t("studio.plugins.unplugAndDelete")}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function DialogBody({
  dialog,
}: {
  dialog: Exclude<PluginDialog, { type: "package-entry" }>;
}) {
  if (dialog.type === "official-install") {
    return <p className="text-sm">{dialog.description}</p>;
  }

  if (dialog.type === "package") {
    return (
      <ul className="min-w-0 space-y-1 text-sm [overflow-wrap:anywhere]">
        <li>
          {dialog.source.packageName}@{dialog.source.version}
        </li>
        {formatPluginTrustLines(dialog.preview).map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    );
  }

  if (dialog.type === "update") {
    return (
      <div className="space-y-1 text-sm">
        <p>
          {dialog.plugin.name} → {dialog.targetVersion}
        </p>
        {dialog.preview.removedSkillKeys.length > 0 ? (
          <p>
            {t("studio.plugins.skillsGoAway", {
              list: dialog.preview.removedSkillKeys.join(", "),
            })}
          </p>
        ) : null}
        {dialog.preview.removedActionKeys.length > 0 ? (
          <p>
            {t("studio.plugins.actionsGoAway", {
              list: dialog.preview.removedActionKeys.join(", "),
            })}
          </p>
        ) : null}
      </div>
    );
  }

  return <RemovalDialogBody dialog={dialog} />;
}

function RemovalDialogBody({
  dialog,
}: {
  dialog: Exclude<
    PluginDialog,
    { type: "package-entry" | "official-install" | "package" | "update" }
  >;
}) {
  if (dialog.type === "purge") {
    return (
      <p className="text-sm">
        {t("studio.plugins.purgeBody", { name: dialog.plugin.name })}
      </p>
    );
  }

  if (dialog.type === "force-delete") {
    return (
      <p className="text-sm">
        {t(
          dialog.versions.length === 1
            ? "studio.plugins.forceDeleteBodyOne"
            : "studio.plugins.forceDeleteBodyOther",
          { count: dialog.versions.length, id: dialog.pluginId }
        )}
      </p>
    );
  }

  if (dialog.type === "remove-plugin") {
    return (
      <p className="text-sm">
        {dialog.versions.length === 1
          ? t("studio.plugins.removePluginOne", { id: dialog.pluginId })
          : t("studio.plugins.removePluginOther", {
              count: dialog.versions.length,
              id: dialog.pluginId,
            })}
      </p>
    );
  }

  if (dialog.type === "remove-release") {
    return (
      <p className="text-sm">
        {t("studio.plugins.releaseVersion", {
          id: dialog.pluginId,
          version: dialog.version,
        })}
      </p>
    );
  }

  return (
    <p className="text-sm">
      {dialog.type === "uninstall"
        ? t("studio.plugins.uninstallBody", { name: dialog.plugin.name })
        : dialog.plugin.name}
    </p>
  );
}
