import { formatClientError } from "@airin/core/api-error";
import { friendlyTurnError } from "@/lib/friendly-error";
import { t } from "@/lib/i18n";

/**
 * The technical text of a failed chat turn: the server or provider message
 * from an SSE `error` event or a failed send. Stored on the failed message so
 * the Details row can show it; the summary is derived from it when shown.
 */
export function turnErrorDetail<ErrorValue>(error: ErrorValue): string {
  return formatClientError(error);
}

export interface FailedTurnText {
  /** Technical text for the Details row, or null when it adds nothing. */
  detail: string | null;
  /** Plain sentence in the current language. */
  summary: string;
}

/** What the failed-turn notice shows for a stored turn error. */
export function failedTurnText(error: string): FailedTurnText {
  const detail = error.trim();

  const summary = friendlyTurnError(
    detail,
    t("chat.toolGroup.replyStoppedBody")
  );

  return { detail: detail && detail !== summary ? detail : null, summary };
}
