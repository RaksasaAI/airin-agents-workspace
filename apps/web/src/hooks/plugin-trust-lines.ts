import type { PluginPackagePreviewResponse } from "@airin/core/contract";
import { t } from "@/lib/i18n";

/** Lines the install dialog shows so the user can check what a package brings. */
export function formatPluginTrustLines(
  preview: PluginPackagePreviewResponse
): string[] {
  const { contributions, digest, manifest } = preview;

  return [
    `${manifest.name} ${manifest.version}`,
    manifest.id,
    t("data.plugins.author", { author: manifest.author }),
    t("data.plugins.license", { license: manifest.license }),
    t("data.plugins.digest", { digest }),
    contributions.hasUi
      ? t("data.plugins.includesPage")
      : t("data.plugins.noPage"),
    contributions.hasDatabase
      ? t("data.plugins.ownsDatabase")
      : t("data.plugins.noDatabase"),
    ...(contributions.workerKeys?.length
      ? [
          t("data.plugins.workers", {
            list: contributions.workerKeys.join(", "),
          }),
        ]
      : []),
    contributions.actionKeys.length > 0
      ? t("data.plugins.actions", { list: contributions.actionKeys.join(", ") })
      : t("data.plugins.noActions"),
    contributions.skillKeys.length > 0
      ? t("data.plugins.skills", { list: contributions.skillKeys.join(", ") })
      : t("data.plugins.noSkills"),
  ];
}
