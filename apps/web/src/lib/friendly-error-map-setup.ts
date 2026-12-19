import type { MessageKey } from "@/lib/i18n";

/**
 * Exact server error text (lowercase, no final period) for provider,
 * integration, channel and server setup. Same rules as `SERVER_MESSAGES`.
 */
export const SETUP_SERVER_MESSAGES: Partial<
  Record<MessageKey, readonly string[]>
> = {
  "errors.content.bashOff": [
    "the bash tool is turned off on this server (airin_tenant_bash=0)",
  ],
  "errors.content.channelBash": [
    "shell commands are not available in chats from whatsapp, telegram, discord, slack or teams on this server: they would run on the airin server itself. they work there only with the remote sandbox (airin_bash_backend=remote)",
  ],
  "errors.content.hostCodeOff": [
    "this code would run on the airin server, and tenant code is turned off on this server (airin_tenant_bash=0). ask the operator to install it as a server-wide tool or skill",
  ],
  "errors.notConfigured": [
    "composio is not configured on this deployment",
    "composio api key is not configured",
    "telegram manager bot is not configured",
    "telegram manager bot is not configured, please include airin_telegram_manager_bot_token in environment variable",
  ],
  "errors.setup.agentConnected": ["this agent already has a connection"],
  "errors.setup.airinChannel": [
    "airin cannot be connected to a channel. choose another agent",
  ],
  "errors.setup.backupDecrypt": [
    "cannot decrypt this backup with airin_secrets_key",
    "not an encrypted airin backup",
  ],
  "errors.setup.backupSecrets": [
    "saved secrets in this backup cannot be decrypted with this install's airin_secrets_key. re-enter provider keys after restore, or remove saved secrets from the backup",
  ],
  "errors.setup.baseUrl": [
    "a base url is required to discover models",
    "a valid http(s) base url is required",
    "openai-compatible provider requires a base url",
  ],
  "errors.setup.botToken": [
    "telegram rejected the bot token",
    "telegram bot token could not be validated",
    "discord bot token could not be validated",
  ],
  "errors.setup.botTokenRequired": ["bot token is required"],
  "errors.setup.chooseAgent": [
    "choose an agent in this organization",
    "choose an agent to manage this connection",
    "choose an agent to manage this worker",
    "choose an agent connection for this notification destination",
  ],
  "errors.setup.configureFirst": [
    "configure this agent connection before starting its worker",
  ],
  "errors.setup.connectSheets": ["connect google sheets in composio first"],
  "errors.setup.designAgent": ["create an agent profile before using design"],
  "errors.setup.disconnectFirst": [
    "disconnect this agent's channels before moving it",
  ],
  "errors.setup.dsn": [
    "save a dsn first",
    "that does not look like a sentry-compatible dsn",
  ],
  "errors.setup.email": [
    "complete email settings before sending a test message",
  ],
  "errors.setup.higgsfield": [
    "higgsfield mcp is disabled",
    "higgsfield mcp needs sign-in. open settings → mcp and approve it",
  ],
  "errors.setup.imageGeneration": [
    "image generation requires an openai provider. add one in settings → ai providers (/settings/providers)",
    "openai api key is missing. configure an openai provider or set openai_api_key",
    "configured image generation model is invalid. update it in settings → ai providers (/settings/providers#image-generation)",
    "image generation model is required",
  ],
  "errors.setup.imageParsing": [
    "selected image parsing model is unavailable. choose a vision-capable model",
    "configured image parsing model is unavailable. update it in settings → ai providers (/settings/providers#image-parsing)",
  ],
  "errors.setup.installCancelled": [
    "install cancelled before the agent-browser download started",
  ],
  "errors.setup.installTimeout": [
    "install timed out while downloading chrome for agent-browser",
    "install timed out while installing the agent-browser cli",
  ],
  "errors.setup.library": [
    "airin library is not connected. add the airin library connector first",
  ],
  "errors.setup.mcpName": ["mcp server name is required"],
  "errors.setup.mcpNotAssigned": ["mcp server is not assigned to this profile"],
  "errors.setup.mcpNotFound": ["mcp server not found"],
  "errors.setup.mcpRegistry": [
    "mcp registry is unavailable. enter configuration manually instead",
  ],
  "errors.setup.mcpUrl": [
    "mcp server url is not valid",
    "mcp server url must use http or https",
  ],
  "errors.setup.modelRequired": [
    "at least one model is required",
    "at least one fireworks model is required",
    "at least one netra model is required",
    "at least one ollama model is required",
  ],
  "errors.setup.providerType": ["provider type is required"],
  "errors.setup.recipient": ["recipient email is required"],
  "errors.setup.restoreBusy": [
    "active requests must finish before restoring data",
  ],
  "errors.setup.restoreReload": [
    "data restore requires a successful reload or restart",
  ],
  "errors.setup.secret": ["enter a valid secret"],
  "errors.setup.teams": [
    "teams is not available",
    "teams connection is not running",
    "teams connection did not answer",
    "teams connection refused the request",
  ],
  "errors.setup.telegramConnect": [
    "telegram cloud connection failed. please retry or start a new pairing",
    "telegram bot is not ready to connect",
  ],
  "errors.setup.telegramPairing": [
    "telegram pairing expired. start a new pairing",
    "telegram pairing was not found",
  ],
  "errors.setup.toolkitDisabled": [
    "an org admin must enable this toolkit before you can connect",
  ],
  "errors.setup.transcription": [
    "audio transcription requires an openai, openrouter or openai-compatible provider with a base url. update it in settings → ai providers (/settings/providers#transcription)",
    "selected audio transcription model is unavailable. choose an openai whisper model",
  ],
  "errors.setup.updateCheck": ["could not read the latest airin version"],
  "errors.setup.updateDisabled": ["update check is disabled"],
  "errors.setup.updaterDown": ["the updater service is not running"],
  "errors.setup.webSearch": [
    "select a web search provider",
    "invalid web search provider",
  ],
  "errors.setup.whatsappStop": ["the whatsapp connection did not stop in time"],
  "errors.setup.workerBusy": [
    "stop the manually started agent worker first",
    "stop the manually started legacy worker before claiming its connection",
  ],
  "errors.setup.workerNotFound": [
    "worker not found",
    "legacy connection not found",
  ],
};
