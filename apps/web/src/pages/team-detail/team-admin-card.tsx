import { Button } from "@airin/ui/button";
import { Card } from "@airin/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@airin/ui/dialog";
import { Spinner } from "@airin/ui/spinner";
import { ArrowDown01Icon } from "hugeicons-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/context/use-auth";
import { formatError } from "@/lib/client";
import { t } from "@/lib/i18n";
import { PAGE_PATHS } from "@/lib/navigation";
import { canArchiveOrganization } from "@/lib/org-archive";

function DeleteTeamDialog({
  deleting,
  error,
  onConfirm,
  onOpenChange,
  open,
  teamName,
}: {
  deleting: boolean;
  error: string | null;
  onConfirm: () => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  teamName: string;
}) {
  return (
    <Dialog
      onOpenChange={(open) => {
        if (!(open || deleting)) {
          onOpenChange(false);
        }
      }}
      open={open}
    >
      <DialogContent className="gap-6 p-6 sm:max-w-md">
        <DialogHeader className="gap-3">
          <DialogTitle>{t("pages.teamDetail.deleteTitle")}</DialogTitle>
          <DialogDescription>
            {t("pages.teamDetail.deleteBody", { name: teamName })}
          </DialogDescription>
        </DialogHeader>
        {error && (
          <p className="text-destructive text-sm" role="alert">
            {error}
          </p>
        )}
        <DialogFooter className="mx-0 mb-0 gap-2 border-0 bg-transparent p-0 sm:flex-row sm:justify-end">
          <Button
            disabled={deleting}
            onClick={() => onOpenChange(false)}
            type="button"
            variant="outline"
          >
            {t("pages.teamDetail.cancel")}
          </Button>
          <Button
            disabled={deleting}
            onClick={onConfirm}
            type="button"
            variant="destructive"
          >
            {deleting ? (
              <Spinner className="size-4" />
            ) : (
              t("pages.teamDetail.delete")
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function TeamAdminCard({
  team,
}: {
  team: { id: string; name: string; slug: string };
}) {
  const { archiveOrg, user } = useAuth();
  const navigate = useNavigate();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function deleteTeam() {
    setDeleting(true);
    setDeleteError(null);

    try {
      await archiveOrg(team.id);
      setDeleteOpen(false);
      navigate(PAGE_PATHS.organization);
    } catch (cause) {
      setDeleteError(formatError(cause));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <Card className="gap-0 py-0 shadow-none">
        <details className="group">
          <summary className="flex cursor-pointer items-center justify-between gap-3 px-4 py-2.5">
            <span className="font-semibold">
              {t("pages.teamDetail.technicalDetails")}
            </span>
            <span className="flex items-center gap-2 text-muted-foreground text-sm">
              {t("pages.teamDetail.forAdmins")}
              <ArrowDown01Icon
                aria-hidden
                className="size-4 transition-transform group-open:rotate-180"
              />
            </span>
          </summary>
          <dl className="space-y-2 border-border border-t px-4 py-2.5 text-sm">
            <div>
              <dt className="text-muted-foreground">
                {t("pages.teamDetail.teamId")}
              </dt>
              <dd className="break-all font-mono text-xs">{team.id}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">
                {t("pages.teamDetail.slug")}
              </dt>
              <dd className="break-words">{team.slug}</dd>
            </div>
          </dl>
        </details>
        {canArchiveOrganization(user?.isPlatformAdmin === true) && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-border border-t px-4 py-2.5">
            <h3 className="font-semibold">
              {t("pages.teamDetail.deleteTeam")}
            </h3>
            <Button
              onClick={() => {
                setDeleteError(null);
                setDeleteOpen(true);
              }}
              size="sm"
              type="button"
              variant="destructive"
            >
              {t("pages.teamDetail.delete")}
            </Button>
          </div>
        )}
      </Card>
      <DeleteTeamDialog
        deleting={deleting}
        error={deleteError}
        onConfirm={() => void deleteTeam()}
        onOpenChange={setDeleteOpen}
        open={deleteOpen}
        teamName={team.name}
      />
    </>
  );
}
