import { type AppLocale, getInitialLocale } from "@/lib/locale";
import { mergeMessages } from "./define";
import admin from "./messages/admin";
import chat from "./messages/chat";
import core from "./messages/core";
import data from "./messages/data";
import errors from "./messages/errors";
import pages from "./messages/pages";
import plugin from "./messages/plugin";
import shell from "./messages/shell";
import shell2 from "./messages/shell2";
import soul from "./messages/soul";
import studio from "./messages/studio";
import workspace from "./messages/workspace";

/** Every catalog. Each area keeps its keys under its own prefix (`chat.`, ...). */
export const catalog = mergeMessages(
  core,
  admin,
  chat,
  data,
  errors,
  pages,
  plugin,
  shell,
  shell2,
  soul,
  studio,
  workspace
);

export type MessageKey = keyof (typeof catalog)["en"];

export type MessageVars = Record<string, string | number>;

export function translate(
  locale: AppLocale,
  key: MessageKey,
  vars?: MessageVars
): string {
  let text: string = catalog[locale][key] ?? catalog.en[key] ?? key;

  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      text = text.replaceAll(`{${name}}`, String(value));
    }
  }

  return text;
}

let currentLocale: AppLocale = getInitialLocale();

/** Set by LocaleProvider, which also remounts the app so all text updates. */
export function setCurrentLocale(locale: AppLocale): void {
  currentLocale = locale;
}

export function getCurrentLocale(): AppLocale {
  return currentLocale;
}

/** BCP 47 tag for Intl and toLocale*String in the current language. */
export function intlLocale(): string {
  return currentLocale === "id" ? "id-ID" : "en-US";
}

/**
 * Text in the current language. Call it when text is shown (render, toast,
 * error), never at module top level: a constant built at import time keeps
 * the first language.
 */
export function t(key: MessageKey, vars?: MessageVars): string {
  return translate(currentLocale, key, vars);
}
