import type { SystemStatusResponse } from "@airin/core/contract";
import { t } from "@/lib/i18n";

type ChannelWorker = {
  configured?: boolean;
  connected?: boolean;
  paired?: boolean;
  running?: boolean;
};

/**
 * Channels whose "connected" only means a local listener is up. Microsoft can
 * reach a Teams worker only through the public messaging endpoint, which this
 * status cannot see, so a running worker is never shown as connected.
 */
const LISTENER_ONLY = new Set(["teams"]);

export function buildProfileChannels(
  status: Partial<SystemStatusResponse> | undefined,
  failed: boolean,
  isPending: boolean
) {
  // Brand SVGs: Simple Icons v16 (CC0), https://simpleicons.org. Slack is from
  // v13.21.0, the last release that still ships it. Teams uses a plain glyph.
  const channels = [
    { id: "telegram", name: "Telegram", worker: status?.telegramWorker },
    { id: "whatsapp", name: "WhatsApp", worker: status?.whatsappWorker },
    { id: "discord", name: "Discord", worker: status?.discordWorker },
    { id: "slack", name: "Slack", worker: status?.slackWorker },
    { id: "teams", name: "Microsoft Teams", worker: status?.teamsWorker },
  ].map((channel) => {
    const worker: ChannelWorker | undefined = channel.worker;

    const live = Boolean(
      !failed &&
        worker?.running &&
        worker.paired &&
        ("connected" in worker ? worker.connected : true)
    );

    const listenerOnly = LISTENER_ONLY.has(channel.id);
    const connected = live && !listenerOnly;
    const unavailable = failed || !worker;

    const action =
      unavailable || worker?.configured || worker?.paired
        ? t("workspace.profiles.channels.settings")
        : t("workspace.profiles.channels.connect");

    const statusLabel = isPending
      ? t("workspace.profiles.channels.checking")
      : unavailable
        ? t("workspace.profiles.channels.statusUnavailable")
        : live
          ? listenerOnly
            ? t("workspace.profiles.channels.listeningLocally")
            : t("workspace.profiles.channels.connected")
          : worker?.paired
            ? t("workspace.profiles.channels.offline")
            : worker?.configured
              ? t("workspace.profiles.channels.setupIncomplete")
              : t("workspace.profiles.channels.notConnected");

    return { ...channel, action, connected, statusLabel };
  });

  return { channels };
}
