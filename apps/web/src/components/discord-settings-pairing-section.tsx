import { Button } from "@airin/ui/button";
import { Spinner } from "@airin/ui/spinner";
import {
  CheckmarkCircle01Icon,
  Copy01Icon,
  RefreshIcon,
} from "hugeicons-react";
import { DiscordPairingGuide } from "@/components/discord-settings-card.shared";
import { SettingsRow } from "@/components/integration-settings.shared";
import { t } from "@/lib/i18n";

function pairingCodeDescription(
  pairingCode: string | null,
  isPaired: boolean
): string {
  if (pairingCode) {
    if (isPaired) {
      return t("shell.discordPairing.descLinkAnother");
    }

    return t("shell.discordPairing.descFinish");
  }

  if (isPaired) {
    return t("shell.discordPairing.descLinked");
  }

  return t("shell.discordPairing.descGenerate");
}

function DiscordPairingCodeControls({
  copied,
  isPaired,
  onCopyHandshakeCode,
  onRegenerateHandshake,
  pairingCode,
  regeneratePending,
  savePending,
}: {
  copied: boolean;
  isPaired: boolean;
  onCopyHandshakeCode: () => void;
  onRegenerateHandshake: () => void;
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
          className="min-w-[5.25rem] justify-center"
          onClick={onCopyHandshakeCode}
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
          {copied ? t("shell.common.copied") : t("shell.common.copy")}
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
              {t("shell.discordPairing.newCode")}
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
        {regeneratePending ? (
          <Spinner />
        ) : (
          <>
            <RefreshIcon aria-hidden="true" className="size-3.5" />
            {t("shell.discordPairing.newCode")}
          </>
        )}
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
          {t("shell.common.generating")}
        </>
      ) : (
        t("shell.discordPairing.generateCode")
      )}
    </Button>
  );
}

function DiscordLinkAccount({
  inviteUrl,
  pairingCode,
  copied,
  regeneratePending,
  savePending,
  onCopyHandshakeCode,
  onRegenerateHandshake,
}: {
  inviteUrl: string | null;
  pairingCode: string | null;
  copied: boolean;
  regeneratePending: boolean;
  savePending: boolean;
  onCopyHandshakeCode: () => void;
  onRegenerateHandshake: () => void;
}) {
  return (
    <div className="space-y-4">
      <p className="text-muted-foreground text-sm">
        {t("shell.discordPairing.sendPrivate")}
      </p>
      {inviteUrl ? (
        <a
          className="block text-primary text-sm underline"
          href={inviteUrl}
          rel="noreferrer"
          target="_blank"
        >
          {t("shell.discordPairing.inviteToServer")}
        </a>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        {pairingCode ? (
          <code className="rounded-lg bg-muted px-3 py-2 text-lg tracking-widest">
            {pairingCode}
          </code>
        ) : null}
        <Button
          disabled={regeneratePending || savePending}
          onClick={pairingCode ? onCopyHandshakeCode : onRegenerateHandshake}
          size="sm"
        >
          {pairingCode
            ? copied
              ? t("shell.common.copied")
              : t("shell.discordPairing.copyCode")
            : regeneratePending
              ? t("shell.common.generating")
              : t("shell.discordPairing.getLinkingCode")}
        </Button>
      </div>
      <details>
        <summary className="cursor-pointer text-muted-foreground text-sm">
          {t("shell.discordPairing.needHelp")}
        </summary>
        <div className="pt-3">
          <DiscordPairingGuide compact inviteUrl={inviteUrl} />
        </div>
      </details>
    </div>
  );
}

export function DiscordSettingsPairingSection({
  isPaired,
  pairingCode,
  copied,
  savePending,
  regeneratePending,
  inviteUrl,
  onCopyHandshakeCode,
  onRegenerateHandshake,
  rowClassName,
  compact = false,
  guided = false,
}: {
  isPaired: boolean;
  pairingCode: string | null;
  copied: boolean;
  savePending: boolean;
  regeneratePending: boolean;
  inviteUrl: string | null;
  onCopyHandshakeCode: () => void;
  onRegenerateHandshake: () => void;
  rowClassName?: string;
  compact?: boolean;
  guided?: boolean;
}) {
  if (guided) {
    return (
      <DiscordLinkAccount
        copied={copied}
        inviteUrl={inviteUrl}
        onCopyHandshakeCode={onCopyHandshakeCode}
        onRegenerateHandshake={onRegenerateHandshake}
        pairingCode={pairingCode}
        regeneratePending={regeneratePending}
        savePending={savePending}
      />
    );
  }

  return (
    <div className="divide-y divide-border">
      <SettingsRow
        className={rowClassName}
        description={pairingCodeDescription(pairingCode, isPaired)}
        label={t("shell.discordPairing.linkWithCode")}
      >
        <DiscordPairingCodeControls
          copied={copied}
          isPaired={isPaired}
          onCopyHandshakeCode={onCopyHandshakeCode}
          onRegenerateHandshake={onRegenerateHandshake}
          pairingCode={pairingCode}
          regeneratePending={regeneratePending}
          savePending={savePending}
        />
      </SettingsRow>

      {pairingCode ? (
        <DiscordPairingGuide compact={compact} inviteUrl={inviteUrl} />
      ) : null}
    </div>
  );
}
