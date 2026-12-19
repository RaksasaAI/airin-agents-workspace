import type { MessageKey } from "@/lib/i18n";
import type { ShortlistCapabilityProvider } from "@/lib/models";
import { isShortlistCapabilityProvider } from "@/lib/models";

export type ShortlistBrowseProvider = ShortlistCapabilityProvider;

export const isShortlistBrowseProvider = isShortlistCapabilityProvider;

export const SHORTLIST_BROWSE_COPY: Record<
  ShortlistBrowseProvider,
  { browseLabel: MessageKey }
> = {
  cerebras: { browseLabel: "shell2.modelBrowse.browseModels" },
  cloudflare: { browseLabel: "shell2.modelBrowse.browseModels" },
  fireworks: { browseLabel: "shell2.modelBrowse.browseModels" },
};
