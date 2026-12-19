import type { ProviderModelOption } from "@airin/core/contract";
import { CatalogModelsBrowseList } from "@/components/CatalogModelsBrowseList";
import { t } from "@/lib/i18n";

interface OpenCodeGoModelsBrowseListProps {
  className?: string;
  models: ProviderModelOption[];
  onSelect: (model: ProviderModelOption) => void;
  usedIds?: Set<string>;
}

export function OpenCodeGoModelsBrowseList({
  models,
  usedIds,
  onSelect,
  className,
}: OpenCodeGoModelsBrowseListProps) {
  const rows = usedIds?.size
    ? models.filter((model) => !usedIds.has(model.id))
    : models;

  return (
    <CatalogModelsBrowseList
      className={className}
      emptyMessage={
        models.length === 0
          ? t("shell2.openCodeGo.noCatalog")
          : t("shell2.modelBrowse.noModels")
      }
      onSelect={onSelect}
      query={{ canFetch: true }}
      rows={rows}
      status={({ filteredCount }) =>
        t("shell2.openCodeGo.available", { count: filteredCount })
      }
      toDisplayRow={(row) => ({
        description:
          row.inputPerMillionUsd !== undefined &&
          row.outputPerMillionUsd !== undefined
            ? t("shell2.openCodeGo.price", {
                input: `$${row.inputPerMillionUsd}`,
                output: `$${row.outputPerMillionUsd}`,
              })
            : undefined,
        id: row.id,
        name: row.name,
      })}
    />
  );
}
