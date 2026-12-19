import type {
  NotificationDestinationSummary,
  TelegramNotificationDestinationConfig,
} from "@airin/core/contract";
import { t } from "@/lib/i18n";

export function maskWebhookApiKey(apiKey: string): string {
  const trimmed = apiKey.trim();

  if (trimmed.length <= 4) {
    return "••••";
  }

  return `••••${trimmed.slice(-4)}`;
}

export function buildNotificationWebhookUrl(
  origin: string,
  webhookPath: string
): string {
  const base = origin.replace(/\/$/, "");

  return `${base}${webhookPath}`;
}

function formatTelegramDestinationLabel(
  telegram: TelegramNotificationDestinationConfig
): string {
  if (telegram.topicId) {
    return t("data.destination.chatTopic", {
      chat: telegram.chatId,
      topic: telegram.topicId,
    });
  }

  return `Chat ${telegram.chatId}`;
}

export function formatNotificationDestinationLabel(
  destination: NotificationDestinationSummary
): string {
  switch (destination.channel) {
    case "telegram":
      return `Telegram · ${formatTelegramDestinationLabel(destination.telegram)}`;
    case "discord":
      return t("data.destination.discordChannel", {
        id: destination.discord.channelId,
      });
    case "whatsapp":
      return t("data.destination.whatsappPaired");
    default:
      return t("data.destination.unknown");
  }
}

export function parseTelegramTopicLink(input: string): {
  chatId: number;
  topicId: number;
} | null {
  const value = input.trim();
  const match = value.match(/^https?:\/\/t\.me\/c\/(\d+)\/(\d+)\/?$/i);

  if (!match) {
    return null;
  }

  const [, rawChatId, rawTopicId] = match;
  const chatId = Number(`-100${rawChatId}`);
  const topicId = Number(rawTopicId);

  if (!Number.isInteger(chatId) || chatId === 0) {
    return null;
  }

  if (!Number.isInteger(topicId) || topicId <= 0) {
    return null;
  }

  return { chatId, topicId };
}
