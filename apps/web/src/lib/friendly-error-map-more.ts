import type { MessageKey } from "@/lib/i18n";

/**
 * More exact server error text (lowercase, no final period): chats, provider
 * and integration setup, channels, skills, tools, memory, Company Vault and
 * Google Meet. Same rules as `SERVER_MESSAGES` in friendly-error-map.ts.
 */
export const MORE_SERVER_MESSAGES: Partial<
  Record<MessageKey, readonly string[]>
> = {
  "errors.account.adminDetails": [
    "admin name and email are required",
    "admin name is required",
    "organization and admin details are required",
  ],
  "errors.account.adminExists": [
    "setup import is only available before the first admin account is created",
  ],
  "errors.account.adminOnly": [
    "admin access required",
    "only org admins can automate an agent that has the email tool",
  ],
  "errors.account.alreadyMember": [
    "user is already a member of this organization",
  ],
  "errors.account.archiveFirst": [
    "archive the organization before deleting it permanently",
    "archive active teams before archiving their parent",
    "delete teams before deleting their parent",
  ],
  "errors.account.dashboardOnly": [
    "sign in through the dashboard to update your profile",
    "sign in through the dashboard to rotate the local auth token",
  ],
  "errors.account.emailChangeLink": [
    "email change link is invalid or has expired",
    "email change token is required",
  ],
  "errors.account.emailChangeUnavailable": [
    "changing your email needs a confirmation email, and email delivery is not configured. ask a platform admin to set up email, then try again",
  ],
  "errors.account.hasAccount": [
    "this person already has an airin account. send them an invite instead",
  ],
  "errors.account.inviteInvalid": ["invite token is required"],
  "errors.account.invitePending": [
    "an invite is already pending for this email",
  ],
  "errors.account.lastAdmin": [
    "cannot disable the last active admin of an organization",
    "cannot disable the last active platform admin",
  ],
  "errors.account.mfaDone": [
    "an authenticator is already enabled. disable it first",
  ],
  "errors.account.mfaEnforce": [
    "mfa must be enabled before it can be enforced",
  ],
  "errors.account.mfaEnroll": [
    "complete mfa enrollment before accessing this resource",
  ],
  "errors.account.orgSlugFormat": [
    "organization slug must use lowercase letters, numbers, and hyphens",
  ],
  "errors.account.passkeyRequired": ["passkey verification required"],
  "errors.account.resetLink": [
    "password reset token is invalid or has expired",
    "password reset token is required",
  ],
  "errors.chat.audio": [
    "audio data is empty",
    "audio data must be valid base64",
    "audio data and media type are required",
  ],
  "errors.chat.busy": [
    "a response is already in progress for this session",
    "wait for the current response before changing chat settings",
  ],
  "errors.chat.cancelled": ["turn cancelled"],
  "errors.chat.changed": [
    "session changed during compaction. try again",
    "session refresh failed. try again",
  ],
  "errors.chat.cliOnly": [
    "this chat runs in a local folder. continue it from the cli",
    "coding workspace is only available to the local cli",
    "the cli channel is only available to the local cli",
  ],
  "errors.chat.groupTurnEnded": ["this group turn has ended"],
  "errors.chat.incognitoClose": ["an incognito chat cannot be closed"],
  "errors.chat.noReply": [
    "stream ended before the model returned a reply",
    "server returned an empty stream",
  ],
  "errors.chat.previewTooLarge": [
    "this file exceeds the 8 mb preview limit. download it instead",
    "preview exceeds the byte limit",
  ],
  "errors.content.acpCommand": ["acp agent command is required"],
  "errors.content.agentIdFormat": [
    "profile id must start with a letter or number and use only letters, numbers, underscores, and hyphens (max 64 characters)",
  ],
  "errors.content.agentName": ["profile name is required"],
  "errors.content.airinUnavailable": [
    "airin is not available in this organization",
  ],
  "errors.content.builtInLocked": [
    "bundled system skills cannot be edited",
    "bundled system skills cannot be deleted",
  ],
  "errors.content.catalogRemoved": [
    "this model catalog was removed. reload the page",
    "unknown model catalog",
  ],
  "errors.content.chooseOrg": [
    "choose another organization",
    "destination organization is required",
  ],
  "errors.content.copyBlocked": [
    "airin cannot be cloned",
    "airin cannot be exported",
    "linked profile workspaces cannot be exported",
    "shared agents cannot be imported here",
  ],
  "errors.content.curatorDays": [
    "skill curator days must be positive integers with stale before archive and archive at most 3650 days",
  ],
  "errors.content.defaultAgent": [
    "the default profile can only be deleted when the organization has at least 3 profiles",
  ],
  "errors.content.meetBrowser": [
    "remove a connected browser before adding another",
  ],
  "errors.content.meetBusy": [
    "wait for google meet imports before archiving this organization",
    "stop google meet capture and wait for imports/transcription before backing up or restoring",
  ],
  "errors.content.meetDisabled": ["google meet is disabled"],
  "errors.content.meetDuration": [
    "meeting duration must be between 1 and 120 minutes",
  ],
  "errors.content.meetExtension": ["update the airin meet extension to v0.3"],
  "errors.content.meetFile": [
    "choose a markdown or supported audio file",
    "invalid file content or size",
    "markdown file must contain text",
  ],
  "errors.content.meetingActive": [
    "an active meeting already exists in this organization",
  ],
  "errors.content.meetingNotFound": ["meeting not found"],
  "errors.content.meetLink": [
    "use a google meet link such as https://meet.google.com/abc-defg-hij",
  ],
  "errors.content.meetStop": [
    "stop transcription before deleting this meeting",
  ],
  "errors.content.memoryBulletEmpty": ["memory bullet must not be empty"],
  "errors.content.memoryNoRevision": [
    "no previous org memory revision to restore",
  ],
  "errors.content.memoryTooLarge": [
    "org memory content exceeds the size limit",
  ],
  "errors.content.moveBusy": [
    "wait for active chats to finish before moving this profile",
  ],
  "errors.content.noAgents": [
    "no profiles exist for this organization. create a profile in the web dashboard first",
  ],
  "errors.content.noChanges": ["no skill changes provided"],
  "errors.content.noSpeech": [
    "no speech found in the audio file",
    "recording transcription returned no speech",
    "no audio found in the recording",
  ],
  "errors.content.notAssigned": [
    "skill is not assigned to this profile",
    "tool is not assigned to this profile",
  ],
  "errors.content.pairCode": ["this code is wrong or has expired"],
  "errors.content.publishBlocked": [
    "agent knowledge assignment is unpublished",
    "agent requires a team-local integration",
    "agent requires private profile knowledge",
    "agent requires team-local acp configuration",
    "agent skill assignments are unavailable or conflicting",
    "agent tool assignments are conflicting",
    "agent tool assignments are unavailable or conflicting",
  ],
  "errors.content.quotaLimit": [
    "monthly llm turn limit must be an integer from 0 to 1000000",
  ],
  "errors.content.quotaWarning": [
    "monthly llm warning percent must be an integer from 1 to 99",
  ],
  "errors.content.recordingDownload": [
    "recording download failed",
    "recording download was empty",
    "invalid recording download",
    "composio returned no recording data",
  ],
  "errors.content.recordingNotFound": [
    "recording not found in your connected accounts",
  ],
  "errors.content.recordingTooLarge": [
    "recording is too large",
    "recording is larger than 1 gib",
    "recording must be at most two hours",
  ],
  "errors.content.sharedTeam": ["shared agents require a team"],
  "errors.content.skillChanged": [
    "skill code changed since review was requested",
  ],
  "errors.content.skillDescription": ["skill description is required"],
  "errors.content.skillName": ["skill name is required"],
  "errors.content.skillSource": [
    "a github url, npx skills add command, or zip file is required",
    "the npx skills add source must be a public github repository",
  ],
  "errors.content.skillSync": [
    "skill was created but could not be discovered",
    "skill was created but could not be synced",
  ],
  "errors.content.skillsShDown": [
    "skills.sh is unavailable. install from a github url instead",
  ],
  "errors.content.sourceTooLarge": [
    "each source file must be 1.5 mb or smaller",
  ],
  "errors.content.sourceUpload": [
    "higgsfield rejected the source file upload",
    "source file upload to higgsfield timed out",
  ],
  "errors.content.sourceUrl": ["source media urls must be https:// links"],
  "errors.content.teamName": ["invalid team name or slug"],
  "errors.content.teamSetup": [
    "team workspace setup failed. retry the selection",
    "team setup could not complete",
  ],
  "errors.content.teamUnavailable": [
    "team is unavailable",
    "team admin is unavailable",
    "team summary is unavailable",
  ],
  "errors.content.toolDescription": ["tool description is required"],
  "errors.content.toolKey": [
    "the api key is missing. configure the tool before using it",
  ],
  "errors.content.toolKeyUnsupported": [
    "only custom javascript or python tools take an api key",
  ],
  "errors.content.toolName": ["tool name is required"],
  "errors.content.toolSetupApproval": ["tool setup is not approved"],
  "errors.content.toolSetupExpired": ["tool setup expired"],
  "errors.content.vaultExists": ["a vault note with this slug already exists"],
  "errors.content.vaultTitle": ["vault note title is required"],
  "errors.input.addKeyFirst": [
    "add an api key before discovering fireworks models",
    "add an api key before discovering ollama cloud models",
    "add an api key and account id before discovering cloudflare models",
    "an api key and account id are required to discover cloudflare models",
    "api key is required to discover fireworks models",
    "api key is required to discover netra models",
  ],
  "errors.input.apiKey": [
    "a kernel api key is required",
    "composio api key is required",
  ],
  "errors.input.confirmation": ["import confirmation is required"],
  "errors.input.envKey": [
    "this password is managed by the environment",
    "this secret is managed by the environment",
  ],
  "errors.input.inProgress": [
    "packages for this skill are already being installed",
    "this case is already rerunning",
  ],
  "errors.input.oauth": ["no mcp authorization is in progress for this server"],
  "errors.input.packInvalid": [
    "archive is missing the airin profile pack manifest",
    "archive is not an airin profile pack",
    "airin profile pack manifest is not valid json",
    "invalid profile pack manifest shape",
  ],
  "errors.input.searchTerm": [
    "enter a search term between 1 and 200 characters",
    "query is required",
  ],
  "errors.input.selectFile": [
    "import archive data is required",
    "zip data is required",
    "choose a skill code file to review",
  ],
  "errors.network": [
    "could not reach the airin server. make sure it is running",
  ],
  "errors.provider.model": [
    "the selected netra model is not available to this api key",
  ],
  "errors.provider.timeout": ["higgsfield generation timed out. try again"],
  "errors.resource.agentNotFound": [
    "the connection owner is unavailable",
    "no default profile exists for this organization",
  ],
  "errors.resource.knowledgeNotFound": [
    "shared knowledge base document is not attached to this profile",
  ],
  "errors.resource.nameConflict": [
    "a different skill with this name is assigned",
    "conflicting skill tool names are assigned",
  ],
  "errors.resource.pluginOwned": ["plugin-owned skills cannot be archived"],
  "errors.resource.providerNotFound": [
    "chatgpt provider not found",
    "grok provider not found",
  ],
  "errors.resource.skillNotFound": [
    "shared agent skills are unavailable",
    "shared skill code is unavailable",
  ],
  "errors.resource.toolkitNotFound": [
    "composio toolkit not found for this organization",
  ],
  "errors.resource.toolNotFound": [
    "tool not available in this organization",
    "tool configuration is unavailable",
    "shared tool workspace is unavailable",
  ],
  "errors.status.400": [
    "invalid session order",
    "invalid rename request",
    "invalid file pin",
    "invalid item id",
    "invalid message id",
    "invalid meeting input",
    "invalid transcript cursor",
    "invalid audit event query",
    "invalid waitlist query",
    "invalid slack settings",
    "invalid user id",
    "invalid team request id",
    "invalid filename",
    "unknown channel",
    "unknown meeting action",
  ],
  "errors.status.403": [
    "member access required",
    "organization membership required",
  ],
  "errors.status.404": [
    "profile avatar not found",
    "group image not found",
    "message not found",
    "regression case not found",
    "regression case run not found",
    "org memory history revision not found",
    "pinned fact not found",
  ],
  "errors.status.409": [
    "destination already contains profile data",
    "team request already has another result",
    "the group memory changed since you opened it. reload it and try again",
  ],
  "errors.status.unavailable": [
    "secret store is not ready",
    "tool secret store is not ready",
    "transcription is unavailable",
    "recording import is unavailable",
  ],
  "errors.streamClosed": [
    "the client closed the request",
    "the connection closed before the agent finished. restart the airin server, then try again. long automations can take a minute or more",
  ],
};
