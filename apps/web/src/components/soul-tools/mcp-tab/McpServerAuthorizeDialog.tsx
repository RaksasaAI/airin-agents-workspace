import { buttonVariants } from "@airin/ui/button-variants";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@airin/ui/dialog";
import { Spinner } from "@airin/ui/spinner";
import { cn } from "@airin/ui/utils";
import { t } from "@/lib/i18n";

/**
 * The link is a plain anchor the operator clicks: a window.open fired after the
 * request that produced this URL is a popup blocker's favourite target, and a
 * blocked popup looks exactly like nothing happening.
 */
export function McpServerAuthorizeDialog({
  open,
  serverName,
  authorizationUrl,
  onOpenChange,
}: {
  open: boolean;
  serverName: string;
  authorizationUrl: string | null;
  onOpenChange: (open: boolean) => void;
}) {
  if (!authorizationUrl) {
    return null;
  }

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="gap-6 p-6 sm:max-w-md">
        <DialogHeader className="gap-3">
          <DialogTitle>
            {t("soul.mcp.auth.title", { name: serverName })}
          </DialogTitle>
          <DialogDescription>
            {t("soul.mcp.auth.body", { host: new URL(authorizationUrl).host })}
          </DialogDescription>
        </DialogHeader>

        <a
          className={cn(buttonVariants({ size: "default" }), "w-full")}
          href={authorizationUrl}
          rel="noreferrer"
          target="_blank"
        >
          {t("soul.mcp.auth.open")}
        </a>

        <p className="flex items-center justify-center gap-2 text-muted-foreground text-sm">
          <Spinner className="size-4" />
          {t("soul.mcp.auth.waiting")}
        </p>

        <DialogFooter className="mx-0 mb-0 gap-2 border-0 bg-transparent p-0 sm:flex-row sm:justify-center">
          <button
            className="text-muted-foreground text-xs underline"
            onClick={() => onOpenChange(false)}
            type="button"
          >
            {t("soul.mcp.auth.later")}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
