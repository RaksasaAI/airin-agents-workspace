import type { ComposioToolkitSummary } from "@airin/core/contract";
import { Button } from "@airin/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@airin/ui/command";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@airin/ui/dialog";
import { cn } from "@airin/ui/utils";
import { Add01Icon } from "hugeicons-react";
import { useState } from "react";
import { t } from "@/lib/i18n";

interface ComposioToolkitAssignPickerProps {
  buttonLabel?: string;
  className?: string;
  disabled?: boolean;
  onAssign: (toolkitId: string) => void | Promise<void>;
  toolkits: ComposioToolkitSummary[];
}

function toolkitStatusLabel(status: ComposioToolkitSummary["status"]): string {
  return status === "enabled"
    ? t("shell.composioPicker.enabledForOrg")
    : t("shell.common.disabled");
}

export function ComposioToolkitAssignPicker({
  toolkits,
  disabled = false,
  buttonLabel = t("shell.composioPicker.assignToolkit"),
  onAssign,
  className,
}: ComposioToolkitAssignPickerProps) {
  const [open, setOpen] = useState(false);

  if (toolkits.length === 0) {
    return null;
  }

  return (
    <>
      <Button
        className={cn("w-full sm:w-auto", className)}
        disabled={disabled}
        onClick={() => setOpen(true)}
        size="sm"
        type="button"
        variant="outline"
      >
        <Add01Icon aria-hidden className="size-4" />
        {buttonLabel}
      </Button>

      <Dialog
        onOpenChange={(nextOpen) => {
          setOpen(nextOpen);
        }}
        open={open}
      >
        <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-md">
          <DialogHeader className="gap-1 border-border border-b px-6 py-4 text-left">
            <DialogTitle>{t("shell.composioPicker.assignTitle")}</DialogTitle>
            <DialogDescription>
              {t("shell.composioPicker.assignHint")}
            </DialogDescription>
          </DialogHeader>

          <Command className="rounded-none bg-transparent">
            <div className="border-border/60 border-b px-2 py-2 [&_[data-slot=command-input-wrapper]]:p-0">
              <CommandInput
                placeholder={t("shell.composioPicker.searchToolkits")}
              />
            </div>
            <CommandList className="max-h-72 p-1">
              <CommandEmpty>
                {t("shell.composioPicker.noToolkits")}
              </CommandEmpty>
              <CommandGroup>
                {toolkits.map((toolkit) => (
                  <CommandItem
                    key={toolkit.id}
                    onSelect={() => {
                      void onAssign(toolkit.id);
                      setOpen(false);
                    }}
                    value={`${toolkit.displayName} ${toolkit.toolkitSlug}`}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-foreground text-sm leading-tight">
                        {toolkit.displayName}
                      </p>
                      <p className="mt-0.5 text-muted-foreground text-xs leading-snug">
                        {toolkitStatusLabel(toolkit.status)}
                        {toolkit.cachedTools.length > 0
                          ? ` · ${
                              toolkit.cachedTools.length === 1
                                ? t("shell.composioPicker.toolOne")
                                : t("shell.composioPicker.toolOther", {
                                    count: toolkit.cachedTools.length,
                                  })
                            }`
                          : ""}
                      </p>
                    </div>
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </DialogContent>
      </Dialog>
    </>
  );
}
