import { Button } from "@airin/ui/button";
import {
  ConfirmDialog,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@airin/ui/dialog";
import { Input } from "@airin/ui/input";
import { Spinner } from "@airin/ui/spinner";
import { cn } from "@airin/ui/utils";
import { CheckmarkCircle01Icon, Copy01Icon } from "hugeicons-react";
import { useState } from "react";
import type { PublishIntent } from "@/components/chat/use-artifact-share-controls";
import { t } from "@/lib/i18n";

type ArtifactSharePublishDialogProps = {
  open: boolean;
  artifactPath: string;
  publishIntent: PublishIntent;
  publishedUrl: string | null;
  publishWarning: string | null;
  publishDialogSucceeded: boolean;
  isShared: boolean;
  copied: boolean;
  publishPending: boolean;
  revokePending: boolean;
  onOpenChange: (open: boolean) => void;
  onClose: () => void;
  onCopyLink: (url: string) => void;
  onRefreshFromDialog: () => void;
  onRevoke: () => Promise<void>;
  onRotateLink: () => void;
  onConfirmPublish: () => void;
};

export function ArtifactSharePublishDialog({
  open,
  artifactPath,
  publishIntent,
  publishedUrl,
  publishWarning,
  publishDialogSucceeded,
  isShared,
  copied,
  publishPending,
  revokePending,
  onOpenChange,
  onClose,
  onCopyLink,
  onRefreshFromDialog,
  onRevoke,
  onRotateLink,
  onConfirmPublish,
}: ArtifactSharePublishDialogProps) {
  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent>
        {publishDialogSucceeded ? (
          <ArtifactShareSuccessView
            copied={copied}
            isShared={isShared}
            onClose={onClose}
            onCopyLink={onCopyLink}
            onRefreshFromDialog={onRefreshFromDialog}
            onRevoke={onRevoke}
            publishedUrl={publishedUrl}
            publishIntent={publishIntent}
            publishWarning={publishWarning}
            revokePending={revokePending}
          />
        ) : publishIntent === "recover" ? (
          <ArtifactShareRecoverView
            onClose={onClose}
            onRotateLink={onRotateLink}
            publishPending={publishPending}
            revokePending={revokePending}
          />
        ) : (
          <ArtifactShareConfirmView
            artifactPath={artifactPath}
            onClose={onClose}
            onConfirmPublish={onConfirmPublish}
            publishIntent={publishIntent}
            publishPending={publishPending}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function ArtifactShareSuccessView({
  publishIntent,
  publishedUrl,
  publishWarning,
  isShared,
  copied,
  revokePending,
  onCopyLink,
  onRefreshFromDialog,
  onRevoke,
  onClose,
}: {
  publishIntent: PublishIntent;
  publishedUrl: string | null;
  publishWarning: string | null;
  isShared: boolean;
  copied: boolean;
  revokePending: boolean;
  onCopyLink: (url: string) => void;
  onRefreshFromDialog: () => void;
  onRevoke: () => Promise<void>;
  onClose: () => void;
}) {
  const [revokeOpen, setRevokeOpen] = useState(false);

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {publishIntent === "view"
            ? t("chat.share.linkTitle")
            : publishIntent === "refresh"
              ? t("chat.share.snapshotUpdated")
              : t("chat.share.published")}
        </DialogTitle>
        <DialogDescription>{t("chat.share.anyoneCanView")}</DialogDescription>
      </DialogHeader>
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <Input
            aria-label={t("chat.share.linkInput")}
            className="font-mono text-xs"
            onFocus={(event) => event.currentTarget.select()}
            readOnly
            value={publishedUrl ?? ""}
          />
          <Button
            aria-label={t("chat.share.copyLink")}
            onClick={() => publishedUrl && void onCopyLink(publishedUrl)}
            size="icon-sm"
            type="button"
            variant="outline"
          >
            {copied ? (
              <CheckmarkCircle01Icon aria-hidden className="size-3.5" />
            ) : (
              <Copy01Icon aria-hidden className="size-3.5" />
            )}
          </Button>
        </div>
        {publishWarning ? (
          <p className="text-muted-foreground text-xs">{publishWarning}</p>
        ) : null}
      </div>
      <DialogFooter className={cn(isShared && "sm:justify-between")}>
        {isShared ? (
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={onRefreshFromDialog}
              type="button"
              variant="outline"
            >
              {t("chat.share.updateSnapshot")}
            </Button>
            <Button
              disabled={revokePending}
              onClick={() => setRevokeOpen(true)}
              type="button"
              variant="destructive"
            >
              {revokePending ? <Spinner className="size-4" /> : null}
              {t("chat.share.revoke")}
            </Button>
          </div>
        ) : null}
        <Button onClick={onClose} type="button">
          {t("chat.share.done")}
        </Button>
      </DialogFooter>
      {revokeOpen ? (
        <ConfirmDialog
          confirmLabel={t("chat.share.revoke")}
          description={t("chat.share.revokeDescription")}
          onClose={() => setRevokeOpen(false)}
          onConfirm={onRevoke}
          title={t("chat.share.revokeTitle")}
        />
      ) : null}
    </>
  );
}

function ArtifactShareRecoverView({
  publishPending,
  revokePending,
  onClose,
  onRotateLink,
}: {
  publishPending: boolean;
  revokePending: boolean;
  onClose: () => void;
  onRotateLink: () => void;
}) {
  return (
    <>
      <DialogHeader>
        <DialogTitle>{t("chat.share.notSavedTitle")}</DialogTitle>
        <DialogDescription>{t("chat.share.notSavedBody")}</DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button onClick={onClose} type="button" variant="outline">
          {t("chat.share.cancel")}
        </Button>
        <Button
          disabled={publishPending || revokePending}
          onClick={() => void onRotateLink()}
          type="button"
        >
          {publishPending || revokePending ? (
            <Spinner className="size-4" />
          ) : null}
          {t("chat.share.rotateLink")}
        </Button>
      </DialogFooter>
    </>
  );
}

function ArtifactShareConfirmView({
  artifactPath,
  publishIntent,
  publishPending,
  onClose,
  onConfirmPublish,
}: {
  artifactPath: string;
  publishIntent: PublishIntent;
  publishPending: boolean;
  onClose: () => void;
  onConfirmPublish: () => void;
}) {
  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {publishIntent === "refresh"
            ? t("chat.share.confirmUpdateTitle")
            : t("chat.share.confirmPublishTitle")}
        </DialogTitle>
        <DialogDescription className="min-w-0 max-w-full break-words">
          {publishIntent === "refresh" ? (
            <>
              {t("chat.share.refreshBefore")}{" "}
              <span className="break-all font-medium text-foreground">
                {artifactPath}
              </span>
              {t("chat.share.refreshAfter")}
            </>
          ) : (
            <>
              {t("chat.share.publishBefore")}{" "}
              <span className="break-all font-medium text-foreground">
                {artifactPath}
              </span>{" "}
              {t("chat.share.publishAfter")}
            </>
          )}
        </DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button onClick={onClose} type="button" variant="outline">
          {t("chat.share.cancel")}
        </Button>
        <Button
          disabled={publishPending}
          onClick={() => void onConfirmPublish()}
          type="button"
        >
          {publishPending ? <Spinner className="size-4" /> : null}
          {publishIntent === "refresh"
            ? t("chat.share.updateSnapshot")
            : t("chat.share.publish")}
        </Button>
      </DialogFooter>
    </>
  );
}
