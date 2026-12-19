import type { OpenRouterRoutingSettings } from "@airin/core/contract";
import { FormField } from "@airin/ui/form-field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@airin/ui/select";
import { BrowsableModelFields } from "@/components/BrowsableModelFields";
import type { ModelListRow } from "@/components/ModelListEditor";
import { OpenRouterModelsBrowseList } from "@/components/OpenRouterModelsBrowseList";
import { t } from "@/lib/i18n";
import type { OpenRouterModelRow } from "@/lib/openrouter-models";

interface OpenRouterProviderModelFieldsProps {
  customModels: ModelListRow[];
  density?: "default" | "compact";
  disabled?: boolean;
  modelsError?: string | null;
  onCustomModelsChange: (models: ModelListRow[]) => void;
  onRoutingChange: (routing: OpenRouterRoutingSettings) => void;
  routing: OpenRouterRoutingSettings;
}

export function OpenRouterProviderModelFields({
  customModels,
  disabled,
  density = "default",
  modelsError,
  onCustomModelsChange,
  onRoutingChange,
  routing,
}: OpenRouterProviderModelFieldsProps) {
  return (
    <div className="space-y-4">
      <BrowsableModelFields
        browseLabel={t("shell2.modelBrowse.browseModels")}
        customModels={customModels}
        density={density}
        disabled={disabled}
        fieldId="openrouter-provider-models"
        modelsError={modelsError}
        onCustomModelsChange={onCustomModelsChange}
        renderBrowse={({ addedIds, multiSelect, onAddMany, onSelect }) => (
          <OpenRouterModelsBrowseList
            addedIds={addedIds}
            className="h-72 rounded-md border border-border"
            multiSelect={multiSelect}
            onAddMany={onAddMany}
            onSelect={onSelect}
          />
        )}
        showThinking
        showVision
        toModelRow={(row: OpenRouterModelRow) => {
          const model: ModelListRow = {
            id: row.id,
            name: row.name,
            supportsThinking: row.reasoning,
            supportsVision: row.vision,
          };

          if (row.inputPerMillionUsd !== undefined) {
            model.inputPerMillionUsd = row.inputPerMillionUsd;
          }

          if (row.outputPerMillionUsd !== undefined) {
            model.outputPerMillionUsd = row.outputPerMillionUsd;
          }

          return model;
        }}
      />
      {/* Routing is optional, so it stays closed until the user needs it. */}
      <details
        className="rounded-lg border border-border px-3 py-2"
        open={Object.values(routing).some((value) => value !== undefined)}
      >
        <summary className="cursor-pointer font-medium text-sm">
          {t("shell2.openRouter.routingOptional")}
        </summary>
        <fieldset className="mt-3 space-y-3" disabled={disabled}>
          <legend className="sr-only">
            {t("shell2.openRouter.routingLegend")}
          </legend>
          {(
            [
              [
                "zdr",
                t("shell2.openRouter.zdr"),
                t("shell2.openRouter.enforce"),
                t("shell2.openRouter.noEnforcement"),
              ],
              [
                "requireParameters",
                t("shell2.openRouter.requireParams"),
                t("shell2.openRouter.require"),
                t("shell2.openRouter.doNotRequire"),
              ],
            ] as const
          ).map(([key, label, enabled, disabledLabel]) => (
            <FormField
              density={density}
              id={`openrouter-${key}`}
              key={key}
              label={label}
            >
              <Select
                disabled={disabled}
                onValueChange={(value) =>
                  onRoutingChange({
                    ...routing,
                    [key]: value === "unset" ? undefined : value === "true",
                  })
                }
                value={
                  routing[key] === undefined ? "unset" : String(routing[key])
                }
              >
                <SelectTrigger className="w-full" id={`openrouter-${key}`}>
                  <SelectValue>
                    {routing[key] === undefined
                      ? t("shell2.openRouter.defaultNotSent")
                      : routing[key]
                        ? enabled
                        : disabledLabel}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="unset">
                    {t("shell2.openRouter.defaultNotSent")}
                  </SelectItem>
                  <SelectItem value="true">{enabled}</SelectItem>
                  <SelectItem value="false">{disabledLabel}</SelectItem>
                </SelectContent>
              </Select>
            </FormField>
          ))}
          <FormField
            density={density}
            id="openrouter-data-collection"
            label={t("shell2.openRouter.dataCollection")}
          >
            <Select
              disabled={disabled}
              onValueChange={(value) =>
                onRoutingChange({
                  ...routing,
                  dataCollection:
                    value === "allow" || value === "deny" ? value : undefined,
                })
              }
              value={routing.dataCollection ?? "unset"}
            >
              <SelectTrigger className="w-full" id="openrouter-data-collection">
                <SelectValue>
                  {routing.dataCollection === "deny"
                    ? t("shell2.openRouter.deny")
                    : routing.dataCollection === "allow"
                      ? t("shell2.openRouter.allow")
                      : t("shell2.openRouter.defaultNotSent")}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="unset">
                  {t("shell2.openRouter.defaultNotSent")}
                </SelectItem>
                <SelectItem value="deny">
                  {t("shell2.openRouter.deny")}
                </SelectItem>
                <SelectItem value="allow">
                  {t("shell2.openRouter.allow")}
                </SelectItem>
              </SelectContent>
            </Select>
          </FormField>
          <p className="text-muted-foreground text-xs">
            {t("shell2.openRouter.stricterHint")}
          </p>
        </fieldset>
      </details>
    </div>
  );
}
