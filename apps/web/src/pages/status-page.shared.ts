import type { SystemStatusResponse } from "@airin/core/contract";
import {
  Clock01Icon,
  HashtagIcon,
  Message01Icon,
  SlackIcon,
  SmartPhone01Icon,
  UserGroupIcon,
} from "hugeicons-react";
import { t } from "@/lib/i18n";

type ServiceStatusTone = "ok" | "warn" | "bad" | "muted";

type ServiceStatus = { status: string; tone: ServiceStatusTone };

export function buildServiceColumns(status: SystemStatusResponse) {
  const {
    automationWorker,
    telegramWorker,
    whatsappWorker,
    discordWorker,
    slackWorker,
    teamsWorker,
  } = status;

  return [
    {
      icon: Clock01Icon,
      title: "Automation",
      ...automationServiceStatus(automationWorker),
    },
    {
      icon: Message01Icon,
      title: "Telegram",
      ...telegramServiceStatus(telegramWorker),
    },
    {
      icon: SmartPhone01Icon,
      title: "WhatsApp",
      ...whatsappServiceStatus(whatsappWorker),
    },
    {
      icon: HashtagIcon,
      title: "Discord",
      ...discordServiceStatus(discordWorker),
    },
    {
      icon: SlackIcon,
      title: "Slack",
      // Same configured / running / paired shape as the Discord bridge.
      ...discordServiceStatus(slackWorker),
    },
    {
      icon: UserGroupIcon,
      title: "Microsoft Teams",
      ...teamsServiceStatus(teamsWorker),
    },
  ] satisfies Array<{
    icon: typeof Clock01Icon;
    title: string;
    status: string;
    tone: ServiceStatusTone;
  }>;
}

function automationServiceStatus(
  automationWorker: SystemStatusResponse["automationWorker"]
): ServiceStatus {
  if (!automationWorker.process?.managed) {
    return { status: t("pages.status.pm2Unavailable"), tone: "warn" };
  }

  if (!automationWorker.running) {
    return { status: t("pages.status.offline"), tone: "bad" };
  }

  if (automationWorker.activeRuns > 0) {
    return { status: t("pages.status.runningJobs"), tone: "ok" };
  }

  return { status: t("pages.status.online"), tone: "ok" };
}

function telegramServiceStatus(
  telegramWorker: SystemStatusResponse["telegramWorker"]
): ServiceStatus {
  if (!telegramWorker.configured) {
    return { status: t("pages.status.notSetUp"), tone: "muted" };
  }

  if (!telegramWorker.running) {
    return { status: t("pages.status.offline"), tone: "bad" };
  }

  if (!telegramWorker.paired) {
    return { status: t("pages.status.awaitingPairing"), tone: "warn" };
  }

  return { status: t("pages.status.online"), tone: "ok" };
}

function whatsappServiceStatus(
  whatsappWorker: SystemStatusResponse["whatsappWorker"]
): ServiceStatus {
  if (!whatsappWorker.configured) {
    return { status: t("pages.status.notSetUp"), tone: "muted" };
  }

  if (!whatsappWorker.running) {
    return { status: t("pages.status.offline"), tone: "bad" };
  }

  if (!whatsappWorker.paired) {
    return { status: t("pages.status.awaitingPairing"), tone: "warn" };
  }

  return { status: t("pages.status.online"), tone: "ok" };
}

/**
 * A running Teams worker is a local listener. Whether Microsoft can reach it
 * depends on the public messaging endpoint, which this status cannot see, so
 * it is never reported as online.
 */
function teamsServiceStatus(
  teamsWorker: SystemStatusResponse["teamsWorker"]
): ServiceStatus {
  if (!teamsWorker.configured) {
    return { status: t("pages.status.notSetUp"), tone: "muted" };
  }

  if (!teamsWorker.running) {
    return { status: t("pages.status.offline"), tone: "bad" };
  }

  if (!teamsWorker.paired) {
    return { status: t("pages.status.noUsersAllowed"), tone: "warn" };
  }

  return { status: t("pages.status.listeningLocally"), tone: "ok" };
}

function discordServiceStatus(
  discordWorker: SystemStatusResponse["discordWorker"]
): ServiceStatus {
  if (!discordWorker.configured) {
    return { status: t("pages.status.notSetUp"), tone: "muted" };
  }

  if (!discordWorker.running) {
    return { status: t("pages.status.offline"), tone: "bad" };
  }

  if (!discordWorker.paired) {
    return { status: t("pages.status.awaitingPairing"), tone: "warn" };
  }

  return { status: t("pages.status.online"), tone: "ok" };
}
