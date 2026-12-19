import { useQuery } from "@tanstack/react-query";
import { useDeferredValue, useMemo, useState } from "react";
import { CatalogModelsBrowseList } from "@/components/CatalogModelsBrowseList";
import {
  type ModelCostFilter,
  ModelCostFilterSelect,
} from "@/components/ModelBrowseShell";
import { formatBrowseCapabilities } from "@/components/model-browse-utils";
import { t } from "@/lib/i18n";
import {
  type OpenRouterModelRow,
  openRouterModelsQueryOptions,
} from "@/lib/openrouter-models";

function useOpenRouterModels() {
  return useQuery(openRouterModelsQueryOptions);
}

type OpenRouterBrowseSelectHandler = (row: OpenRouterModelRow) => void;

interface OpenRouterModelsBrowseListProps {
  addedIds?: ReadonlySet<string>;
  className?: string;
  multiSelect?: boolean;
  onAddMany?: (rows: OpenRouterModelRow[]) => void;
  onSelect: OpenRouterBrowseSelectHandler;
}

export function OpenRouterModelsBrowseList({
  onSelect,
  className,
  addedIds,
  multiSelect,
  onAddMany,
}: OpenRouterModelsBrowseListProps) {
  const { data: rows = [], isLoading, error } = useOpenRouterModels();
  const [costFilter, setCostFilter] = useState<ModelCostFilter>("all");
  const deferredCostFilter = useDeferredValue(costFilter);

  const catalogRows = useMemo(() => {
    if (deferredCostFilter === "free") {
      return rows.filter((row) => row.isFree);
    }

    return rows;
  }, [rows, deferredCostFilter]);

  return (
    <CatalogModelsBrowseList<OpenRouterModelRow>
      addedIds={addedIds}
      className={className}
      isDeprecated={(row) => row.deprecated}
      multiSelect={multiSelect}
      onAddMany={onAddMany}
      onSelect={onSelect}
      query={{ error, isLoading }}
      rows={catalogRows}
      status={({ filteredCount, filteredRows }) => {
        const freeCount = filteredRows.filter((row) => row.isFree).length;

        return t("shell2.openRouter.status", {
          count: filteredCount,
          free: freeCount,
        });
      }}
      toDisplayRow={(row) => ({
        badges: [
          ...(row.isFree
            ? [
                {
                  label: t("shell2.openRouter.freeBadge"),
                  tone: "emerald" as const,
                },
              ]
            : []),
          ...(row.deprecated
            ? [
                {
                  label: t("shell2.openRouter.deprecatedBadge"),
                  tone: "amber" as const,
                },
              ]
            : []),
        ],
        capabilities: formatBrowseCapabilities(row),
        contextLength: row.contextLength,
        description: row.description || undefined,
        id: row.id,
        name: row.name,
      })}
      toolbarTrailing={
        <ModelCostFilterSelect
          onValueChange={setCostFilter}
          value={costFilter}
        />
      }
    />
  );
}
