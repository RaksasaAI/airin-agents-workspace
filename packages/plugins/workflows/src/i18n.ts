import { en } from "./i18n-en";
import { id } from "./i18n-id";

/** True when the dashboard shows Indonesian (`<html lang="id">`). */
function isIndonesian() {
  if (typeof document === "undefined") {
    return false;
  }

  const lang = (document.documentElement?.lang ?? "").toLowerCase();

  return lang === "id" || lang.startsWith("id-");
}

/** The entry of a text table for a name known only at runtime (a step kind, a status). */
export function textFor<V>(
  table: Readonly<Record<string, V>>,
  name: string
): V | undefined {
  const entry = Object.entries(table).find(([key]) => key === name);

  return entry?.[1];
}

/** UI text in the dashboard's language. Call at render time. */
export function text(): typeof en {
  return isIndonesian() ? id : en;
}

/** Locale for date and number formats: "id-ID" in Indonesian, else the browser default. */
export function intlLocale(): string | undefined {
  return isIndonesian() ? "id-ID" : undefined;
}
