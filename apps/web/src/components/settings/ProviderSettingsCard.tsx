import { Button } from "@airin/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@airin/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@airin/ui/dialog";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@airin/ui/table";
import { toast } from "@airin/ui/toast";
import { Add01Icon, Alert02Icon } from "hugeicons-react";
import { useState } from "react";
import {
  ProviderSetupForm,
  ProviderSetupFormBody,
} from "@/components/ProviderSetupForm";
import {
  useDeleteProviderMutation,
  useModelsQuery,
  useProvidersQuery,
  useUpdateProviderMutation,
} from "@/hooks/use-app-queries";
import { useProviderSetupForm } from "@/hooks/use-provider-setup-form";
import { client, formatError } from "@/lib/client";
import { t } from "@/lib/i18n";
import { ProviderInstanceCard } from "./provider-instance-card";

interface ProviderSettingsCardProps {
  addOpen: boolean;
  formError: string | null;
  onAddOpenChange: (open: boolean) => void;
  onFormError: (error: string | null) => void;
}

export function ProviderSettingsCard({
  addOpen,
  formError,
  onAddOpenChange: setAddOpen,
  onFormError,
}: ProviderSettingsCardProps) {
  // A new key after each close gives the next Add a fresh form.
  const [addFormKey, setAddFormKey] = useState(0);
  const [addedProviderId, setAddedProviderId] = useState<string | null>(null);

  const {
    data: providersResponse,
    isLoading: providersLoading,
    refetch: refetchProviders,
  } = useProvidersQuery();

  const {
    data: catalogResponse,
    isLoading: catalogLoading,
    error: catalogQueryError,
    refetch: refetchModels,
  } = useModelsQuery({
    enabled: (providersResponse?.providers.length ?? 0) > 0,
  });

  const updateProviderMutation = useUpdateProviderMutation();
  const deleteProviderMutation = useDeleteProviderMutation();

  const providers = providersResponse?.providers ?? [];
  const catalog = catalogResponse?.models ?? [];
  const isConfigured = providers.length > 0;

  const catalogError = catalogQueryError
    ? formatError(catalogQueryError)
    : null;

  const displayError = formError ?? catalogError;

  if (providersLoading || catalogLoading) {
    return <ProviderSettingsSkeleton />;
  }

  return (
    <>
      {isConfigured ? (
        <section
          aria-labelledby="providers-heading"
          className="@container space-y-3"
        >
          <div className="flex items-center justify-between gap-3">
            <h2
              className="font-semibold text-foreground text-sm"
              id="providers-heading"
            >
              {t("admin.provider.heading")}
            </h2>
            <Button
              onClick={() => setAddOpen(true)}
              size="sm"
              type="button"
              variant="outline"
            >
              <Add01Icon className="mr-1.5 size-4" />
              {t("admin.provider.addProvider")}
            </Button>
          </div>
          <Table aria-labelledby="providers-heading">
            <TableHeader>
              <TableRow className="text-xs hover:bg-transparent">
                <TableHead>{t("admin.provider.colProvider")}</TableHead>
                <TableHead className="@xl:table-cell hidden">
                  {t("admin.provider.colAuth")}
                </TableHead>
                <TableHead className="@xl:table-cell hidden">
                  {t("admin.provider.colModels")}
                </TableHead>
                <TableHead className="@md:table-cell hidden">
                  {t("admin.provider.colStatus")}
                </TableHead>
                <TableHead>
                  <span className="sr-only">
                    {t("admin.provider.colActions")}
                  </span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {providers.map((instance) => (
                <ProviderInstanceCard
                  autoFocus={instance.id === addedProviderId}
                  catalog={catalog}
                  instance={instance}
                  isDefault={
                    providersResponse?.defaultProviderId === instance.id
                  }
                  isSole={providers.length === 1}
                  key={instance.id}
                  // The server makes the first other provider the default.
                  nextDefaultLabel={
                    providers.find((other) => other.id !== instance.id)?.label
                  }
                  onDelete={async (providerId) => {
                    const result =
                      await deleteProviderMutation.mutateAsync(providerId);

                    const nextDefault =
                      providersResponse?.defaultProviderId === providerId
                        ? providers.find(
                            (other) => other.id === result.defaultProviderId
                          )?.label
                        : undefined;

                    toast(
                      nextDefault
                        ? t("admin.provider.removedNewDefault", {
                            label: instance.label,
                            next: nextDefault,
                          })
                        : t("admin.provider.removed", { label: instance.label })
                    );
                    onFormError(null);
                  }}
                  onError={onFormError}
                  onMakeDefault={
                    providers.length > 1
                      ? async () => {
                          try {
                            await client.setDefaultProvider(instance.id);
                            await refetchProviders();
                            toast(
                              t("admin.provider.nowDefault", {
                                label: instance.label,
                              })
                            );
                            onFormError(null);
                          } catch (error) {
                            onFormError(formatError(error));
                          }
                        }
                      : undefined
                  }
                  onManage={async (providerId, action) => {
                    await client.manageProviderSecret(providerId, action);
                    await Promise.all([refetchProviders(), refetchModels()]);
                    onFormError(null);
                  }}
                  onUpdate={async (providerId, request) => {
                    await updateProviderMutation.mutateAsync({
                      providerId,
                      request,
                    });

                    // A key save says its own result.
                    if (!("apiKey" in request)) {
                      toast(t("admin.provider.updated"));
                    }

                    onFormError(null);
                  }}
                />
              ))}
            </TableBody>
          </Table>
        </section>
      ) : (
        <Card className="w-full shadow-none">
          <CardHeader className="border-border border-b px-4 py-3">
            <CardTitle className="min-w-0 font-semibold text-sm leading-snug tracking-normal">
              {t("admin.provider.connectedProviders")}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="flex items-start gap-3 border-border border-b px-4 py-3">
              <Alert02Icon
                aria-hidden="true"
                className="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-200"
              />
              <div className="min-w-0 space-y-0.5">
                <p className="font-medium text-amber-900 text-sm dark:text-amber-100">
                  {t("admin.provider.noneConnected")}
                </p>
                <p className="text-amber-800 text-xs dark:text-amber-200/90">
                  {t("admin.provider.chatOffline")}
                </p>
              </div>
            </div>
            <div className="px-4 py-4">
              <ProviderSetupForm
                onSuccess={() => {
                  toast(t("admin.provider.added"));
                  onFormError(null);
                }}
              />
            </div>
          </CardContent>
        </Card>
      )}

      {displayError ? (
        <p className="text-destructive text-sm" role="alert">
          {displayError}
        </p>
      ) : null}

      <AddProviderDialog
        key={addFormKey}
        onAdded={(providerId) => {
          setAddedProviderId(providerId);
          toast(t("admin.provider.added"));
          onFormError(null);
        }}
        onClosed={() => setAddFormKey((key) => key + 1)}
        onOpenChange={setAddOpen}
        open={addOpen}
      />
    </>
  );
}

function ProviderSettingsSkeleton() {
  return (
    <Card aria-hidden="true" className="w-full animate-pulse shadow-none">
      <CardContent className="space-y-5 p-4">
        <div className="space-y-2">
          <div className="h-4 w-32 rounded bg-muted" />
          <div className="h-4 w-48 rounded bg-muted" />
        </div>
        <div className="h-10 max-w-sm rounded-lg bg-muted" />
      </CardContent>
    </Card>
  );
}

function AddProviderDialog({
  open,
  onOpenChange,
  onAdded,
  onClosed,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdded: (providerId: string) => void;
  onClosed: () => void;
}) {
  const form = useProviderSetupForm({
    onSuccess: (result) => {
      onOpenChange(false);
      onAdded(result.provider.id);
    },
  });

  const [confirmingDiscard, setConfirmingDiscard] = useState(false);

  // Escape and Cancel ask first when the user typed something.
  const requestClose = () => {
    if (form.dirty) {
      setConfirmingDiscard(true);

      return;
    }

    onOpenChange(false);
  };

  return (
    // A click outside never closes it.
    <Dialog
      disablePointerDismissal
      onOpenChange={(nextOpen) => {
        if (nextOpen) {
          onOpenChange(true);
        } else {
          requestClose();
        }
      }}
      onOpenChangeComplete={(nextOpen) => {
        if (!nextOpen) {
          onClosed();
        }
      }}
      open={open}
    >
      <DialogContent className="w-[min(96vw,56rem)] scroll-pb-24 grid-cols-[minmax(0,1fr)] sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>{t("admin.provider.addProvider")}</DialogTitle>
        </DialogHeader>
        <ProviderSetupFormBody
          discardPrompt={
            confirmingDiscard
              ? {
                  onDiscard: () => onOpenChange(false),
                  onKeep: () => setConfirmingDiscard(false),
                }
              : null
          }
          form={form}
          onCancel={requestClose}
          showHeading={false}
          submitLabel={t("admin.provider.addProvider")}
        />
      </DialogContent>
    </Dialog>
  );
}
