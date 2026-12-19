import { type CustomModelEntry, findCustomModel } from "@airin/core";

/**
 * Reasoning effort sent to a slug when the caller turned thinking off or the
 * slug is not on the allow list. `openrouter/free` routes to free models that
 * often reason by default and at length (16-25 s per reply); low effort keeps
 * replies fast. OpenRouter drops `reasoning` for a routed model without it.
 * Add a slug here to give it the same default.
 */
const DEFAULT_REASONING_EFFORT_BY_SLUG = new Map<string, "low">([
  ["openrouter/free", "low"],
]);

/** OpenRouter slugs known not to accept the `reasoning` request parameter. */
const THINKING_DENY_PREFIXES = [
  "meta-llama/",
  "meta/llama",
  "mistralai/",
  "google/gemma",
  "nvidia/",
  "microsoft/phi",
  "cohere/",
] as const;

/** OpenRouter slugs that commonly support `reasoning` (checked after deny list). */
const THINKING_ALLOW_PREFIXES = [
  "anthropic/claude-",
  "openai/o1",
  "openai/o3",
  "openai/o4",
  "openai/gpt-5",
  "google/gemini-2.5",
  "deepseek/deepseek-r1",
  "qwen/qwq",
] as const;

export function openRouterSlugSupportsThinking(model: string): boolean {
  const slug = model.trim().toLowerCase();

  for (const prefix of THINKING_DENY_PREFIXES) {
    if (slug.startsWith(prefix)) {
      return false;
    }
  }

  for (const prefix of THINKING_ALLOW_PREFIXES) {
    if (slug.startsWith(prefix)) {
      return true;
    }
  }

  // Unknown custom slugs: omit reasoning to avoid upstream 400s.
  return false;
}

export function openRouterModelSupportsThinking(
  model: string,
  customModels?: CustomModelEntry[]
): boolean {
  const trimmed = model.trim();
  const custom = findCustomModel(customModels, trimmed);

  if (custom?.supportsThinking !== undefined) {
    return custom.supportsThinking;
  }

  return openRouterSlugSupportsThinking(trimmed);
}

/** The effort to send when Airin asks for no reasoning; undefined sends none. */
export function openRouterDefaultReasoningEffort(
  model: string,
  customModels?: CustomModelEntry[]
): "low" | undefined {
  const trimmed = model.trim();

  // A custom model that says it cannot think gets no reasoning parameter.
  if (findCustomModel(customModels, trimmed)?.supportsThinking === false) {
    return;
  }

  return DEFAULT_REASONING_EFFORT_BY_SLUG.get(trimmed.toLowerCase());
}
