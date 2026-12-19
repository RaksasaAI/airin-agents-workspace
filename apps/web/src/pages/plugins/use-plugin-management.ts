import type {
  OrgPluginDetail,
  PluginContributionChangePreview,
  PluginPackagePreviewResponse,
  PluginPackageRequest,
  PluginReleaseSummary,
} from "@airin/core/contract";
import { useRef, useState } from "react";
import {
  useDeleteRetainedPluginData,
  useDisableOrgPlugin,
  useEnableOrgPlugin,
  useInstallOfficialPlugin,
  useInstallOrgPlugin,
  useInstallPluginPackage,
  useOfficialPlugins,
  useOrgPlugins,
  usePluginReleases,
  usePluginUpdates,
  usePluginUsage,
  usePreviewOrgPluginUpdate,
  usePreviewPluginPackage,
  useReinstallOfficialPlugin,
  useRemovePluginRelease,
  useUninstallOrgPlugin,
  useUnplugPlugin,
  useUpdateOrgPlugin,
} from "@/hooks/use-plugins";
import { client, formatError } from "@/lib/client";
import { type MessageKey, t } from "@/lib/i18n";

const PLUGIN_DESCRIPTION_KEYS = new Map<string, MessageKey>([
  ["data-view", "studio.plugins.descDataView"],
  ["supermemory", "studio.plugins.descSupermemory"],
  ["workflows", "studio.plugins.descWorkflows"],
]);

/** Short descriptions shown in place of the manifest text, in the current language. */
export const PLUGIN_DESCRIPTIONS = {
  get(pluginId: string): string | undefined {
    const key = PLUGIN_DESCRIPTION_KEYS.get(pluginId);

    return key ? t(key) : undefined;
  },
};

export type PluginDialog =
  | { type: "package-entry" }
  | {
      type: "official-install";
      pluginId: string;
      name: string;
      description: string;
    }
  | {
      /** Set when approving a newer version of a plugin this org already runs. */
      plugin?: OrgPluginDetail;
      source: PluginPackageRequest;
      preview: PluginPackagePreviewResponse;
      type: "package";
    }
  | { plugin: OrgPluginDetail; type: "install" }
  | { plugin: OrgPluginDetail; type: "enable" }
  | { plugin: OrgPluginDetail; type: "disable" }
  | {
      plugin: OrgPluginDetail;
      preview: PluginContributionChangePreview;
      targetVersion: string;
      type: "update";
    }
  | { plugin: OrgPluginDetail; type: "uninstall" }
  | { plugin: OrgPluginDetail; type: "purge" }
  | { pluginId: string; type: "remove-release"; version: string }
  | { pluginId: string; type: "remove-plugin"; versions: string[] }
  | { pluginId: string; type: "force-delete"; versions: string[] };

export function usePluginCatalog(canInstallPackages: boolean) {
  const { data: plugins = [], isLoading, error } = useOrgPlugins();
  const releasesQuery = usePluginReleases(canInstallPackages);
  const officialQuery = useOfficialPlugins();
  const official = officialQuery.data?.plugins ?? [];
  const updates = usePluginUpdates(canInstallPackages).data?.updates ?? [];

  const releases = canInstallPackages
    ? (releasesQuery.data?.releases ?? [])
    : [];

  const pluginIds = [
    ...new Set([
      ...plugins.map((plugin) => plugin.pluginId),
      ...official.map((plugin) => plugin.id),
      ...releases.map((release) => release.pluginId),
    ]),
  ];

  return {
    catalogLoading: officialQuery.isLoading || releasesQuery.isLoading,
    error:
      error ??
      officialQuery.error ??
      (canInstallPackages ? releasesQuery.error : null),
    isLoading,
    official,
    pluginIds,
    plugins,
    releases,
    updates,
  };
}

export function usePluginManagement(
  canInstallPackages: boolean,
  orgId: string
) {
  const installOfficial = useInstallOfficialPlugin();
  const previewPackage = usePreviewPluginPackage();
  const installPackage = useInstallPluginPackage();
  const removeRelease = useRemovePluginRelease();
  const installOrg = useInstallOrgPlugin();
  const enableOrg = useEnableOrgPlugin();
  const disableOrg = useDisableOrgPlugin();
  const previewUpdate = usePreviewOrgPluginUpdate();
  const updateOrg = useUpdateOrgPlugin();
  const uninstallOrg = useUninstallOrgPlugin();
  const purgeData = useDeleteRetainedPluginData();
  const unplug = useUnplugPlugin();
  const reinstallOfficial = useReinstallOfficialPlugin();
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  const [dialog, setDialog] = useState<PluginDialog | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [accessDialog, setAccessDialog] = useState<{
    orgId: string;
    plugin: OrgPluginDetail;
  } | null>(null);

  const busy = [
    previewPackage,
    installPackage,
    removeRelease,
    installOrg,
    enableOrg,
    disableOrg,
    previewUpdate,
    updateOrg,
    uninstallOrg,
    purgeData,
    unplug,
    reinstallOfficial,
    installOfficial,
  ].some((mutation) => mutation.isPending);

  function rememberFocus(target: EventTarget | null) {
    if (target instanceof HTMLElement) {
      restoreFocusRef.current = target;
    }
  }

  function closeDialog() {
    setDialog(null);
    setAccessDialog(null);
    setActionError(null);
    queueMicrotask(() => restoreFocusRef.current?.focus());
  }

  async function previewNpmPackage(
    source: PluginPackageRequest,
    plugin?: OrgPluginDetail
  ) {
    if (!canInstallPackages) {
      return;
    }

    setActionError(null);

    try {
      const preview = await previewPackage.mutateAsync(source);
      setDialog({ plugin, preview, source, type: "package" });
    } catch (err) {
      setActionError(formatError(err));
    }
  }

  async function handleUpdate(plugin: OrgPluginDetail, targetVersion: string) {
    setActionError(null);

    try {
      const preview = await previewUpdate.mutateAsync({
        pluginId: plugin.pluginId,
        targetVersion,
      });

      setDialog({ plugin, preview, targetVersion, type: "update" });
    } catch (err) {
      setActionError(formatError(err));
    }
  }

  async function confirmDialog() {
    if (!dialog || dialog.type === "package-entry") {
      return;
    }

    setActionError(null);

    try {
      if (dialog.type === "official-install") {
        await installOfficial.mutateAsync(dialog.pluginId);
      } else if (dialog.type === "package") {
        await installPackage.mutateAsync({
          expectedDigest: dialog.preview.digest,
          expectedIntegrity: dialog.preview.integrity,
          ...dialog.source,
        });

        if (dialog.plugin) {
          await handleUpdate(dialog.plugin, dialog.source.version);

          return;
        }
      } else if (dialog.type === "install") {
        await installOrg.mutateAsync({ pluginId: dialog.plugin.pluginId });
      } else if (dialog.type === "enable") {
        await enableOrg.mutateAsync({
          expectedRevision: dialog.plugin.revision,
          pluginId: dialog.plugin.pluginId,
        });
      } else if (dialog.type === "disable") {
        await disableOrg.mutateAsync({
          expectedRevision: dialog.plugin.revision,
          pluginId: dialog.plugin.pluginId,
        });
      } else if (dialog.type === "update") {
        let plugin = dialog.plugin;
        const wasEnabled = plugin.lifecycleState === "enabled";

        if (wasEnabled) {
          // The server only swaps releases on a disabled plugin.
          plugin = await disableOrg.mutateAsync({
            expectedRevision: plugin.revision,
            pluginId: plugin.pluginId,
          });
          setDialog({ ...dialog, plugin });
        }

        plugin = await updateOrg.mutateAsync({
          pluginId: plugin.pluginId,
          request: {
            expectedRevision: plugin.revision,
            targetVersion: dialog.targetVersion,
          },
        });

        if (wasEnabled) {
          await enableOrg.mutateAsync({
            expectedRevision: plugin.revision,
            pluginId: plugin.pluginId,
          });
        }
      } else if (dialog.type === "uninstall") {
        let plugin = dialog.plugin;

        if (plugin.lifecycleState === "enabled") {
          plugin = await disableOrg.mutateAsync({
            expectedRevision: plugin.revision,
            pluginId: plugin.pluginId,
          });
          setDialog({ plugin, type: "uninstall" });
        }

        await uninstallOrg.mutateAsync({
          expectedRevision: plugin.revision,
          pluginId: plugin.pluginId,
        });
      } else if (dialog.type === "purge") {
        await purgeData.mutateAsync({
          confirm: true,
          expectedRevision: dialog.plugin.revision,
          orgId,
          pluginId: dialog.plugin.pluginId,
        });
      } else if (dialog.type === "force-delete") {
        const usage = await client.getPluginUsage(dialog.pluginId);

        await Promise.all(
          usage.orgs.map((org) =>
            unplug.mutateAsync({ org, pluginId: dialog.pluginId })
          )
        );

        await Promise.all(
          dialog.versions.map((version) =>
            removeRelease.mutateAsync({ pluginId: dialog.pluginId, version })
          )
        );
      } else if (dialog.type === "remove-plugin") {
        await Promise.all(
          dialog.versions.map((version) =>
            removeRelease.mutateAsync({ pluginId: dialog.pluginId, version })
          )
        );
      } else {
        await removeRelease.mutateAsync({
          pluginId: dialog.pluginId,
          version: dialog.version,
        });
      }

      closeDialog();
    } catch (err) {
      setActionError(formatError(err));
    }
  }

  return {
    accessDialog,
    actionError,
    busy,
    closeDialog,
    confirmDialog,
    dialog,
    handleUpdate,
    previewNpmPackage,
    reinstallOfficial,
    rememberFocus,
    setAccessDialog,
    setActionError,
    setDialog,
  };
}

/** Built-in (official catalog), agent drafts (local releases), then the rest. */
export function groupPluginIds(
  pluginIds: string[],
  official: Array<{ id: string }>,
  releases: PluginReleaseSummary[]
) {
  const builtIn = new Set(official.map((item) => item.id));

  const createdBySuperAirin = new Set(
    releases.flatMap((item) =>
      item.source === "local" || item.source === "agent" ? [item.pluginId] : []
    )
  );

  const groups = [
    {
      ids: pluginIds.filter((id) => builtIn.has(id)),
      title: t("studio.plugins.groupBuiltIn"),
    },
    {
      ids: pluginIds.filter(
        (id) => !builtIn.has(id) && createdBySuperAirin.has(id)
      ),
      title: t("studio.plugins.groupCreatedByYou"),
    },
    {
      ids: pluginIds.filter(
        (id) => !(builtIn.has(id) || createdBySuperAirin.has(id))
      ),
      title: t("studio.plugins.groupOtherSources"),
    },
  ];

  return groups.filter((group) => group.ids.length > 0);
}

export function pluginMatchesQuery(
  pluginId: string,
  needle: string,
  catalog: {
    official: Array<{ description: string; id: string; name: string }>;
    plugins: OrgPluginDetail[];
    releases: PluginReleaseSummary[];
  }
) {
  if (!needle) {
    return true;
  }

  const plugin = catalog.plugins.find((item) => item.pluginId === pluginId);
  const official = catalog.official.find((item) => item.id === pluginId);
  const release = catalog.releases.find((item) => item.pluginId === pluginId);

  return [
    pluginId,
    plugin?.name,
    plugin?.description,
    official?.name,
    official?.description,
    release?.manifest.name,
    release?.manifest.description,
    PLUGIN_DESCRIPTIONS.get(pluginId),
  ].some((text) => text?.toLowerCase().includes(needle));
}

/** Organizations that still hold the plugin a delete dialog would remove. */
export function useRemovalBlockers(dialog: PluginDialog | null) {
  const pluginId = dialog?.type === "remove-plugin" ? dialog.pluginId : null;
  const usage = usePluginUsage(pluginId);
  const orgs = usage.data?.orgs ?? [];

  return {
    blocked: Boolean(pluginId) && (usage.isPending || orgs.length > 0),
    inUse: pluginId && orgs.length > 0 ? { orgs, pluginId } : null,
  };
}

export function dialogTitle(dialog: PluginDialog | null): string {
  if (!dialog) {
    return t("studio.plugins.titlePlugin");
  }

  if (dialog.type === "package-entry") {
    return t("studio.plugins.titleNpm");
  }

  if (dialog.type === "official-install") {
    return t("studio.plugins.titleAddName", { name: dialog.name });
  }

  if (dialog.type === "package") {
    return t("studio.plugins.titlePackage");
  }

  if (dialog.type === "install") {
    return t("studio.plugins.titleInstall");
  }

  if (dialog.type === "enable") {
    return t("studio.plugins.titleEnable");
  }

  if (dialog.type === "disable") {
    return t("studio.plugins.titleDisable");
  }

  if (dialog.type === "update") {
    return t("studio.plugins.titleUpdate");
  }

  if (dialog.type === "uninstall") {
    return t("studio.plugins.titleUninstall");
  }

  if (dialog.type === "purge") {
    return t("studio.plugins.titlePurge");
  }

  if (dialog.type === "force-delete") {
    return t("studio.plugins.titleForceDelete");
  }

  if (dialog.type === "remove-plugin") {
    return t("studio.plugins.titleRemovePlugin");
  }

  return t("studio.plugins.titleRemoveRelease");
}

export function confirmLabel(dialog: PluginDialog | null): string {
  if (!dialog) {
    return t("studio.plugins.confirm");
  }

  if (
    dialog.type === "package" ||
    dialog.type === "install" ||
    dialog.type === "official-install"
  ) {
    return dialog.type === "package"
      ? t("studio.plugins.install")
      : t("studio.plugins.add");
  }

  if (dialog.type === "enable") {
    return t("studio.plugins.turnOn");
  }

  if (dialog.type === "disable") {
    return t("studio.plugins.turnOff");
  }

  if (dialog.type === "update") {
    return t("studio.plugins.update");
  }

  if (dialog.type === "uninstall") {
    return t("studio.plugins.remove");
  }

  if (dialog.type === "purge") {
    return t("studio.plugins.deleteSavedData");
  }

  if (dialog.type === "force-delete") {
    return t("studio.plugins.forceDelete");
  }

  if (dialog.type === "remove-plugin") {
    return t("studio.plugins.delete");
  }

  return t("studio.plugins.remove");
}
