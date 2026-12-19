import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@airin/ui/input-group";
import { ViewIcon, ViewOffIcon } from "hugeicons-react";
import type { ReactNode } from "react";
import { SettingsRow } from "@/components/integration-settings.shared";
import { t } from "@/lib/i18n";

export function TelegramBotTokenRow({
  botToken,
  configured,
  onBotTokenChange,
  onBotTokenPaste,
  onToggleShowBotToken,
  paneItemClass,
  savePending,
  settings,
  showBotToken,
}: {
  botToken: string;
  configured: boolean;
  onBotTokenChange: (value: string) => void;
  onBotTokenPaste: (value: string) => void;
  onToggleShowBotToken: () => void;
  paneItemClass: string | undefined;
  savePending: boolean;
  settings: { botTokenMasked?: string | null } | null | undefined;
  showBotToken: boolean;
}) {
  return (
    <SettingsRow
      className={paneItemClass}
      label={t("shell2.tgContent.botKey")}
      layout="stacked"
    >
      <details className={configured ? "hidden" : "mb-3 text-sm"}>
        <summary className="cursor-pointer text-muted-foreground hover:text-foreground focus-visible:outline-ring">
          {t("shell2.tgHelp.howToGetToken")}
        </summary>
        <ol className="list-decimal space-y-2 pt-3 pl-5 text-muted-foreground">
          <li>
            <a
              className="font-medium text-primary hover:underline"
              href="https://t.me/BotFather"
              rel="noreferrer"
              target="_blank"
            >
              {t("shell2.tgHelp.openBotFather")}
              <span className="sr-only">{t("shell2.tgWa.newTab")}</span>
            </a>{" "}
            {t("shell2.tgWa.inTelegram")}
          </li>
          <li>
            {t("shell2.tgHelp.sendBefore")} <strong>/newbot</strong>{" "}
            {t("shell2.tgHelp.sendAfter")}
          </li>
          <li>{t("shell2.tgHelp.copyToken")}</li>
        </ol>
      </details>
      <InputGroup className="w-full">
        <InputGroupInput
          aria-label={t("shell2.tgContent.botKey")}
          autoComplete="off"
          disabled={savePending}
          id="telegram-bot-token"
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
              ? t("shell2.tgHelp.savedMasked", {
                  masked: settings.botTokenMasked,
                })
              : t("shell2.tgHelp.pasteToken")
          }
          type={showBotToken ? "text" : "password"}
          value={botToken}
        />
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            aria-label={
              showBotToken
                ? t("shell2.tgHelp.hideToken")
                : t("shell2.tgHelp.showToken")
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

export function BotFatherLink() {
  return (
    <a
      className="font-medium text-primary underline-offset-2 hover:underline"
      href="https://t.me/BotFather"
      rel="noreferrer"
      target="_blank"
    >
      @BotFather
      <span className="sr-only">{t("shell2.tgWa.newTab")}</span>
    </a>
  );
}

function SetupHelpList({
  items,
  title,
}: {
  items: { content: ReactNode; id: string }[];
  title: string;
}) {
  return (
    <div>
      <p className="mb-2 font-medium text-foreground text-xs">{title}</p>
      <ol className="list-decimal space-y-1.5 pl-4.5">
        {items.map((item) => (
          <li key={item.id}>{item.content}</li>
        ))}
      </ol>
    </div>
  );
}

export function TelegramSetupHelp() {
  return (
    <details className="px-4 py-3 text-sm">
      <summary className="cursor-pointer text-muted-foreground transition-colors hover:text-foreground">
        {t("shell2.tgHelp.setupHelp")}
      </summary>
      <div className="grid gap-6 pt-3 text-muted-foreground text-xs leading-relaxed sm:grid-cols-2">
        <div className="space-y-4">
          <SetupHelpList
            items={[
              {
                content: (
                  <>
                    {t("shell2.tgWa.open")} <BotFatherLink />{" "}
                    {t("shell2.tgWa.inTelegram")}
                  </>
                ),
                id: "open-botfather",
              },
              { content: t("shell2.tgHelp.newbot"), id: "newbot" },
              { content: t("shell2.tgHelp.copyKey"), id: "copy-token" },
            ]}
            title={t("shell2.tgContent.botKey")}
          />
          <SetupHelpList
            items={[
              {
                content: t("shell2.tgHelp.openChat"),
                id: "open-chat",
              },
              { content: t("shell2.tgHelp.sendCode"), id: "send-code" },
            ]}
            title={t("shell2.tgHelp.linkAccount")}
          />
        </div>
        <SetupHelpList
          items={[
            {
              content: t("shell2.tgHelp.linkFirst"),
              id: "link-first",
            },
            {
              content: (
                <>
                  {t("shell2.tgHelp.groupPrivacyBefore")} <BotFatherLink />
                  {t("shell2.tgHelp.groupPrivacyAfter")}
                </>
              ),
              id: "group-privacy",
            },
            {
              content: t("shell2.tgHelp.reAddBot"),
              id: "re-add-bot",
            },
            {
              content: t("shell2.tgHelp.mentionBot"),
              id: "mention-bot",
            },
          ]}
          title={t("shell2.tgHelp.useInGroup")}
        />
      </div>
    </details>
  );
}
