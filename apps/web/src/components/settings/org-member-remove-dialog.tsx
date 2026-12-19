import type { OrgMemberSummary } from "@airin/core/contract";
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

export function OrgMemberRemoveDialog({
  member,
  orgName,
  pending,
  formError,
  onOpenChange,
  onConfirm,
}: {
  member: OrgMemberSummary | null;
  orgName: string;
  pending: boolean;
  formError?: string | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  const displayName =
    member?.name?.trim() ||
    member?.email ||
    t("admin.members.dialog.thisMember");

  return (
    <Dialog
      onOpenChange={(open) => {
        if (!(open || pending)) {
          onOpenChange(false);
        }
      }}
      open={member !== null}
    >
      <DialogContent className="gap-6 p-6 sm:max-w-md">
        <DialogHeader className="gap-3">
          <DialogTitle>{t("admin.members.dialog.removeTitle")}</DialogTitle>
          <DialogDescription>
            {t("admin.members.dialog.removeBody", {
              name: displayName,
              org: orgName,
            })}
          </DialogDescription>
          {member?.name ? (
            <p className="text-muted-foreground text-sm">{member.email}</p>
          ) : null}
        </DialogHeader>

        {formError ? (
          <p className="text-destructive text-sm" role="alert">
            {formError}
          </p>
        ) : null}

        <DialogFooter className="mx-0 mb-0 gap-2 border-0 bg-transparent p-0 sm:flex-row sm:justify-end">
          <Button
            disabled={pending}
            onClick={() => onOpenChange(false)}
            type="button"
            variant="outline"
          >
            {t("admin.common.cancel")}
          </Button>
          <Button
            disabled={pending}
            onClick={onConfirm}
            type="button"
            variant="destructive"
          >
            {pending ? (
              <Spinner className="size-4" />
            ) : (
              t("admin.common.remove")
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
