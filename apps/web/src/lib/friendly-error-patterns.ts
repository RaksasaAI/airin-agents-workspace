import type { MessageKey } from "@/lib/i18n";

/**
 * Server error text that carries a value (a name, a count, a version). Named
 * groups become message variables. Matched case-insensitively against the
 * trimmed text, so captured values keep their original case.
 */
export const MESSAGE_PATTERNS: readonly (readonly [RegExp, MessageKey])[] = [
  [
    /^Chat timed out after \d+s waiting for the provider\b/i,
    "errors.provider.timeout",
  ],
  [
    /^The provider accepted the request but sent nothing for \d+s\b/i,
    "errors.provider.timeout",
  ],
  [
    /^Image generation timed out after \d+s waiting for the provider/i,
    "errors.provider.timeout",
  ],
  [/^Stream ended without a response\. /i, "errors.chat.noReply"],
  [
    /^(?<name>.+) rejected this API key\. Check the key and try again\.?$/i,
    "errors.setup.keyRejected",
  ],
  [/^Sign in with (?<name>ChatGPT|Grok) before /i, "errors.setup.signIn"],
  [
    /^Remote model discovery is not supported for /i,
    "errors.setup.modelDiscovery",
  ],
  [
    /^Configured image parsing model ".+" does not support vision\.?$/i,
    "errors.setup.imageParsing",
  ],
  [
    /^(?:Configured image generation model|Image generation model) ".+" is not supported\.?$/i,
    "errors.setup.imageGeneration",
  ],
  [
    /^API key is missing for provider ".+"\.?$/i,
    "errors.setup.imageGeneration",
  ],
  [
    /^ChatGPT provider ".+" is not connected\./i,
    "errors.setup.imageGeneration",
  ],
  [
    /^Composio could not .+\. Ask an org admin to check the Composio setup\.?$/i,
    "errors.setup.composioFailed",
  ],
  [
    /^Composio has no managed auth for (?<name>.+)\. An org admin must add a custom auth config/i,
    "errors.setup.composioCustomAuth",
  ],
  [
    /^MCP server "(?<name>.+)" needs sign-in\. Connect it on the MCP page\.?$/i,
    "errors.setup.mcpSignIn",
  ],
  [/^MCP server "(?<name>.+)" is disabled\.?$/i, "errors.setup.mcpDisabled"],
  [/^MCP server already exists: (?<name>.+?)\.?$/i, "errors.setup.mcpExists"],
  [/^Invalid MCP server URL: /i, "errors.setup.mcpUrl"],
  [
    /^MCP server \S+ (?:must resolve to a public address|resolves to a link-local address)/i,
    "errors.setup.mcpPrivate",
  ],
  [
    /^Could not connect MCP server "(?<name>.+?)": /i,
    "errors.setup.mcpConnect",
  ],
  [
    /^Preinstalled MCP server "(?<name>.+)" cannot be deleted\.?$/i,
    "errors.setup.mcpPreinstalled",
  ],
  [/^Connect Higgsfield MCP first\b/i, "errors.setup.higgsfield"],
  [/^There is no archive of (?<version>\S+?)\.?$/i, "errors.setup.noArchive"],
  [
    /^(?<version>\S+) is not a release newer than (?<current>\S+?)\.?$/i,
    "errors.setup.notNewer",
  ],
  [
    /^Cannot export a restorable backup: (?:ZIP|Archive)/i,
    "errors.setup.backupTooLarge",
  ],
  [/^Unsupported Airin profile pack version: /i, "errors.input.packInvalid"],
  [/^Unsupported Airin export version: /i, "errors.input.exportInvalid"],
  [
    /^Profile pack (?:entry .+ exceeds|exceeds) the /i,
    "errors.input.uploadTooLarge",
  ],
  [
    /^Skill "(?<name>.+)" (?:not found|was not found)\.?$/i,
    "errors.resource.skillNotFound",
  ],
  [
    /^Skill "(?<name>.+)" already exists (?:with different content|at a different source path)/i,
    "errors.content.skillExists",
  ],
  [
    /^Frontmatter name "(?<name>.+)" must match skill name "(?<skill>.+)"\.?$/i,
    "errors.content.frontmatter",
  ],
  [
    /^Skill was \w+ but could not be (?:discovered|synced)\.?$/i,
    "errors.content.skillSync",
  ],
  [
    /^(?:Include one skill, for example|Use: npx skills add)/i,
    "errors.content.skillSource",
  ],
  [/^Tool already exists: (?<name>.+?)\.?$/i, "errors.content.toolExists"],
  [
    /^Built-in tool ".+" cannot be deleted\.?$/i,
    "errors.content.builtInLocked",
  ],
  [/^Enter a valid value for (?<name>.+?)\.?$/i, "errors.content.toolValue"],
  [
    /^Profile id "(?<id>.+)" is already taken\.?$/i,
    "errors.content.agentIdTaken",
  ],
  [
    /^Company vault is full \((?<count>\d+) notes\)/i,
    "errors.content.vaultFull",
  ],
  [
    /^Memory bullet exceeds the (?<count>\d+) character limit\.?$/i,
    "errors.content.memoryBullet",
  ],
  [/^The group memory is full\b/i, "errors.content.groupMemoryFull"],
  [
    /^Attach at most (?<count>\d+) source files and URLs total\.?$/i,
    "errors.content.sourceCount",
  ],
  [/^File must be under \d+ MB$/i, "errors.status.413"],
  [
    /^Supermemory is (?:unavailable|still indexing)\b/i,
    "errors.status.unavailable",
  ],
];

/**
 * AI provider failures by meaning, for text that reached the chat or a
 * provider request dump. Order matters: quota before rate limit, because some
 * providers send an empty quota as a 429.
 */
export const PROVIDER_RULES: readonly (readonly [RegExp, MessageKey])[] = [
  [
    /context[ _-]?(?:length|window)|maximum context|too many tokens|token limit|prompt is too long|input is too long|request too large for model|reduce the length/i,
    "errors.provider.contextTooLong",
  ],
  [
    /insufficient[ _]quota|exceeded your current quota|credit balance|billing|payment required|out of credits|quota (?:exceeded|reached)/i,
    "errors.provider.quota",
  ],
  [
    /content[ _](?:policy|filter|management)|safety (?:system|filter)|flagged as (?:unsafe|inappropriate)/i,
    "errors.provider.blocked",
  ],
  [
    /api[ _-]?key|authentication[ _]error|invalid[ _]x-api-key|unauthenticated|permission[ _]denied|request failed \((?:401|403)\b/i,
    "errors.provider.apiKey",
  ],
  [
    /model[ _]not[ _]found|no such model|unknown model|invalid model|model \S+ (?:does not exist|is not (?:found|available|supported))|does not exist or you do not have access|request failed \(404\b/i,
    "errors.provider.model",
  ],
  [
    /rate[ _-]?limit|too many requests|resource[ _]exhausted|request failed \(429\b/i,
    "errors.provider.rateLimit",
  ],
  [
    /overloaded|request failed \((?:500|502|503|504|529)\b|temporarily unavailable|service unavailable|bad gateway/i,
    "errors.provider.unavailable",
  ],
  [/timed? ?out\b|timeout|ETIMEDOUT/i, "errors.provider.timeout"],
  [
    /ECONNRESET|ECONNREFUSED|ENOTFOUND|EAI_AGAIN|socket hang up|fetch failed|network error|connection (?:reset|refused|error)/i,
    "errors.provider.network",
  ],
];

/** The shape of a provider HTTP failure (`<Label> request failed (429 …): …`). */
export const PROVIDER_FAILURE = /\w request failed \(\d{3}\b/i;
