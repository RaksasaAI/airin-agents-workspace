import { Button } from "@airin/ui/button";
import { FormField } from "@airin/ui/form-field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@airin/ui/select";
import { useState } from "react";
import { CatalogProviderModelFields } from "@/components/CatalogProviderModelFields";
import type { CatalogShortlistProvider } from "@/components/catalog-provider-model-fields.shared";
import { focusModelsField } from "@/hooks/focus-models-field";
import type { useProviderSetupForm } from "@/hooks/use-provider-setup-form";
import { t } from "@/lib/i18n";

/** Model steps of the provider setup form (split out to keep the form file small). */
export function DefaultModelSelectField({
  density,
  form,
}: {
  density: "default" | "compact";
  form: ReturnType<typeof useProviderSetupForm>;
}) {
  return (
    <FormField
      density={density}
      id="model"
      label={t("shell2.providerSetup.model")}
    >
      <Select
        disabled={form.busy || form.filteredModels.length === 0}
        onValueChange={(value) =>
          form.setSelectedModel(value == null ? "" : String(value))
        }
        value={form.selectedModel}
      >
        <SelectTrigger className="w-full" id="model">
          <SelectValue placeholder={t("shell2.providerSetup.selectModel")} />
        </SelectTrigger>
        <SelectContent>
          {form.filteredModels.map((model) => (
            <SelectItem key={model.id} value={model.id}>
              {model.name}
              {model.default ? t("shell2.providerSetup.defaultSuffix") : ""}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </FormField>
  );
}

// Most people keep the catalog list, so Add shows one line until asked.
export function CatalogModelsStep({
  density,
  form,
  provider,
}: {
  density: "default" | "compact";
  form: ReturnType<typeof useProviderSetupForm>;
  provider: CatalogShortlistProvider;
}) {
  const [open, setOpen] = useState(false);
  const rows = form.catalogModelRows;
  const defaultRow = rows.find((row) => row.default) ?? rows[0];

  if (!(open || form.modelsError)) {
    return (
      <FormField
        density={density}
        id="catalog-models-edit"
        label={t("shell2.providerSetup.models")}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-sm">
          <span>
            {t(
              rows.length === 1
                ? "shell2.providerSetup.modelCountOne"
                : "shell2.providerSetup.modelCountOther",
              { count: rows.length }
            )}
            {defaultRow
              ? t("shell2.providerSetup.defaultName", {
                  name: defaultRow.name || defaultRow.id,
                })
              : ""}
          </span>
          <Button
            aria-label={t("shell2.providerSetup.editModels")}
            disabled={form.busy}
            id="catalog-models-edit"
            onClick={() => {
              setOpen(true);
              // The button goes away; focus moves into the list it opens.
              setTimeout(focusModelsField, 0);
            }}
            size="sm"
            type="button"
            variant="outline"
          >
            {t("shell2.providerSetup.editModels")}
          </Button>
        </div>
      </FormField>
    );
  }

  return (
    <>
      <CatalogProviderModelFields
        catalogModels={form.filteredModels}
        customModels={rows}
        density={density}
        disabled={form.busy}
        modelsError={form.modelsError}
        onCustomModelsChange={form.handleCatalogModelsChange}
        provider={provider}
      />
      {form.modelsError ? null : (
        <Button
          onClick={() => setOpen(false)}
          size="sm"
          type="button"
          variant="ghost"
        >
          {t("shell2.providerSetup.closeList")}
        </Button>
      )}
    </>
  );
}
