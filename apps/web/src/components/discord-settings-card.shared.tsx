import { buttonVariants } from "@airin/ui/button-variants";
import { cn } from "@airin/ui/utils";
import { PairingStepTile } from "@/components/integration-settings.shared";
import { t } from "@/lib/i18n";

const DISCORD_SETUP_GUIDE_URL = "/guide/12-channel";

const DISCORD_DEVELOPER_PORTAL_URL =
  "https://discord.com/developers/applications";

export function DiscordPairingGuide({
  inviteUrl,
  compact = false,
}: {
  inviteUrl: string | null;
  compact?: boolean;
}) {
  return (
    <div className={cn("space-y-3", !compact && "px-4 py-3")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-medium text-foreground text-xs">
          {t("shell.discordGuide.linkInDiscord")}
        </p>
        {inviteUrl ? (
          <a
            className={cn(
              buttonVariants({ size: "sm", variant: "outline" }),
              "h-7 text-xs"
            )}
            href={inviteUrl}
            rel="noreferrer"
            target="_blank"
          >
            {t("shell.discordGuide.inviteBot")}
          </a>
        ) : null}
      </div>
      <div className="overflow-hidden rounded-md border border-border">
        <PairingStepTile
          className="border-border border-b"
          description={
            inviteUrl ? (
              <>
                {t("shell.discordGuide.click")}{" "}
                <a
                  className="font-medium text-primary underline-offset-2 hover:underline"
                  href={inviteUrl}
                  rel="noreferrer"
                  target="_blank"
                >
                  {t("shell.discordGuide.inviteBot")}
                </a>{" "}
                {t("shell.discordGuide.clickAfter")}
              </>
            ) : (
              <>
                {t("shell.discordGuide.createInvite")}{" "}
                <a
                  className="font-medium text-primary underline-offset-2 hover:underline"
                  href={DISCORD_DEVELOPER_PORTAL_URL}
                  rel="noreferrer"
                  target="_blank"
                >
                  Developer Portal
                </a>{" "}
                {t("shell.discordGuide.addToServer")}{" "}
                <a
                  className="font-medium text-primary underline-offset-2 hover:underline"
                  href={DISCORD_SETUP_GUIDE_URL}
                  rel="noreferrer"
                  target="_blank"
                >
                  {t("shell.discordGuide.setupGuide")}
                </a>
                {t("shell.discordGuide.setupGuideAfter")}
              </>
            )
          }
          step={1}
          title={t("shell.discordGuide.inviteTitle")}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2">
          <PairingStepTile
            className="border-border border-b sm:border-r sm:border-b-0"
            description={
              <>
                {t("shell.discordGuide.openDmBody")}{" "}
                <span className="font-medium text-foreground">Message</span>
                {t("shell.discordGuide.openDmAfter")}
              </>
            }
            step={2}
            title={t("shell.discordGuide.openDmTitle")}
          />
          <PairingStepTile
            description={t("shell.discordGuide.sendCodeBody")}
            step={3}
            title={t("shell.discordGuide.sendCodeTitle")}
          />
        </div>
      </div>

      <details className="group">
        <summary className="cursor-pointer text-muted-foreground text-xs transition-colors hover:text-foreground">
          {t("shell.discordGuide.usingInServer")}
        </summary>
        <div className="mt-3 overflow-hidden rounded-md border border-border">
          <PairingStepTile
            className="border-border border-b"
            description={t("shell.discordGuide.dmFirstBody")}
            step={1}
            title={t("shell.discordGuide.dmFirstTitle")}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2">
            <PairingStepTile
              className="border-border border-b sm:border-r sm:border-b-0"
              description={t("shell.discordGuide.intentBody")}
              step={2}
              title={t("shell.discordGuide.intentTitle")}
            />
            <PairingStepTile
              className="border-border border-b"
              description={t("shell.discordGuide.reinviteBody")}
              step={3}
              title={t("shell.discordGuide.reinviteTitle")}
            />
          </div>
          <PairingStepTile
            description={t("shell.discordGuide.triggerBody")}
            step={4}
            title={t("shell.discordGuide.triggerTitle")}
          />
        </div>
      </details>
    </div>
  );
}
