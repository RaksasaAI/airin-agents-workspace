import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@airin/ui/input-group";
import { ViewIcon, ViewOffIcon } from "hugeicons-react";
import { DiscordSettingsPairingSection } from "@/components/discord-settings-pairing-section";
import {
  ChannelAccessSettings,
  ChannelConnectionStep,
  ChannelSettings,
  ChannelSetupChecklist,
  IntegrationSettingsFooter,
  SettingsRow,
} from "@/components/integration-settings.shared";
import { WorkerActionBar } from "@/components/WorkerActionBar";
import { t } from "@/lib/i18n";

const DISCORD_SETUP_GUIDE_URL = "/guide/12-channel";

const DISCORD_DEVELOPER_PORTAL_URL =
  "https://discord.com/developers/applications";

function DiscordBotTokenFields({
  configured,
  settings,
  botToken,
  onBotTokenChange,
  onBotTokenPaste,
  onToggleShowBotToken,
  savePending,
  showBotToken,
}: {
  configured: boolean;
  settings: { botTokenMasked?: string | null } | null | undefined;
  botToken: string;
  onBotTokenChange: (value: string) => void;
  onBotTokenPaste: (value: string) => void;
  onToggleShowBotToken: () => void;
  savePending: boolean;
  showBotToken: boolean;
}) {
  return (
    <SettingsRow
      className="px-4 py-3"
      label={t("shell.discordToken.botToken")}
      layout="stacked"
    >
      <details className="mb-3 text-sm">
        <summary className="cursor-pointer text-muted-foreground hover:text-foreground focus-visible:outline-ring">
          {t("shell.discordToken.howTo")}
        </summary>
        <div className="space-y-3 pt-3 text-muted-foreground">
          <ol className="list-decimal space-y-2 pl-5">
            <li>
              <a
                className="font-medium text-primary underline-offset-2 hover:underline"
                href={DISCORD_DEVELOPER_PORTAL_URL}
                rel="noreferrer"
                target="_blank"
              >
                {t("shell.discordToken.openPortal")}
                <span className="sr-only">{t("shell.common.opensNewTab")}</span>
              </a>
              {t("shell.discordToken.openPortalAfter")}
            </li>
            <li>
              {t("shell.discordToken.chooseApp")}{" "}
              <strong>New Application</strong>
              {t("shell.discordToken.chooseAppAfter")}
            </li>
            <li>
              {t("shell.discordToken.openReset")}{" "}
              <strong>Bot → Reset Token</strong>
              {t("shell.discordToken.openResetAfter")}
            </li>
            <li>{t("shell.discordToken.returnPaste")}</li>
          </ol>
          <p className="text-xs">{t("shell.discordToken.resetWarning")}</p>
          <a
            className="text-primary text-xs underline-offset-2 hover:underline"
            href={DISCORD_SETUP_GUIDE_URL}
            rel="noreferrer"
            target="_blank"
          >
            {t("shell.common.fullSetupGuide")}
            <span className="sr-only">{t("shell.common.opensNewTab")}</span>
          </a>
        </div>
      </details>
      <InputGroup className="w-full">
        <InputGroupInput
          aria-label={t("shell.discordToken.botToken")}
          autoComplete="off"
          disabled={savePending}
          id="discord-bot-token"
          onChange={(event) => onBotTokenChange(event.target.value)}
          onPaste={(event) => {
            if (configured) {
              return;
            }

            const token = event.clipboardData.getData("text").trim();

            if (token) {
              event.preventDefault();
              onBotTokenPaste(token);
            }
          }}
          placeholder={
            configured && settings?.botTokenMasked
              ? t("shell.common.savedMasked", {
                  masked: settings.botTokenMasked,
                })
              : t("shell.discordToken.pasteToken")
          }
          type={showBotToken ? "text" : "password"}
          value={botToken}
        />
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            aria-label={
              showBotToken
                ? t("shell.common.hideToken")
                : t("shell.common.showToken")
            }
            onClick={onToggleShowBotToken}
            size="icon-xs"
            type="button"
          >
            {showBotToken ? (
              <ViewOffIcon className="size-4" />
            ) : (
              <ViewIcon className="size-4" />
            )}
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
    </SettingsRow>
  );
}

export type DiscordSettingsCardView = {
  embedded: boolean;
  configured: boolean;
  hasLinkedUsers: boolean;
  running: boolean;
  showBotToken: boolean;
  savePending: boolean;
  isPaired: boolean;
  copied: boolean;
  regeneratePending: boolean;
  canSave: boolean;
};

function discordSetupStep(
  configured: boolean,
  running: boolean,
  connected: boolean,
  hasLinkedUsers: boolean
) {
  if (!configured) {
    return 0;
  }

  if (!(running && connected)) {
    return 1;
  }

  return hasLinkedUsers ? 3 : 2;
}

export function DiscordSettingsCardContent({
  view,
  statusBadge,
  settings,
  botToken,
  onBotTokenChange,
  onBotTokenPaste,
  onToggleShowBotToken,
  pairingCode,
  onCopyHandshakeCode,
  onRegenerateHandshake,
  allowedUserSummary,
  onManageAllowedUsers,
  worker,
  statusLine,
  formError,
  loadError,
  submitLabel,
  onSave,
}: {
  view: DiscordSettingsCardView;
  statusBadge: string;
  settings:
    | {
        botTokenMasked?: string | null;
        inviteUrl?: string | null;
      }
    | null
    | undefined;
  botToken: string;
  onBotTokenChange: (value: string) => void;
  onBotTokenPaste: (value: string) => void;
  onToggleShowBotToken: () => void;
  pairingCode: string | null;
  onCopyHandshakeCode: () => void;
  onRegenerateHandshake: () => void;
  allowedUserSummary: string;
  onManageAllowedUsers: () => void;
  worker:
    | { connected?: boolean; process?: { error?: string; managed?: boolean } }
    | null
    | undefined;
  statusLine: string | null;
  formError: string | null;
  loadError: unknown;
  submitLabel: string;
  onSave: () => void;
}) {
  const {
    configured,
    hasLinkedUsers,
    running,
    showBotToken,
    savePending,
    isPaired,
    copied,
    regeneratePending,
    canSave,
  } = view;

  const paneItemClass = "px-4 py-3";

  const step = discordSetupStep(
    configured,
    running,
    worker?.connected === true,
    hasLinkedUsers
  );

  const tokenEditor = (
    <DiscordBotTokenFields
      botToken={botToken}
      configured={configured}
      onBotTokenChange={onBotTokenChange}
      onBotTokenPaste={onBotTokenPaste}
      onToggleShowBotToken={onToggleShowBotToken}
      savePending={savePending}
      settings={settings}
      showBotToken={showBotToken}
    />
  );

  const workerActions = (
    <WorkerActionBar
      compact
      pm2Error={worker?.process?.error}
      pm2Managed={worker?.process?.managed ?? false}
      running={running}
      workerName="discord"
    />
  );

  const pairing = (
    <DiscordSettingsPairingSection
      compact
      copied={copied}
      guided={step === 2}
      inviteUrl={settings?.inviteUrl ?? null}
      isPaired={isPaired}
      onCopyHandshakeCode={onCopyHandshakeCode}
      onRegenerateHandshake={onRegenerateHandshake}
      pairingCode={pairingCode}
      regeneratePending={regeneratePending}
      rowClassName={paneItemClass}
      savePending={savePending}
    />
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
      submitLabel={configured ? submitLabel : t("shell.common.continue")}
    />
  );

  const checklist = (
    <ChannelSetupChecklist
      label={t("shell.discord.setupProgress")}
      step={step}
      steps={[
        t("shell.discord.stepAddBot"),
        t("shell.integration.startConnection"),
        t("shell.discord.stepLinkAccount"),
      ]}
    >
      {step === 0 ? tokenEditor : null}
      {step === 1 ? (
        <ChannelConnectionStep
          managed={worker?.process?.managed === true}
          platform="discord"
          running={running}
          starting={savePending}
        >
          {workerActions}
          {tokenEditor}
        </ChannelConnectionStep>
      ) : null}
      {step === 2 ? <div className="px-4 pb-3">{pairing}</div> : null}
      {footer}
    </ChannelSetupChecklist>
  );

  if (step < 3) {
    return checklist;
  }

  return (
    <div className="space-y-4">
      {checklist}
      <ChannelAccessSettings
        actions={workerActions}
        configured={configured}
        onEdit={onManageAllowedUsers}
        pending={savePending}
        statusBadge={statusBadge}
        summary={allowedUserSummary}
      />
      <ChannelSettings>
        {tokenEditor}
        {pairing}
      </ChannelSettings>

      {footer}
    </div>
  );
}
