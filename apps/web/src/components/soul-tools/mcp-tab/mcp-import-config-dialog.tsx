import { Button } from "@airin/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@airin/ui/dialog";
import { Textarea } from "@airin/ui/textarea";
import { t } from "@/lib/i18n";

export function McpImportConfigDialog({
  open,
  importDraft,
  importError,
  formDisabled,
  onOpenChange,
  onImportDraftChange,
  onApply,
}: {
  open: boolean;
  importDraft: string;
  importError: string | null;
  formDisabled: boolean;
  onOpenChange: (open: boolean) => void;
  onImportDraftChange: (value: string) => void;
  onApply: () => void;
}) {
  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="gap-5 p-6 sm:max-w-lg">
        <DialogHeader className="gap-2">
          <DialogTitle>{t("soul.mcp.import.title")}</DialogTitle>
          <DialogDescription>
            {t("soul.mcp.import.description")}
          </DialogDescription>
        </DialogHeader>

        <Textarea
          autoFocus
          className="min-h-48 font-mono text-sm"
          disabled={formDisabled}
          onChange={(event) => onImportDraftChange(event.target.value)}
          placeholder={`{
  "mcpServers": {
    "my-server": {
      "command": "npx",
      "args": ["-y", "some-mcp-package"]
    }
  }
}`}
          rows={10}
          value={importDraft}
        />

        {importError ? (
          <p
            className="rounded-md bg-destructive/10 px-3 py-2.5 text-destructive text-sm"
            role="alert"
          >
            {importError}
          </p>
        ) : null}

        <DialogFooter className="gap-3 border-t-0 bg-transparent p-0 sm:justify-end">
          <Button
            onClick={() => onOpenChange(false)}
            type="button"
            variant="outline"
          >
            {t("soul.mcp.common.cancel")}
          </Button>
          <Button
            disabled={formDisabled || !importDraft.trim()}
            onClick={onApply}
            type="button"
          >
            {t("soul.mcp.import.apply")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
