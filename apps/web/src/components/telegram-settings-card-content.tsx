import { Button } from "@airin/ui/button";
import { Card, CardContent } from "@airin/ui/card";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@airin/ui/input-group";
import { Spinner } from "@airin/ui/spinner";
import { cn } from "@airin/ui/utils";
import { Copy01Icon, RefreshIcon } from "hugeicons-react";
import { type ReactNode, useState } from "react";
import {
  ChannelConnectionStep,
  ChannelSettings,
  ChannelSetupChecklist,
  IntegrationSettingsFooter,
  SettingsRow,
} from "@/components/integration-settings.shared";
import { TelegramQrSetup } from "@/components/telegram-qr-setup";
import {
  BotFatherLink,
  TelegramBotTokenRow,
  TelegramSetupHelp,
} from "@/components/telegram-settings-help";
import { WorkerActionBar } from "@/components/WorkerActionBar";
import {
  useResolveTelegramAccessRequest,
  useTelegramAccessRequests,
} from "@/hooks/use-app-queries";
import { formatError } from "@/lib/client";
import { t } from "@/lib/i18n";

function pairingCodeDescription(
  pairingCode: string | null,
  isPaired: boolean
): string {
  if (pairingCode) {
    return t("shell2.tgContent.codeDescActive");
  }

  if (isPaired) {
    return t("shell2.tgContent.codeDescMake");
  }

  return t("shell2.tgContent.codeDescMake");
}

function pairingRowLabel(pairingCode: string | null, isPaired: boolean) {
  return isPaired || pairingCode
    ? t("shell2.tgContent.addWithCode")
    : t("shell2.tgContent.linkTelegram");
}

function TelegramPairingCodeControls({
  isPaired,
  onCopyHandshakeCode,
  onRegenerateHandshake,
  pairingCode,
  regeneratePending,
  savePending,
}: {
  isPaired: boolean;
  onCopyHandshakeCode: () => void;
  onRegenerateHandshake: () => void;
  pairingCode: string | null;
  regeneratePending: boolean;
  savePending: boolean;
}) {
  if (pairingCode) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <code className="rounded-md border border-border bg-background px-2.5 py-1 text-sm tracking-widest">
          {pairingCode}
        </code>
        <Button
          onClick={onCopyHandshakeCode}
          size="sm"
          type="button"
          variant="outline"
        >
          <Copy01Icon className="size-4" />
          {t("shell2.tgWa.copy")}
        </Button>
        <Button
          disabled={regeneratePending || savePending}
          onClick={onRegenerateHandshake}
          size="sm"
          type="button"
          variant="outline"
        >
          {regeneratePending ? (
            <Spinner />
          ) : (
            <>
              <RefreshIcon aria-hidden="true" className="size-3.5" />
              {t("shell2.tgContent.makeNewCode")}
            </>
          )}
        </Button>
      </div>
    );
  }

  if (isPaired) {
    return (
      <Button
        disabled={regeneratePending || savePending}
        onClick={onRegenerateHandshake}
        size="sm"
        type="button"
        variant="outline"
      >
        {regeneratePending ? <Spinner /> : t("shell2.tgContent.makeCode")}
      </Button>
    );
  }

  return (
    <Button
      disabled={regeneratePending || savePending}
      onClick={onRegenerateHandshake}
      size="sm"
      type="button"
    >
      {regeneratePending ? (
        <>
          <Spinner className="size-3" />
          {t("shell2.tgContent.makingCode")}
        </>
      ) : (
        t("shell2.tgContent.makeCode")
      )}
    </Button>
  );
}

function formatUptime(seconds: number | null | undefined): string {
  if (!seconds) {
    return t("shell2.tgContent.justStarted");
  }

  const minutes = Math.floor(seconds / 60);

  if (minutes < 60) {
    return t("shell2.tgContent.runningMin", { count: Math.max(minutes, 1) });
  }

  const hours = Math.floor(minutes / 60);

  if (hours < 48) {
    return t(
      hours === 1
        ? "shell2.tgContent.runningHourOne"
        : "shell2.tgContent.runningHourOther",
      { count: hours }
    );
  }

  return t("shell2.tgContent.runningDays", {
    count: Math.floor(hours / 24),
  });
}

function TelegramInviteLink() {
  const { data } = useTelegramAccessRequests();
  const [copied, setCopied] = useState(false);
  const link = data?.botUsername ? `https://t.me/${data.botUsername}` : null;

  if (!link) {
    return null;
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link ?? "");
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="space-y-3 p-4">
      <h3 className="font-medium text-sm">
        {t("shell2.tgContent.inviteSomeone")}
      </h3>
      <InputGroup>
        <InputGroupInput
          aria-label={t("shell2.tgContent.botLink")}
          className="font-mono text-sm"
          readOnly
          value={link}
        />
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            onClick={() => void copyLink()}
            size="sm"
            type="button"
            variant="ghost"
          >
            <Copy01Icon aria-hidden />
            {copied ? t("shell2.tgWa.copied") : t("shell2.tgContent.copyLink")}
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
    </div>
  );
}

function TelegramAccessRequests() {
  const { data } = useTelegramAccessRequests();
  const resolve = useResolveTelegramAccessRequest();
  const requests = data?.requests ?? [];

  if (requests.length === 0) {
    return null;
  }

  return (
    <div className="divide-y divide-border">
      <h3 className="px-4 py-3 font-medium text-sm">
        {t("shell2.tgContent.askingAccess")}
      </h3>
      {requests.map((request) => (
        <div
          className="flex items-center justify-between gap-3 px-4 py-3"
          key={request.userId}
        >
          <div className="min-w-0">
            <div className="truncate text-sm">
              {request.username ? `@${request.username}` : request.userId}
            </div>
            {request.username ? (
              <div className="text-muted-foreground text-xs">
                {request.userId}
              </div>
            ) : null}
          </div>
          <div className="flex shrink-0 gap-2">
            <Button
              disabled={resolve.isPending}
              onClick={() =>
                resolve.mutate({ decision: "deny", userId: request.userId })
              }
              size="sm"
              type="button"
              variant="outline"
            >
              {t("shell2.tgContent.decline")}
            </Button>
            <Button
              disabled={resolve.isPending}
              onClick={() =>
                resolve.mutate({
                  decision: "approve",
                  userId: request.userId,
                })
              }
              size="sm"
              type="button"
            >
              {t("shell2.tgContent.allow")}
            </Button>
          </div>
        </div>
      ))}
      {resolve.error ? (
        <p className="px-4 py-3 text-destructive text-xs" role="alert">
          {formatError(resolve.error)}
        </p>
      ) : null}
    </div>
  );
}

function TelegramConnectionStatus({
  running,
  uptimeSeconds,
  children,
}: {
  running: boolean;
  uptimeSeconds: number | null | undefined;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-5 py-4",
        running ? "border-border bg-card" : "border-amber-500/30 bg-amber-500/5"
      )}
    >
      <div className="flex items-center gap-3">
        <span
          aria-hidden
          className={cn(
            "size-2.5 rounded-full",
            running ? "bg-emerald-600" : "bg-amber-500"
          )}
        />
        <div>
          <p className="font-semibold text-sm">
            {running ? t("shell2.tgWa.connected") : t("shell2.tgWa.offline")}
          </p>
          <p className="text-muted-foreground text-xs">
            {running
              ? formatUptime(uptimeSeconds)
              : t("shell2.tgContent.notAnswered")}
          </p>
        </div>
      </div>
      {children}
    </div>
  );
}

function TelegramSetupSteps({
  step,
  profileId,
  running,
  managed,
  savePending,
  workerActions,
  tokenEditor,
  footer,
  pairing,
}: {
  step: number;
  profileId: string;
  running: boolean;
  managed: boolean;
  savePending: boolean;
  workerActions: ReactNode;
  tokenEditor: ReactNode;
  footer: ReactNode;
  pairing: ReactNode;
}) {
  return (
    <ChannelSetupChecklist
      label={t("shell2.tgContent.stepsLabel")}
      step={step}
      steps={[
        t("shell2.tgContent.stepAddBot"),
        t("shell2.tgContent.stepStart"),
        t("shell2.tgContent.stepLink"),
      ]}
    >
      {step === 0 ? (
        <div className="grid gap-4 px-4 pb-3 md:grid-cols-2">
          <div className="min-w-0 rounded-xl border border-primary/20 bg-primary/5">
            <TelegramQrSetup profileId={profileId} running={running} />
          </div>
          <div className="flex min-w-0 flex-col justify-between rounded-xl border border-border">
            {tokenEditor}
            {footer}
          </div>
        </div>
      ) : null}
      {step === 1 ? (
        <ChannelConnectionStep
          managed={managed}
          platform="telegram"
          running={running}
          starting={savePending}
        >
          {workerActions}
          {tokenEditor}
        </ChannelConnectionStep>
      ) : null}
      {step === 2 ? (
        <>
          <TelegramAccessRequests />
          {pairing}
        </>
      ) : null}
      {step === 0 ? null : footer}
    </ChannelSetupChecklist>
  );
}

export type TelegramSettingsCardView = {
  embedded: boolean;
  configured: boolean;
  hasLinkedUsers: boolean;
  running: boolean;
  showBotToken: boolean;
  savePending: boolean;
  isPaired: boolean;
  regeneratePending: boolean;
  canSave: boolean;
};

export function TelegramSettingsCardContent({
  view,
  settings,
  botToken,
  onBotTokenChange,
  onBotTokenPaste,
  onToggleShowBotToken,
  pairingCode,
  onCopyHandshakeCode,
  onRegenerateHandshake,
  allowedUsersPanel,
  profileId,
  worker,
  statusLine,
  formError,
  loadError,
  submitLabel,
  onSave,
}: {
  settings: { botTokenMasked?: string | null } | null | undefined;
  botToken: string;
  onBotTokenChange: (value: string) => void;
  onBotTokenPaste: (value: string) => void;
  onToggleShowBotToken: () => void;
  view: TelegramSettingsCardView;
  pairingCode: string | null;
  onCopyHandshakeCode: () => void;
  onRegenerateHandshake: () => void;
  allowedUsersPanel: ReactNode;
  profileId: string;
  worker:
    | {
        process?: {
          error?: string;
          managed?: boolean;
          uptimeSeconds?: number | null;
        };
      }
    | null
    | undefined;
  statusLine: string | null;
  formError: string | null;
  loadError: unknown;
  submitLabel: string;
  onSave: () => void;
}) {
  const {
    canSave,
    configured,
    hasLinkedUsers,
    isPaired,
    regeneratePending,
    running,
    savePending,
    showBotToken,
  } = view;

  const paneItemClass = "px-4 py-3";
  const [replacingToken, setReplacingToken] = useState(false);
  const pairingLabel = pairingRowLabel(pairingCode, isPaired);

  let step = 0;

  if (configured) {
    step = 1;
  }

  if (configured && running) {
    step = hasLinkedUsers ? 3 : 2;
  }

  const workerActions = (
    <WorkerActionBar
      compact
      pm2Error={worker?.process?.error}
      pm2Managed={worker?.process?.managed === true}
      running={running}
      workerName="telegram"
    />
  );

  const tokenEditor = (
    <TelegramBotTokenRow
      botToken={botToken}
      configured={configured}
      onBotTokenChange={onBotTokenChange}
      onBotTokenPaste={onBotTokenPaste}
      onToggleShowBotToken={onToggleShowBotToken}
      paneItemClass={paneItemClass}
      savePending={savePending}
      settings={settings}
      showBotToken={showBotToken}
    />
  );

  const pairingRow = (
    <>
      <SettingsRow
        description={pairingCodeDescription(pairingCode, isPaired)}
        label={pairingLabel}
        layout={pairingCode || !isPaired ? "stacked" : "inline"}
      >
        <TelegramPairingCodeControls
          isPaired={isPaired}
          onCopyHandshakeCode={onCopyHandshakeCode}
          onRegenerateHandshake={onRegenerateHandshake}
          pairingCode={pairingCode}
          regeneratePending={regeneratePending}
          savePending={savePending}
        />
        {pairingCode ? (
          <p className="mt-3 text-muted-foreground text-xs">
            {t("shell2.tgContent.groupNoteBefore")} <BotFatherLink />
            {t("shell2.tgContent.groupNoteAfter")}
          </p>
        ) : null}
      </SettingsRow>
    </>
  );

  const pairing = (
    <>
      {pairingRow}
      <TelegramSetupHelp />
    </>
  );

  const footer = (
    <IntegrationSettingsFooter
      canSave={canSave}
      className={paneItemClass}
      formError={formError}
      loadError={loadError}
      onSave={onSave}
      savePending={savePending}
      showSave={canSave || savePending || !configured}
      statusLine={statusLine}
      submitLabel={configured ? submitLabel : t("shell2.tgContent.continue")}
    />
  );

  if (step < 3) {
    return (
      <TelegramSetupSteps
        footer={footer}
        managed={worker?.process?.managed === true}
        pairing={pairing}
        profileId={profileId}
        running={running}
        savePending={savePending}
        step={step}
        tokenEditor={tokenEditor}
        workerActions={workerActions}
      />
    );
  }

  return (
    <div className="space-y-4">
      <TelegramConnectionStatus
        running={running}
        uptimeSeconds={worker?.process?.uptimeSeconds}
      >
        {workerActions}
      </TelegramConnectionStatus>
      <Card className="w-full overflow-hidden shadow-none">
        <CardContent className="divide-y divide-border p-0">
          <TelegramInviteLink />
          <TelegramAccessRequests />
          {allowedUsersPanel}
        </CardContent>
      </Card>
      <ChannelSettings>
        <SettingsRow label={t("shell2.tgContent.botKey")}>
          <div className="flex items-center gap-3">
            <code className="text-muted-foreground text-xs">
              {settings?.botTokenMasked ?? t("settings.saved")}
            </code>
            <Button
              onClick={() => {
                if (replacingToken) {
                  onBotTokenChange("");
                }

                setReplacingToken(!replacingToken);
              }}
              size="sm"
              type="button"
              variant="outline"
            >
              {replacingToken
                ? t("shell2.tgWa.cancel")
                : t("shell2.tgContent.change")}
            </Button>
          </div>
        </SettingsRow>
        {replacingToken ? tokenEditor : null}
        {pairingRow}
      </ChannelSettings>
      {footer}
    </div>
  );
}
