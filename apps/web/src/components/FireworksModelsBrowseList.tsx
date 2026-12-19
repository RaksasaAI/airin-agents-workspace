import { CatalogModelsBrowseList } from "@/components/CatalogModelsBrowseList";
import type { CapabilityBrowseRow } from "@/components/model-browse-utils";
import {
  capabilityBrowseRowToDisplayRow,
  filterCapabilityBrowseRows,
} from "@/components/model-browse-utils";
import { useFireworksDiscoverModels } from "@/hooks/use-fireworks-discover-models";
import { t } from "@/lib/i18n";

type FireworksBrowseSelectHandler = (row: CapabilityBrowseRow) => void;

interface FireworksModelsBrowseListProps {
  addedIds?: ReadonlySet<string>;
  apiKey?: string;
  className?: string;
  multiSelect?: boolean;
  onAddMany?: (rows: CapabilityBrowseRow[]) => void;
  onSelect: FireworksBrowseSelectHandler;
  providerId?: string;
}

export function FireworksModelsBrowseList({
  onSelect,
  className,
  apiKey,
  providerId,
  addedIds,
  multiSelect,
  onAddMany,
}: FireworksModelsBrowseListProps) {
  const canFetch = Boolean(providerId?.trim() || apiKey?.trim());

  const { data, isLoading, error } = useFireworksDiscoverModels({
    apiKey,
    providerId,
  });

  return (
    <CatalogModelsBrowseList<CapabilityBrowseRow>
      addedIds={addedIds}
      className={className}
      filterRows={(rows, search, hideDeprecated) =>
        filterCapabilityBrowseRows(rows, { hideDeprecated, search })
      }
      idleMessage={t("shell.modelBrowse.fireworksIdle")}
      isDeprecated={(row) => row.deprecated === true}
      multiSelect={multiSelect}
      onAddMany={onAddMany}
      onSelect={onSelect}
      query={{ canFetch, error, isLoading }}
      rows={data?.rows ?? []}
      status={({ filteredCount }) =>
        `${t("shell.modelBrowse.modelsCount", { count: filteredCount })}${data?.usedFallback ? t("shell.modelBrowse.curatedFallbackSuffix") : ""}`
      }
      toDisplayRow={capabilityBrowseRowToDisplayRow}
    />
  );
}
