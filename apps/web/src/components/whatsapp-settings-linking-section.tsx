import { Button } from "@airin/ui/button";
import { ConfirmDialog } from "@airin/ui/dialog";
import { Spinner } from "@airin/ui/spinner";
import { cn } from "@airin/ui/utils";
import {
  AlertCircleIcon,
  CheckmarkCircle01Icon,
  Copy01Icon,
  QrCodeScanIcon,
  RefreshIcon,
} from "hugeicons-react";
import { QRCodeSVG } from "qrcode.react";
import { type ReactNode, useState } from "react";
import { SettingsRow } from "@/components/integration-settings.shared";
import { type MessageKey, t } from "@/lib/i18n";

function WhatsAppPairingCodeControls({
  copied,
  onCopyPairingCode,
  onRegeneratePairingCode,
  pairingCode,
  regeneratePending,
  savePending,
}: {
  copied: boolean;
  onCopyPairingCode: () => void;
  onRegeneratePairingCode: () => void;
  pairingCode: string | null;
  regeneratePending: boolean;
  savePending: boolean;
}) {
  if (pairingCode) {
    return (
      <div className="flex flex-wrap items-center justify-end gap-2">
        <code className="rounded-md border border-border bg-background px-2.5 py-1 text-sm tracking-widest">
          {pairingCode}
        </code>
        <Button
          onClick={onCopyPairingCode}
          size="sm"
          type="button"
          variant="outline"
        >
          {copied ? (
            <CheckmarkCircle01Icon
              aria-hidden
              className="size-3.5 text-emerald-600 dark:text-emerald-400"
            />
          ) : (
            <Copy01Icon aria-hidden className="size-3.5" />
          )}
          {copied ? t("shell2.tgWa.copied") : t("shell2.tgWa.copy")}
        </Button>
        <Button
          disabled={regeneratePending || savePending}
          onClick={onRegeneratePairingCode}
          size="sm"
          type="button"
          variant="outline"
        >
          {regeneratePending ? (
            <Spinner />
          ) : (
            <>
              <RefreshIcon aria-hidden="true" className="size-3.5" />
              {t("shell2.waLink.newCode")}
            </>
          )}
        </Button>
      </div>
    );
  }

  return (
    <Button
      disabled={regeneratePending || savePending}
      onClick={onRegeneratePairingCode}
      size="sm"
      type="button"
      variant="outline"
    >
      {regeneratePending ? (
        <>
          <Spinner className="size-3" />
          {t("shell2.waLink.generating")}
        </>
      ) : (
        t("shell2.waLink.getPairingCode")
      )}
    </Button>
  );
}

/**
 * The QR scan links the agent's own number. A person who chats from another
 * phone pairs it by sending this code to that number in a private chat.
 */
export function WhatsAppPairPhoneRow({
  copied,
  onCopyPairingCode,
  onRegeneratePairingCode,
  pairingCode,
  regeneratePending,
  savePending,
}: {
  copied: boolean;
  onCopyPairingCode: () => void;
  onRegeneratePairingCode: () => void;
  pairingCode: string | null;
  regeneratePending: boolean;
  savePending: boolean;
}) {
  return (
    <div>
      <SettingsRow
        description={
          pairingCode
            ? t("shell2.waLink.codeDescActive")
            : t("shell2.waLink.codeDescIdle")
        }
        label={t("shell2.waLink.chatFromOwn")}
      >
        <WhatsAppPairingCodeControls
          copied={copied}
          onCopyPairingCode={onCopyPairingCode}
          onRegeneratePairingCode={onRegeneratePairingCode}
          pairingCode={pairingCode}
          regeneratePending={regeneratePending}
          savePending={savePending}
        />
      </SettingsRow>
      {pairingCode ? (
        <ol
          aria-label={t("shell2.waLink.pairStepsLabel")}
          className="list-decimal space-y-1 px-4 pb-3 pl-8 text-muted-foreground text-xs"
        >
          <li>
            {t("shell2.tgWa.open")} <strong>WhatsApp</strong>{" "}
            {t("shell2.waLink.onPhoneYouChatFrom")}
          </li>
          <li>
            {t("shell2.waLink.sendCodeTo")}{" "}
            <strong>{t("shell2.waLink.agentNumber")}</strong>
          </li>
          <li>
            {t("shell2.waLink.waitForReply")}{" "}
            <strong>Linked successfully</strong>
          </li>
        </ol>
      ) : null}
    </div>
  );
}

function WhatsAppReconnectRow({
  onReconnect,
  paired,
  reconnectPending,
  regeneratePending,
  rowClassName,
  savePending,
}: {
  onReconnect: () => void;
  paired: boolean;
  reconnectPending: boolean;
  regeneratePending: boolean;
  rowClassName?: string;
  savePending: boolean;
}) {
  return (
    <SettingsRow
      className={rowClassName}
      description={
        paired
          ? t("shell2.waLink.reconnectDescPaired")
          : t("shell2.waLink.reconnectDescUnpaired")
      }
      label={t("shell2.waLink.reconnect")}
    >
      <Button
        disabled={reconnectPending || savePending || regeneratePending}
        onClick={onReconnect}
        size="sm"
        type="button"
        variant="outline"
      >
        {reconnectPending ? (
          <>
            <Spinner className="size-3" />
            {t("shell2.waLink.resetting")}
          </>
        ) : (
          <>
            <QrCodeScanIcon aria-hidden="true" className="size-3.5" />
            {t("shell2.waLink.scanNewQr")}
          </>
        )}
      </Button>
    </SettingsRow>
  );
}

export function WhatsAppSettingsLinkingSection({
  paired,
  savePending,
  regeneratePending,
  showReconnect,
  reconnectPending,
  onReconnect,
  rowClassName,
}: {
  paired: boolean;
  savePending: boolean;
  regeneratePending: boolean;
  showReconnect: boolean;
  reconnectPending: boolean;
  onReconnect: () => void;
  rowClassName?: string;
}) {
  const [confirmRelink, setConfirmRelink] = useState(false);

  if (!showReconnect) {
    return null;
  }

  return (
    <div className="divide-y divide-border border-border border-t">
      {confirmRelink ? (
        <ConfirmDialog
          confirmLabel={t("shell2.waLink.relink")}
          description={t("shell2.waLink.relinkBody")}
          onClose={() => setConfirmRelink(false)}
          onConfirm={async () => {
            onReconnect();
          }}
          title={t("shell2.waLink.relinkTitle")}
        />
      ) : null}
      <WhatsAppReconnectRow
        onReconnect={() => (paired ? setConfirmRelink(true) : onReconnect())}
        paired={paired}
        reconnectPending={reconnectPending}
        regeneratePending={regeneratePending}
        rowClassName={rowClassName}
        savePending={savePending}
      />
    </div>
  );
}

type WhatsAppLinkView =
  | "error"
  | "idle"
  | "linking"
  | "preparing"
  | "qr"
  | "setup"
  | "start";

const LINK_BADGES: Record<
  WhatsAppLinkView,
  { label: MessageKey; tone: "danger" | "neutral" | "waiting" }
> = {
  error: { label: "shell2.waLink.badgeNotLinked", tone: "danger" },
  idle: { label: "shell2.waLink.badgeNotLinked", tone: "neutral" },
  linking: { label: "shell2.waLink.badgeLinking", tone: "waiting" },
  preparing: { label: "shell2.waLink.badgeGettingQr", tone: "neutral" },
  qr: { label: "shell2.waLink.badgeWaiting", tone: "waiting" },
  setup: { label: "shell2.waLink.badgeNotSetUp", tone: "neutral" },
  start: { label: "shell2.tgWa.offline", tone: "neutral" },
};

function resolveWhatsAppLinkView({
  awaitingQr,
  configured,
  linkError,
  linkingAfterScan,
  running,
  showQr,
}: {
  awaitingQr: boolean;
  configured: boolean;
  linkError: string | null;
  linkingAfterScan: boolean;
  running: boolean;
  showQr: boolean;
}): WhatsAppLinkView {
  if (!configured) {
    return "setup";
  }

  if (!running) {
    return "start";
  }

  if (linkError) {
    return "error";
  }

  if (showQr) {
    return "qr";
  }

  if (linkingAfterScan) {
    return "linking";
  }

  if (awaitingQr) {
    return "preparing";
  }

  return "idle";
}

interface WhatsAppLinkOwner {
  agentName: string;
  orgName: string;
}

function WhatsAppLinkBody({
  linkError,
  linkOwner,
  onReconnect,
  qrCode,
  reconnectPending,
  savePending,
  startConnection,
  view,
}: {
  linkError: string | null;
  linkOwner: WhatsAppLinkOwner | null;
  onReconnect: () => void;
  qrCode: string | null;
  reconnectPending: boolean;
  savePending: boolean;
  startConnection: ReactNode;
  view: WhatsAppLinkView;
}) {
  const reconnectIcon = reconnectPending ? (
    <Spinner className="size-3" />
  ) : (
    <QrCodeScanIcon aria-hidden className="size-4" />
  );

  if (view === "start") {
    return startConnection;
  }

  if (view === "setup") {
    return (
      <p className="px-4 py-5 text-muted-foreground text-sm">
        {t("shell2.waLink.connectIntro")}
      </p>
    );
  }

  if (view === "error") {
    return (
      <div className="flex gap-4 px-4 py-5" role="alert">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <AlertCircleIcon aria-hidden className="size-5" />
        </span>
        <div className="min-w-0 space-y-2">
          <h2 className="font-semibold text-base">
            {t("shell2.waLink.couldNotLink")}
          </h2>
          {linkOwner ? (
            <p className="text-pretty text-muted-foreground text-sm">
              <strong className="text-foreground">{linkOwner.agentName}</strong>{" "}
              {t("shell2.waLink.ownerIn")}{" "}
              <strong className="text-foreground">{linkOwner.orgName}</strong>{" "}
              {t("shell2.waLink.ownerAfter", {
                agentName: linkOwner.agentName,
              })}
            </p>
          ) : (
            <p className="text-pretty text-muted-foreground text-sm">
              {linkError} {t("shell2.waLink.scanAgainOther")}
            </p>
          )}
          <Button
            className="mt-2"
            disabled={reconnectPending || savePending}
            onClick={onReconnect}
            type="button"
          >
            {reconnectIcon}
            {t("shell2.waLink.scanOther")}
          </Button>
        </div>
      </div>
    );
  }

  if (view === "qr") {
    return (
      <div className="flex flex-wrap items-center gap-6 px-4 py-5">
        <div className="rounded-xl border border-border bg-white p-3">
          <QRCodeSVG
            size={180}
            title={t("shell2.waLink.qrTitle")}
            value={qrCode!}
          />
        </div>
        <div className="min-w-56 flex-1 basis-56 space-y-3">
          <h2 className="font-semibold text-base">
            {t("shell2.waLink.scanWithPhone")}
          </h2>
          <ol
            aria-label={t("shell2.waLink.stepsLabel")}
            className="list-decimal space-y-1.5 pl-5 text-muted-foreground text-sm"
          >
            <li>
              {t("shell2.tgWa.open")}{" "}
              <strong className="text-foreground">WhatsApp</strong>
            </li>
            <li>
              {t("shell2.waLink.goTo")}{" "}
              <strong className="text-foreground">
                {t("shell2.waLink.linkedDevicesPath")}
              </strong>
            </li>
            <li>
              {t("shell2.waLink.tap")}{" "}
              <strong className="text-foreground">
                {t("shell2.waLink.linkADevice")}
              </strong>{" "}
              {t("shell2.waLink.scanAndCode")}
            </li>
          </ol>
        </div>
      </div>
    );
  }

  if (view === "idle") {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-5">
        <p className="text-muted-foreground text-sm">
          {t("shell2.waLink.noQrYet")}
        </p>
        <Button
          disabled={reconnectPending || savePending}
          onClick={onReconnect}
          type="button"
          variant="outline"
        >
          {reconnectIcon}
          {t("shell2.waLink.getQr")}
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3 px-4 py-5 text-muted-foreground text-sm">
      <Spinner className="size-4" />
      {view === "linking"
        ? t("shell2.waLink.linkingAccount")
        : t("shell2.waLink.gettingQr")}
    </div>
  );
}

export function WhatsAppLinkStatusCard({
  awaitingQr,
  configured,
  footer,
  linkError,
  linkOwner,
  linkingAfterScan,
  onReconnect,
  qrCode,
  reconnectPending,
  running,
  savePending,
  showQr,
  startConnection,
}: {
  awaitingQr: boolean;
  configured: boolean;
  footer: ReactNode;
  linkError: string | null;
  linkOwner: WhatsAppLinkOwner | null;
  linkingAfterScan: boolean;
  onReconnect: () => void;
  qrCode: string | null;
  reconnectPending: boolean;
  running: boolean;
  savePending: boolean;
  showQr: boolean;
  startConnection: ReactNode;
}) {
  const view = resolveWhatsAppLinkView({
    awaitingQr,
    configured,
    linkError,
    linkingAfterScan,
    running,
    showQr,
  });

  const badge = LINK_BADGES[view];

  return (
    <section
      aria-label={t("shell2.waLink.linkStatusLabel")}
      className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card"
    >
      <div className="flex items-center justify-between gap-3 bg-muted/40 px-4 py-3">
        <span className="font-medium text-sm">
          {t("shell2.waLink.linkStatus")}
        </span>
        <span
          className={cn(
            "rounded-full px-2.5 py-0.5 font-medium text-xs",
            badge.tone === "danger" && "bg-destructive/10 text-destructive",
            badge.tone === "waiting" &&
              "bg-amber-500/10 text-amber-800 dark:text-amber-200",
            badge.tone === "neutral" && "bg-muted text-muted-foreground"
          )}
        >
          {t(badge.label)}
        </span>
      </div>
      <WhatsAppLinkBody
        linkError={linkError}
        linkOwner={linkOwner}
        onReconnect={onReconnect}
        qrCode={qrCode}
        reconnectPending={reconnectPending}
        savePending={savePending}
        startConnection={startConnection}
        view={view}
      />
      {footer}
    </section>
  );
}
