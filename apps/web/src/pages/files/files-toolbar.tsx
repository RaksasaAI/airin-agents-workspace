import { Button } from "@airin/ui/button";
import { Spinner } from "@airin/ui/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@airin/ui/tooltip";
import { GridViewIcon, ListViewIcon, Refresh01Icon } from "hugeicons-react";
import type { ReactNode } from "react";
import type { FilesViewMode } from "@/lib/files-page.shared";
import { t } from "@/lib/i18n";

function FilesViewModeToggle({
  viewMode,
  onChange,
}: {
  viewMode: FilesViewMode;
  onChange: (mode: FilesViewMode) => void;
}) {
  return (
    <div
      aria-label={t("studio.files.viewMode")}
      className="flex h-9 shrink-0 items-center gap-0.5 rounded-lg border border-border/60 p-0.5"
      role="group"
    >
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              aria-label={t("studio.files.listView")}
              aria-pressed={viewMode === "list"}
              onClick={() => onChange("list")}
              size="icon-sm"
              type="button"
              variant={viewMode === "list" ? "secondary" : "ghost"}
            >
              <ListViewIcon aria-hidden className="size-3.5" />
            </Button>
          }
        />
        <TooltipContent side="bottom" sideOffset={6}>
          {t("studio.files.list")}
        </TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              aria-label={t("studio.files.gridView")}
              aria-pressed={viewMode === "grid"}
              onClick={() => onChange("grid")}
              size="icon-sm"
              type="button"
              variant={viewMode === "grid" ? "secondary" : "ghost"}
            >
              <GridViewIcon aria-hidden className="size-3.5" />
            </Button>
          }
        />
        <TooltipContent side="bottom" sideOffset={6}>
          {t("studio.files.grid")}
        </TooltipContent>
      </Tooltip>
    </div>
  );
}

export function FilesToolbar({
  children,
  showViewModeToggle,
  viewMode,
  onViewModeChange,
  isFetching,
  onRefresh,
}: {
  children?: ReactNode;
  showViewModeToggle: boolean;
  viewMode: FilesViewMode;
  onViewModeChange: (mode: FilesViewMode) => void;
  isFetching: boolean;
  onRefresh: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="min-w-0 basis-full sm:flex-1 sm:basis-auto">
        {children}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {showViewModeToggle ? (
          <FilesViewModeToggle
            onChange={onViewModeChange}
            viewMode={viewMode}
          />
        ) : null}
        <Button onClick={onRefresh} size="lg" type="button" variant="outline">
          {isFetching ? (
            <Spinner className="size-4" />
          ) : (
            <Refresh01Icon aria-hidden className="size-4" />
          )}
          {t("studio.files.refresh")}
        </Button>
      </div>
    </div>
  );
}
