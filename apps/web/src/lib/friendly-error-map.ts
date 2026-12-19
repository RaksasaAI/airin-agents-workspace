import { MORE_SERVER_MESSAGES } from "@/lib/friendly-error-map-more";
import { SETUP_SERVER_MESSAGES } from "@/lib/friendly-error-map-setup";
import type { MessageKey } from "@/lib/i18n";

/**
 * Exact server error text (lowercase, no final period) grouped by the friendly
 * message that replaces it. Keep entries in sync with `errorResponse(...)` and
 * `new AirinApiError(...)` text in apps/server when a route message changes.
 */
const SERVER_MESSAGES: Partial<Record<MessageKey, readonly string[]>> = {
  "errors.account.adminExists": ["admin user already exists"],
  "errors.account.adminOnly": ["airin is only available to org admins"],
  "errors.account.csrf": ["csrf validation failed"],
  "errors.account.currentPassword": ["current password is incorrect"],
  "errors.account.disabled": ["account disabled"],
  "errors.account.emailDomain": ["email domain is not allowed"],
  "errors.account.emailExists": ["an account with that email already exists"],
  "errors.account.emailInvalid": ["a valid email address is required"],
  "errors.account.eraseSelf": ["you cannot erase your own account"],
  "errors.account.invalidCredentials": ["invalid credentials"],
  "errors.account.inviteAccepted": ["invite has already been accepted"],
  "errors.account.inviteDomain": ["invalid invite domain"],
  "errors.account.inviteExpired": ["invite has expired"],
  "errors.account.inviteInvalid": [
    "this invite is no longer valid",
    "invite is no longer valid",
  ],
  "errors.account.invitePassword": ["password is required to accept an invite"],
  "errors.account.lastAdmin": [
    "cannot remove the last org admin",
    "cannot change role of the last org admin",
    "cannot disable the last active admin",
    "cannot erase the last active admin",
  ],
  "errors.account.memberName": [
    "member name is required",
    "member name is too long",
    "member name contains invalid characters",
  ],
  "errors.account.mfaCode": ["invalid mfa code"],
  "errors.account.mfaDone": ["mfa setup has already been completed"],
  "errors.account.mfaNotEnabled": ["mfa is not enabled"],
  "errors.account.mfaNotStarted": ["mfa setup has not started"],
  "errors.account.orgContext": [
    "organization context required",
    "organization context conflict",
  ],
  "errors.account.orgName": ["organization name is required"],
  "errors.account.orgNotFound": [
    "organization not found",
    "organization unavailable",
    "destination organization is unavailable",
  ],
  "errors.account.orgSlug": ["organization slug already exists"],
  "errors.account.passkeyExpired": ["passkey setup has expired"],
  "errors.account.passkeyFailed": ["passkey verification failed"],
  "errors.account.passkeyRegistered": ["passkey is already registered"],
  "errors.account.passwordShort": ["password must be at least 8 characters"],
  "errors.account.quotaAdmin": ["only a platform admin can change the quota"],
  "errors.account.reauth": ["reauthentication required"],
  "errors.account.role": ["invalid org role"],
  "errors.account.userNotFound": ["user not found"],
  "errors.input.addKeyFirst": ["add an api key before discovering models"],
  "errors.input.apiKey": ["enter an api key", "enter a valid api key"],
  "errors.input.busy": [
    "whatsapp settings are busy. try again",
    "teams settings are busy. try again",
    "google meet is busy",
  ],
  "errors.input.confirmation": [
    "restore confirmation is required",
    "confirmation does not match",
  ],
  "errors.input.connectFirst": ["connect the toolkit before syncing tools"],
  "errors.input.driveNotConnected": ["google drive is not connected"],
  "errors.input.envKey": ["this key is managed by the environment"],
  "errors.input.exportInvalid": [
    "archive is not an airin export",
    "archive is missing airin export manifest",
    "airin export manifest has an invalid shape",
    "airin export manifest is not valid json",
  ],
  "errors.input.fileName": [
    "invalid workspace path",
    "enter a valid file or folder name",
    "invalid skill file path",
  ],
  "errors.input.groupOnce": ["each agent can join a group once"],
  "errors.input.imageEmpty": [
    "image generation returned no image data",
    "image generation returned empty image data",
  ],
  "errors.input.inProgress": [
    "an upgrade is already running",
    "a data restore is already in progress",
  ],
  "errors.input.library": [
    "airin library request timed out",
    "airin library response was invalid",
    "airin library response is too large",
  ],
  "errors.input.meetUnavailable": [
    "google meet is temporarily unavailable",
    "google meet is unavailable",
  ],
  "errors.input.oauth": [
    "invalid oauth state",
    "missing oauth state",
    "missing oauth code or state",
    "mcp authorization did not complete",
  ],
  "errors.input.phone": ["enter a valid phone number"],
  "errors.input.promptRequired": [
    "prompt is required",
    "image prompt is required",
  ],
  "errors.input.promptTooLong": ["prompt is too long"],
  "errors.input.providerNotConfigured": ["provider is not configured"],
  "errors.input.quota": ["monthly llm quota reached"],
  "errors.input.selectFile": ["select a file"],
  "errors.input.selectModel": [
    "select a configured model",
    "model is required",
  ],
  "errors.input.skillManifest": ["skill directory does not contain skill.md"],
  "errors.input.telegramId": ["invalid telegram user id"],
  "errors.input.timezone": ["timezone is required"],
  "errors.input.transcription": ["audio transcription returned empty text"],
  "errors.input.uploadTooLarge": [
    "zip file exceeds the entry limits",
    "skill zip is too large",
    "skill contains too many files (max 500)",
    "skill file or directory is too large",
    "skill supporting files are too large",
    "skill file exceeds the size limit",
    "too many supporting files",
  ],
  "errors.input.webhookFirst": ["set the trigger to webhook first"],
  "errors.input.zipEmpty": [
    "zip file has no files",
    "zip file has no supported documents",
  ],
  "errors.input.zipInvalid": [
    "invalid zip archive",
    "invalid zip file",
    "invalid base64 zip data",
    "could not read the uploaded skill zip",
    "zip file contains an invalid path",
    "zip file contains duplicate paths",
    "archive entry path is empty or invalid",
  ],
  "errors.resource.agentNotFound": [
    "profile not found",
    "profile not found in this organization",
    "profile not found for this organization",
    "agent is unavailable",
    "shared agent is unavailable",
  ],
  "errors.resource.agentPrivate": ["this agent is private"],
  "errors.resource.agentsNotAllowed": ["you cannot use one of these agents"],
  "errors.resource.automationNotFound": [
    "automation not found",
    "automation run not found",
    "automation run record not found",
    "source run not found",
  ],
  "errors.resource.fileNotFound": ["file not found", "attachment not found"],
  "errors.resource.groupNotFound": ["group not found"],
  "errors.resource.knowledgeNotFound": [
    "knowledge document is unavailable",
    "knowledge base document not found",
    "agent knowledge is unavailable",
    "knowledge catalog is unavailable",
  ],
  "errors.resource.marketplaceNotFound": ["marketplace agent not found"],
  "errors.resource.nameConflict": [
    "conflicting tool names are assigned",
    "conflicting skill names are assigned",
  ],
  "errors.resource.pluginOwned": [
    "plugin-owned tools cannot be deleted",
    "plugin-owned skills cannot be edited",
    "plugin-owned skills cannot be deleted",
  ],
  "errors.resource.proposalNotFound": [
    "skill proposal not found",
    "skill suggestion not found",
    "org memory proposal not found",
  ],
  "errors.resource.proposalReviewed": [
    "this proposal was already reviewed",
    "only pending proposals can be approved",
    "only pending proposals can be rejected",
  ],
  "errors.resource.providerNotFound": ["provider not found"],
  "errors.resource.sessionNotFound": ["session not found"],
  "errors.resource.sharedReadOnly": [
    "shared agent configuration is read-only",
    "shared agent skills are read-only",
  ],
  "errors.resource.skillNotFound": [
    "skill not found",
    "skill is unavailable",
    "skill files are unavailable",
    "skill file is unavailable",
    "skill file not found",
    "skill version not found",
    "skill tool is unavailable",
  ],
  "errors.resource.stillRunning": [
    "source chat is still running",
    "source automation run is still running",
  ],
  "errors.resource.toolkitNotFound": ["composio toolkit not found"],
  "errors.resource.toolNotFound": [
    "tool not found",
    "tool is unavailable",
    "tool source is unavailable",
    "tool setup not found",
  ],
  "errors.resource.vaultNoteNotFound": ["vault note not found"],
  "errors.status.400": [
    "invalid request",
    "invalid request body",
    "invalid json in request body",
    "invalid query parameter",
    "invalid session request",
    "invalid session update",
    "invalid url encoding",
    "invalid cursor",
    "enter a valid value",
  ],
  "errors.status.401": [
    "authentication required",
    "browser session required",
    "browser session authentication required",
  ],
  "errors.status.403": ["forbidden", "you do not have permission to do that"],
  "errors.status.404": ["not found", "the requested resource was not found"],
  "errors.status.409": [
    "the request could not be completed because of a conflict",
  ],
  "errors.status.413": ["request body is too large", "request too large"],
  "errors.status.429": ["too many requests", "too many pending pairings"],
  "errors.status.server": [
    "an unexpected server error occurred",
    "the server encountered an error. try again or restart the airin server",
  ],
  "errors.status.unavailable": [
    "service unavailable",
    "database unavailable",
    "database is not ready",
    "the airin server is unavailable. make sure it is running",
  ],
  "errors.streamClosed": [
    "stream ended without a response",
    "the model connection closed before the reply finished. try again",
  ],
};

/** Machine codes sent as `code`, or as the whole message by the plugin host. */
const CODES: Partial<Record<MessageKey, readonly string[]>> = {
  "errors.plugin.busy": ["busy", "admission_closed", "workers_unavailable"],
  "errors.plugin.cancelled": ["cancelled"],
  "errors.plugin.digestMismatch": ["digest_mismatch"],
  "errors.plugin.incompatible": ["incompatible"],
  "errors.plugin.interrupted": ["interrupted"],
  "errors.plugin.inUse": ["in_use"],
  "errors.plugin.invalidManifest": ["invalid_manifest", "missing_manifest"],
  "errors.plugin.invalidPackage": [
    "invalid_package",
    "invalid_archive",
    "invalid_entry",
    "duplicate_entry",
    "unsupported_entry",
  ],
  "errors.plugin.invalidState": ["invalid_state"],
  "errors.plugin.missingFile": ["missing_referenced_file"],
  "errors.plugin.notEnabled": ["not_enabled"],
  "errors.plugin.notInstalled": ["not_installed"],
  "errors.plugin.packageUnavailable": ["package_unavailable"],
  "errors.plugin.quota": ["insufficient_quota"],
  "errors.plugin.tooLarge": ["archive_too_large", "expansion_limit"],
  "errors.plugin.unknownAction": ["unknown_action", "unknown_hook"],
  "errors.plugin.unsafePath": ["unsafe_path"],
  "errors.plugin.versionConflict": ["version_conflict"],
  "errors.status.400": ["invalid_input"],
  "errors.status.403": ["forbidden"],
  "errors.status.404": ["not_found"],
  "errors.status.409": ["stale_revision"],
  "errors.status.429": ["rate_limit_exceeded"],
};

function invert(
  ...catalogs: Partial<Record<MessageKey, readonly string[]>>[]
): ReadonlyMap<string, MessageKey> {
  const lookup = new Map<string, MessageKey>();

  for (const groups of catalogs) {
    for (const [key, texts] of Object.entries(groups)) {
      for (const text of texts ?? []) {
        // SAFETY: Object.entries widens keys to string; every key was typed as MessageKey above.
        lookup.set(text, key as MessageKey);
      }
    }
  }

  return lookup;
}

export const SERVER_MESSAGE_KEYS = invert(
  SERVER_MESSAGES,
  MORE_SERVER_MESSAGES,
  SETUP_SERVER_MESSAGES
);

export const ERROR_CODE_KEYS = invert(CODES);
