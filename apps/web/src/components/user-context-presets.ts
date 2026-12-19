import { type MessageKey, t } from "@/lib/i18n";

/**
 * The goals offered by the onboarding goal prompt and the About you dialog
 * (laundry goals: LAUNDRY_GOAL_SUGGESTIONS in lib/business-vertical).
 * One list, so a goal picked in one shows as picked in the other.
 * These English values are what gets saved; show them with goalSuggestionLabel.
 */
export const GOAL_SUGGESTIONS = [
  "Manage my ads",
  "Answer customer emails",
  "Write content",
  "Report on sales",
  "Research a market",
] as const;

const GOAL_LABEL_KEYS = new Map<string, MessageKey>([
  ["Answer customer emails", "shell2.goal.answerEmails"],
  ["Answer WhatsApp customers", "shell2.goal.laundryWhatsApp"],
  ["Forecast busy days", "shell2.goal.laundryForecast"],
  ["Manage my ads", "shell2.goal.manageAds"],
  ["Plan social posts", "shell2.goal.laundrySocial"],
  ["Report on sales", "shell2.goal.reportSales"],
  ["Research a market", "shell2.goal.researchMarket"],
  ["See how we rank on Maps", "shell2.goal.laundryMaps"],
  ["Track stock and money", "shell2.goal.laundryStock"],
  ["Write content", "shell2.goal.writeContent"],
]);

/** Display label for a saved goal; custom goals are shown as typed. */
export function goalSuggestionLabel(goal: string): string {
  const key = GOAL_LABEL_KEYS.get(goal);

  return key ? t(key) : goal;
}
