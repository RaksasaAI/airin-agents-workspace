import { Button } from "@airin/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@airin/ui/dialog";
import { Spinner } from "@airin/ui/spinner";
import { t } from "@/lib/i18n";

export function RemoveSkillFromProfileDialog({
  open,
  skillName,
  busy,
  onOpenChange,
  onConfirm,
}: {
  open: boolean;
  skillName: string;
  busy: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      {open ? (
        <DialogContent className="gap-6 p-6 sm:max-w-md">
          <DialogHeader className="gap-3">
            <DialogTitle>{t("shell2.skillRemove.title")}</DialogTitle>
            <DialogDescription>
              {t("shell2.skillRemove.body", { name: skillName })}
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="gap-3 border-t-0 bg-transparent p-0 pt-2 pb-2 sm:justify-end">
            <Button
              disabled={busy}
              onClick={() => onOpenChange(false)}
              type="button"
              variant="outline"
            >
              {t("shell2.skill.cancel")}
            </Button>
            <Button
              disabled={busy}
              onClick={onConfirm}
              type="button"
              variant="destructive"
            >
              {busy ? <Spinner className="size-4" /> : t("shell2.skill.delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      ) : null}
    </Dialog>
  );
}
