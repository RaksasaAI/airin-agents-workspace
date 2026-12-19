import { AirinClient } from "@airin/client";

export const client = new AirinClient({ baseUrl: "" });

/** Friendly, localized text for any error shown in the dashboard. */
export { friendlyError as formatError } from "@/lib/friendly-error";
