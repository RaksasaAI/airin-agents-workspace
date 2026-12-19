"use client";

import { Button } from "@airin/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@airin/ui/dialog";
import { Cancel01Icon } from "hugeicons-react";
import { useState } from "react";
import type { LinkSafetyModalProps } from "streamdown";
import { t } from "@/lib/i18n";
import { splitExternalUrl } from "./external-link-safety.shared";

const LEARN_MORE_HREF =
  "https://www.cisa.gov/secure-our-world/recognize-and-report-phishing";

export function ExternalLinkSafetyModal(props: LinkSafetyModalProps) {
  return <ExternalLinkSafetyModalContent key={props.url} {...props} />;
}

function ExternalLinkSafetyModalContent({
  url,
  isOpen,
  onClose,
  onConfirm,
}: LinkSafetyModalProps) {
  const [copied, setCopied] = useState(false);
  const { prefix, host, suffix } = splitExternalUrl(url);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be unavailable in some contexts.
    }
  }

  function handleClose() {
    setCopied(false);
    onClose();
  }

  function handleConfirm() {
    onConfirm();
    handleClose();
  }

  return (
    <Dialog
      onOpenChange={(open) => {
        if (!open) {
          handleClose();
        }
      }}
      open={isOpen}
    >
      <DialogContent
        className="flex w-full max-w-md flex-col gap-3 rounded-3xl border bg-background p-6 shadow-lg sm:max-w-md"
        data-streamdown="link-safety-modal"
        showCloseButton={false}
      >
        <div className="flex items-center justify-between gap-3">
          <DialogTitle className="m-0 font-semibold text-foreground text-lg leading-none">
            {t("chat.linkSafety.title")}
          </DialogTitle>
          <button
            className="-m-1.5 flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            onClick={handleClose}
            title={t("chat.linkSafety.close")}
            type="button"
          >
            <Cancel01Icon className="size-4" />
            <span className="sr-only">{t("chat.linkSafety.close")}</span>
          </button>
        </div>

        <div className="flex flex-col gap-2 py-4">
          <DialogDescription className="m-0 text-muted-foreground text-sm leading-snug">
            {t("chat.linkSafety.verify")}{" "}
            <a
              className="underline underline-offset-2 hover:text-foreground"
              href={LEARN_MORE_HREF}
              rel="noreferrer"
              target="_blank"
            >
              {t("chat.linkSafety.learnMore")}
            </a>
          </DialogDescription>

          <p className="m-0 break-all pt-2 text-sm leading-snug">
            <span className="text-muted-foreground">{prefix}</span>
            <span className="font-semibold text-foreground">{host}</span>
            <span className="text-muted-foreground">{suffix}</span>
          </p>
        </div>

        <div className="flex items-center justify-end gap-2">
          <Button
            className="h-9 rounded-full border px-4 leading-none"
            onClick={() => void handleCopy()}
            type="button"
            variant="outline"
          >
            {copied
              ? t("chat.linkSafety.copied")
              : t("chat.linkSafety.copyLink")}
          </Button>
          <Button
            className="h-9 rounded-full px-4 leading-none"
            onClick={handleConfirm}
            type="button"
          >
            {t("chat.linkSafety.openLink")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
