import type {
  CreateMcpServerRequest,
  ListMcpServersResponse,
  McpHttpConfig,
  McpServerConfig,
  McpServerDetail,
  McpServerResponse,
  McpServerSummary,
  McpStdioConfig,
  McpTransport,
  ProfileRef,
  TestMcpServerResponse,
  UpdateMcpServerRequest,
} from "@airin/core";
import { AirinApiError, createId } from "@airin/core";
import { isPreinstalledMcpServerId } from "@airin/core/mcp/preinstalled";
import type {
  DatabaseAdapter,
  StoredMcpServerRecord,
  StoredProfileRecord,
} from "@airin/db";
import {
  auth,
  UnauthorizedError,
} from "@modelcontextprotocol/sdk/client/auth.js";
import {
  isMcpReconnectableError,
  type JsonValue,
  type McpClientManager,
  type McpToolArguments,
  toCachedMcpToolSummaries,
} from "./mcp-client-manager";
import { assertPublicMcpUrl, mcpFetchFor } from "./mcp-fetch";
import {
  type McpOAuthGrant,
  McpServerOAuthProvider,
  readMcpOAuthGrant,
  type StoredMcpHttpConfig,
  serverAdvertisesOAuth,
} from "./mcp-oauth";
import { withClaimedOAuthState } from "./oauth-callback-claim";

const INVALID_OAUTH_CALLBACK_MESSAGE =
  "This sign-in link is no longer valid. Start it again from the MCP page.";

const AUTHORIZATION_REQUIRED_MESSAGE =
  "This server signs in with a browser. Add it, then approve the sign-in to connect.";

export interface McpConnectOptions {
  /** Origin the OAuth callback is reachable at; omitted means no OAuth. */
  callbackBaseUrl?: string;
  /**
   * Whether this caller may start a fresh sign-in. False for startup and other
   * unattended reconnects: they should refresh a grant they already have, not
   * spend discovery on a link nobody will open, and not replace the state an
   * operator is in the middle of using.
   */
  reauthorize?: boolean;
}

function buildOAuthProvider(
  server: Pick<StoredMcpServerRecord, "config" | "id" | "transport">,
  options: McpConnectOptions,
  persist: (grant: McpOAuthGrant) => Promise<void>
): McpServerOAuthProvider | undefined {
  const grant = readMcpOAuthGrant(server.config);
  // A reconnect has no request to read an origin from; the grant remembers the
  // one it was issued for, and a token refresh needs no redirect anyway.
  const callbackBaseUrl = options.callbackBaseUrl ?? grant?.callbackBaseUrl;

  if (server.transport !== "http" || !callbackBaseUrl) {
    return;
  }

  const provider = new McpServerOAuthProvider(
    server.id,
    callbackBaseUrl,
    grant,
    persist
  );

  if (options.reauthorize === false && !provider.hasTokens()) {
    return;
  }

  return provider;
}

/**
 * Some servers answer initialize and tools/list anonymously and refuse only
 * the tool call, so a connect never meets the 401 that starts a sign-in. When
 * one is wanted, start it up front and throw what the transport would have,
 * so the caller's authorization branch takes it from there.
 */
async function signInBeforeConnect(
  provider: McpServerOAuthProvider,
  server: Pick<StoredMcpServerRecord, "config" | "orgId">
): Promise<void> {
  const serverUrl = resolveMcpConfig("http", server.config).url;

  if (!(await serverAdvertisesOAuth(serverUrl, server.orgId))) {
    return;
  }

  if (
    (await auth(provider, {
      fetchFn: mcpFetchFor(server.orgId),
      serverUrl,
    })) === "REDIRECT"
  ) {
    throw new UnauthorizedError();
  }
}

function withOAuthGrant(
  config: StoredMcpServerRecord["config"],
  grant?: McpOAuthGrant
) {
  if (!grant) {
    return config;
  }

  const record = readUnknownRecord(config);

  if (!record?.has("url")) {
    throw new Error("OAuth grants require an HTTP MCP server config.");
  }

  return { ...Object.fromEntries(record), oauth: grant };
}

/**
 * Who acts on MCP servers. A platform admin reaches every server. An org admin
 * reaches only the servers its org owns, and may only point them at public
 * http(s) hosts: stdio runs a command on the install, and loopback or private
 * addresses reach the install's own network.
 */
export type McpAccess = { kind: "platform" } | { kind: "org"; orgId: string };

export const PLATFORM_MCP_ACCESS: McpAccess = { kind: "platform" };

function ownerOrgId(access: McpAccess): string | null {
  return access.kind === "org" ? access.orgId : null;
}

async function assertOrgMayUse(
  access: McpAccess,
  transport: McpTransport,
  config: McpServerConfig
): Promise<void> {
  if (access.kind !== "org") {
    return;
  }

  if (transport !== "http") {
    throw invalidMcpServerRequest(
      "Organization admins can add HTTP MCP servers only."
    );
  }

  // `env` is for stdio processes; on an HTTP server it is only read by
  // install features (the Tapinall catalog), never by the transport.
  if ("env" in config) {
    throw invalidMcpServerRequest(
      "HTTP MCP servers take headers, not environment variables."
    );
  }

  try {
    await assertPublicMcpUrl(resolveMcpConfig("http", config).url);
  } catch (error) {
    throw invalidMcpServerRequest(
      error instanceof Error ? error.message : String(error)
    );
  }
}

export class McpService {
  constructor(
    private readonly db: DatabaseAdapter,
    private readonly manager: McpClientManager
  ) {}

  /** Servers a platform admin added for the whole install: no owning org. */
  async listInstallServers(): Promise<McpServerSummary[]> {
    const servers = await this.db.listMcpServers();

    return servers
      .filter((server) => !server.orgId)
      .map((server) => toMcpServerSummary(this.withLiveStatus(server)));
  }

  async listServers(
    access: McpAccess = PLATFORM_MCP_ACCESS
  ): Promise<ListMcpServersResponse> {
    const servers = await this.db.listMcpServers(
      access.kind === "org" ? access.orgId : undefined
    );

    const profileCounts = await this.db.listMcpServerProfileCounts();

    return {
      servers: servers.map((server) =>
        toMcpServerSummary(
          this.withLiveStatus(server),
          profileCounts[server.id] ?? 0
        )
      ),
    };
  }

  async getServer(
    serverId: string,
    access: McpAccess = PLATFORM_MCP_ACCESS
  ): Promise<McpServerResponse> {
    const server = await this.requireServer(serverId, access);
    const profileCounts = await this.db.listMcpServerProfileCounts();

    return {
      server: toMcpServerDetail(
        this.withLiveStatus(server),
        profileCounts[serverId] ?? 0
      ),
    };
  }

  async createServer(
    request: CreateMcpServerRequest,
    options: McpConnectOptions = {},
    access: McpAccess = PLATFORM_MCP_ACCESS
  ): Promise<McpServerResponse> {
    const name = request.name.trim();

    if (!name) {
      throw invalidMcpServerRequest("MCP server name is required.");
    }

    const transport = normalizeTransport(request.transport);
    validateConfig(transport, request.config);
    await assertOrgMayUse(access, transport, request.config);

    const existing = await this.db.getMcpServerByName(name, ownerOrgId(access));

    if (existing) {
      throw new AirinApiError(`MCP server already exists: ${name}`, 409);
    }

    const now = new Date().toISOString();

    let record: StoredMcpServerRecord = {
      cachedTools: [],
      config: request.config,
      createdAt: now,
      enabled: request.enabled ?? true,
      id: createId("mcp"),
      lastError: null,
      name,
      orgId: ownerOrgId(access),
      status: "disconnected",
      transport,
      updatedAt: now,
    };

    // Connect before persisting so a failed initial connection is a client
    // error (4xx) and never leaves a broken server row behind.
    if (request.connect !== false && record.enabled) {
      // A grant started here has no row to write to yet, so it is captured and
      // stored with the record below.
      let grant: McpOAuthGrant | undefined;

      const provider = buildOAuthProvider(record, options, async (next) => {
        grant = next;
      });

      try {
        if (request.signIn && provider) {
          await signInBeforeConnect(provider, record);
        }

        const cachedTools = await this.manager.connect(
          record,
          provider ? { authProvider: provider } : undefined
        );

        record = { ...record, cachedTools, status: "connected" };
      } catch (error) {
        if (!provider?.authorizationUrl) {
          const message =
            error instanceof Error ? error.message : String(error);

          throw new AirinApiError(
            `Could not connect MCP server "${name}": ${message}`,
            422
          );
        }

        // Authorization is a step, not a failure: keep the row so the callback
        // has something to complete, and say so in the status rather than
        // reporting a connection error the operator cannot fix by editing.
        record = {
          ...record,
          config: withOAuthGrant(record.config, grant),
          lastError: null,
          status: "needs_auth",
        };
        await this.db.upsertMcpServer(record);

        return {
          authorizationUrl: provider.authorizationUrl,
          server: toMcpServerDetail(record),
        };
      }
    }

    await this.db.upsertMcpServer(record);

    return { server: toMcpServerDetail(record) };
  }

  async updateServer(
    serverId: string,
    request: UpdateMcpServerRequest,
    access: McpAccess = PLATFORM_MCP_ACCESS
  ): Promise<McpServerResponse> {
    const server = await this.requireServer(serverId, access);
    const nextName = request.name?.trim() ?? server.name;

    if (!nextName) {
      throw new Error("MCP server name is required.");
    }

    if (nextName !== server.name) {
      const existing = await this.db.getMcpServerByName(
        nextName,
        server.orgId ?? null
      );

      if (existing && existing.id !== serverId) {
        throw new Error(`MCP server already exists: ${nextName}`);
      }
    }

    const transportChanged =
      request.transport !== undefined && request.transport !== server.transport;

    const transport = request.transport ?? server.transport;

    const config = request.config
      ? transportChanged
        ? request.config
        : mergeMcpConfig(
            transport,
            resolveMcpConfig(server.transport, server.config),
            request.config
          )
      : resolveMcpConfig(server.transport, server.config);

    if (request.transport !== undefined) {
      validateTransport(transport);
    }

    validateConfig(transport, config);
    await assertOrgMayUse(access, transport, config);

    const updated: StoredMcpServerRecord = {
      ...server,
      config,
      enabled: request.enabled ?? server.enabled,
      name: nextName,
      transport,
      updatedAt: new Date().toISOString(),
    };

    const configChanged =
      JSON.stringify(server.config) !== JSON.stringify(config) ||
      server.transport !== transport;

    const enabledChanged = updated.enabled !== server.enabled;

    if (configChanged || enabledChanged) {
      await this.manager.disconnect(serverId);
      updated.status = "disconnected";
      updated.lastError = null;
    }

    await this.db.upsertMcpServer(updated);

    return this.getServer(serverId);
  }

  async deleteServer(
    serverId: string,
    force = false,
    access: McpAccess = PLATFORM_MCP_ACCESS
  ): Promise<void> {
    const server = await this.requireServer(serverId, access);

    if (isPreinstalledMcpServerId(server.id)) {
      throw new Error(
        `Preinstalled MCP server "${server.name}" cannot be deleted.`
      );
    }

    const profiles = await this.db.listProfilesForMcpServer(serverId);

    if (profiles.length > 0 && !force) {
      const profileRefs = toProfileRefs(profiles);
      throw new AirinApiError(
        formatMcpServerInUseMessage(profileRefs),
        409,
        undefined,
        profileRefs
      );
    }

    await this.manager.disconnect(serverId);

    const deleted = await this.db.deleteMcpServer(serverId);

    if (!deleted) {
      throw new Error("MCP server not found.");
    }
  }

  async connectServer(
    serverId: string,
    options: McpConnectOptions = {},
    access: McpAccess = PLATFORM_MCP_ACCESS
  ): Promise<McpServerResponse> {
    const server = await this.requireServer(serverId, access);

    if (!server.enabled) {
      throw new Error(`MCP server "${server.name}" is disabled.`);
    }

    // The host may resolve elsewhere than when it was saved.
    await assertOrgMayUse(
      access,
      server.transport,
      resolveMcpConfig(server.transport, server.config)
    );

    const provider = buildOAuthProvider(server, options, (grant) =>
      this.saveOAuthGrant(serverId, grant)
    );

    // A grant without tokens is a sign-in that was started and never finished.
    const grant = readMcpOAuthGrant(server.config);
    const signInPending = grant !== undefined && !grant.tokens;

    // Nobody is here to open a link, and an anonymous connection would hide
    // that the sign-in is still owed.
    if (signInPending && !provider) {
      return { server: toMcpServerDetail(server) };
    }

    try {
      if (signInPending && provider) {
        await signInBeforeConnect(provider, server);
      }

      const cachedTools = await this.manager.connect(
        server,
        provider ? { authProvider: provider } : undefined
      );

      const updated: StoredMcpServerRecord = {
        ...server,
        cachedTools,
        lastError: null,
        status: "connected",
        updatedAt: new Date().toISOString(),
      };

      await this.db.upsertMcpServer(updated);

      return { server: toMcpServerDetail(updated) };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const authorizationUrl = provider?.authorizationUrl;
      // Re-read: the provider persisted the pending grant during the attempt,
      // and the record this method started from predates it.
      const stored = (await this.db.getMcpServer(serverId)) ?? server;

      const updated: StoredMcpServerRecord = {
        ...stored,
        lastError: authorizationUrl ? null : message,
        status: authorizationUrl ? "needs_auth" : "error",
        updatedAt: new Date().toISOString(),
      };

      await this.db.upsertMcpServer(updated);

      if (authorizationUrl) {
        return { authorizationUrl, server: toMcpServerDetail(updated) };
      }

      throw new Error(message);
    }
  }

  /**
   * Finishes the browser half of the flow: the provider redirected the operator
   * back with a code, which is exchanged for tokens before reconnecting.
   */
  completeOAuth(
    serverId: string,
    options: { code: string; state: string; callbackBaseUrl: string }
  ): Promise<McpServerResponse> {
    return withClaimedOAuthState(
      `mcp:${serverId}:${options.state}`,
      () => new AirinApiError(INVALID_OAUTH_CALLBACK_MESSAGE, 400),
      () => this.completeClaimedOAuth(serverId, options)
    );
  }

  private async completeClaimedOAuth(
    serverId: string,
    options: { code: string; state: string; callbackBaseUrl: string }
  ): Promise<McpServerResponse> {
    // One message for a wrong id, a server that never started a flow and a
    // wrong state: this endpoint is public, so it says nothing about which
    // server ids exist.
    const server = await this.db.getMcpServer(serverId);

    if (!server || server.transport !== "http") {
      throw new AirinApiError(INVALID_OAUTH_CALLBACK_MESSAGE, 400);
    }

    // The base the flow actually started from wins: the token exchange must
    // repeat that redirect_uri verbatim.
    const pending = readMcpOAuthGrant(server.config);
    const callbackBaseUrl = pending?.callbackBaseUrl ?? options.callbackBaseUrl;

    const provider = buildOAuthProvider(server, { callbackBaseUrl }, (grant) =>
      this.saveOAuthGrant(serverId, grant)
    );

    if (!provider?.matchesPendingState(options.state)) {
      throw new AirinApiError(INVALID_OAUTH_CALLBACK_MESSAGE, 400);
    }

    const config = resolveMcpConfig("http", server.config);

    const result = await auth(provider, {
      authorizationCode: options.code,
      fetchFn: mcpFetchFor(server.orgId),
      serverUrl: config.url,
    });

    if (result !== "AUTHORIZED") {
      throw new AirinApiError("MCP authorization did not complete.", 400);
    }

    return this.connectServer(serverId, { callbackBaseUrl });
  }

  private async saveOAuthGrant(
    serverId: string,
    grant: McpOAuthGrant
  ): Promise<void> {
    const server = await this.db.getMcpServer(serverId);

    if (!server) {
      return;
    }

    await this.db.upsertMcpServer({
      ...server,
      config: withOAuthGrant(server.config, grant),
      updatedAt: new Date().toISOString(),
    });
  }

  async syncServer(
    serverId: string,
    options: McpConnectOptions = {},
    access: McpAccess = PLATFORM_MCP_ACCESS
  ): Promise<McpServerResponse> {
    await this.requireServer(serverId, access);
    await this.manager.disconnect(serverId);

    return this.connectServer(serverId, options, access);
  }

  async testServer(
    transport: McpTransport,
    config: McpServerConfig,
    serverId?: string,
    access: McpAccess = PLATFORM_MCP_ACCESS
  ): Promise<TestMcpServerResponse> {
    const normalizedTransport = normalizeTransport(transport);

    const existing = serverId
      ? await this.requireServer(serverId, access)
      : null;

    // A saved server keeps its owner's address rules, whoever tests it.
    const owner = existing ? (existing.orgId ?? null) : ownerOrgId(access);

    const resolvedConfig = existing
      ? mergeMcpConfig(
          normalizedTransport,
          resolveMcpConfig(normalizedTransport, existing.config),
          config
        )
      : config;

    validateConfig(normalizedTransport, resolvedConfig);
    await assertOrgMayUse(access, normalizedTransport, resolvedConfig);

    try {
      const tools = await this.manager.testConnection(
        normalizedTransport,
        resolvedConfig,
        owner
      );

      return {
        ok: true,
        toolCount: tools.length,
        tools: toCachedMcpToolSummaries(tools),
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);

      const requiresAuthorization =
        normalizedTransport === "http" &&
        "url" in resolvedConfig &&
        (await serverAdvertisesOAuth(resolvedConfig.url, owner));

      const response: TestMcpServerResponse = {
        error: requiresAuthorization ? AUTHORIZATION_REQUIRED_MESSAGE : message,
        ok: false,
        toolCount: 0,
        tools: [],
      };

      if (requiresAuthorization) {
        response.requiresAuthorization = true;
      }

      return response;
    }
  }

  /**
   * Calls a tool on a profile's server, connecting first when the connection is
   * missing or has dropped. Retries once on a new connection when the server
   * did not run the request (for example it restarted and lost the session).
   */
  async callTool(
    server: StoredMcpServerRecord,
    toolName: string,
    input: McpToolArguments,
    orgId: string | undefined,
    profileId: string
  ): Promise<JsonValue> {
    const stdio = server.transport === "stdio";

    for (let attempt = 1; ; attempt++) {
      await this.ensureConnected(server, orgId, profileId);

      try {
        return await this.manager.callTool(
          server.id,
          server.transport,
          toolName,
          input,
          stdio ? profileId : undefined,
          stdio ? orgId : undefined
        );
      } catch (error) {
        if (attempt > 1 || !isMcpReconnectableError(error)) {
          throw error;
        }

        await this.manager.dropConnection(
          server.id,
          server.transport,
          stdio ? profileId : undefined,
          stdio ? orgId : undefined
        );
      }
    }
  }

  private async ensureConnected(
    server: StoredMcpServerRecord,
    orgId: string | undefined,
    profileId: string
  ): Promise<void> {
    if (server.transport === "stdio") {
      if (!orgId) {
        throw new Error("Profile organization is missing for stdio MCP.");
      }

      await this.manager.ensureConnected(server, orgId, profileId);

      return;
    }

    if (this.manager.isConnected(server.id, server.transport)) {
      return;
    }

    if (server.status === "needs_auth") {
      throw new Error(
        `MCP server "${server.name}" needs sign-in. Connect it on the MCP page.`
      );
    }

    await this.connectServer(server.id, { reauthorize: false });
  }

  /**
   * The stored status is written at connect time. An HTTP connection lives in
   * memory, so a restart or a dropped stream leaves the row saying connected.
   */
  private withLiveStatus(server: StoredMcpServerRecord): StoredMcpServerRecord {
    if (
      server.transport === "http" &&
      server.status === "connected" &&
      !this.manager.isConnected(server.id, server.transport)
    ) {
      return { ...server, status: "disconnected" };
    }

    return server;
  }

  async connectEnabledServers(options: McpConnectOptions = {}): Promise<void> {
    const servers = await this.db.listMcpServers();

    for (const server of servers) {
      if (!server.enabled || server.transport === "stdio") {
        // Stdio connections are profile-scoped; defer them until a profile
        // calls a tool.
        continue;
      }

      try {
        await this.connectServer(server.id, options);
      } catch (error) {
        console.warn(
          `Could not connect MCP server "${server.name}":`,
          error instanceof Error ? error.message : error
        );
      }
    }
  }

  async assignServerToProfile(
    profileId: string,
    serverId: string
  ): Promise<void> {
    const profile = await this.db.getProfile(profileId);

    if (!profile) {
      throw new Error("Profile not found.");
    }

    await this.requireServer(serverId);
    await this.db.assignMcpServerToProfile(profileId, serverId);
  }

  async unassignServerFromProfile(
    profileId: string,
    serverId: string
  ): Promise<void> {
    const profile = await this.db.getProfile(profileId);

    if (!profile) {
      throw new Error("Profile not found.");
    }

    const removed = await this.db.unassignMcpServerFromProfile(
      profileId,
      serverId
    );

    if (!removed) {
      throw new Error("MCP server is not assigned to this profile.");
    }
  }

  async getStatusSummary(): Promise<{
    serverCount: number;
    connectedCount: number;
    assignedProfileCount: number;
  }> {
    const servers = await this.db.listMcpServers();

    return {
      assignedProfileCount: await this.db.countProfileMcpAssignments(),
      connectedCount: this.manager.getConnectedCount(),
      serverCount: servers.length,
    };
  }

  private async requireServer(
    serverId: string,
    access: McpAccess = PLATFORM_MCP_ACCESS
  ): Promise<StoredMcpServerRecord> {
    const server = await this.db.getMcpServer(serverId);

    // Another org's server answers like a missing one, so ids cannot be probed.
    if (!server || (access.kind === "org" && server.orgId !== access.orgId)) {
      throw new Error("MCP server not found.");
    }

    return server;
  }
}

function toMcpServerSummary(
  server: StoredMcpServerRecord,
  assignedProfileCount?: number
): McpServerSummary {
  return {
    assignedProfileCount,
    createdAt: server.createdAt,
    enabled: server.enabled,
    id: server.id,
    lastError: server.lastError,
    name: server.name,
    status: server.status,
    toolCount: server.cachedTools.length,
    transport: server.transport,
    updatedAt: server.updatedAt,
  };
}

function toMcpServerDetail(
  server: StoredMcpServerRecord,
  assignedProfileCount?: number
): McpServerDetail {
  return {
    ...toMcpServerSummary(server, assignedProfileCount),
    cachedTools: toCachedMcpToolSummaries(server.cachedTools),
    config: redactMcpConfig(server.transport, server.config),
    usesOAuth: Boolean(readMcpOAuthGrant(server.config)),
  };
}

function toProfileRefs(profiles: StoredProfileRecord[]): ProfileRef[] {
  return profiles.map((profile) => ({ id: profile.id, name: profile.name }));
}

function formatMcpServerInUseMessage(profiles: ProfileRef[]): string {
  const names = profiles.map((profile) => profile.name).join(", ");

  if (profiles.length === 1) {
    return `MCP server is assigned to profile "${names}". Unassign it on the Profiles page before deleting.`;
  }

  return `MCP server is assigned to ${profiles.length} profiles (${names}). Unassign it from each profile before deleting.`;
}

const REDACTED_SECRET_VALUE = "••••••••";

function resolveMcpConfig(
  transport: "http",
  config: StoredMcpServerRecord["config"]
): StoredMcpHttpConfig;
function resolveMcpConfig(
  transport: "stdio",
  config: StoredMcpServerRecord["config"]
): McpStdioConfig;
function resolveMcpConfig(
  transport: McpTransport,
  config: StoredMcpServerRecord["config"]
): McpServerConfig;
function resolveMcpConfig(
  transport: McpTransport,
  config: StoredMcpServerRecord["config"]
): McpServerConfig {
  const record = readUnknownRecord(config);

  if (transport === "http") {
    const resolved: StoredMcpHttpConfig = {
      headers: readStringRecord(record?.get("headers")),
      url: readString(record?.get("url")) ?? "",
    };

    const grant = readMcpOAuthGrant(config);

    if (grant) {
      resolved.oauth = grant;
    }

    return resolved;
  }

  return {
    args: readStringArray(record?.get("args")),
    command: readString(record?.get("command")) ?? "",
    env: readStringRecord(record?.get("env")),
  };
}

function mergeMcpConfig(
  transport: McpTransport,
  previous: McpServerConfig,
  next: McpServerConfig
): McpServerConfig {
  if (transport === "http" && "url" in previous && "url" in next) {
    return mergeMcpHttpConfig(previous, next);
  }

  if ("command" in previous && "command" in next) {
    return mergeMcpStdioConfig(previous, next);
  }

  throw invalidMcpServerRequest("MCP server config does not match transport.");
}

function mergeMcpHttpConfig(
  previous: McpHttpConfig,
  next: McpHttpConfig
): StoredMcpHttpConfig {
  const url = next.url?.trim() || previous.url;
  // An OAuth grant belongs to one endpoint, so it survives every edit except
  // moving the server somewhere else.
  const grant = url === previous.url ? readMcpOAuthGrant(previous) : undefined;

  const merged: StoredMcpHttpConfig = {
    headers: mergeRedactedStringRecord(previous.headers, next.headers),
    url,
  };

  if (grant) {
    merged.oauth = grant;
  }

  return merged;
}

function mergeMcpStdioConfig(
  previous: McpStdioConfig,
  next: McpStdioConfig
): McpStdioConfig {
  const command = next.command?.trim() || previous.command;

  return {
    args:
      next.args === undefined ? previous.args : normalizeStringArray(next.args),
    command,
    env: mergeRedactedStringRecord(previous.env, next.env),
  };
}

function mergeRedactedStringRecord(
  previous: Record<string, string> | undefined,
  next: Record<string, string> | undefined
): Record<string, string> | undefined {
  if (!next) {
    return previous;
  }

  const previousRecord = previous ?? {};
  const merged: Record<string, string> = {};

  for (const [key, nextValue] of Object.entries(next)) {
    const trimmedKey = key.trim();

    if (!trimmedKey) {
      continue;
    }

    const trimmedValue = nextValue.trim();

    if (!trimmedValue) {
      if (trimmedKey in previousRecord) {
        merged[trimmedKey] = previousRecord[trimmedKey]!;
      }

      continue;
    }

    if (
      trimmedValue === REDACTED_SECRET_VALUE &&
      trimmedKey in previousRecord
    ) {
      merged[trimmedKey] = previousRecord[trimmedKey]!;
      continue;
    }

    merged[trimmedKey] = trimmedValue;
  }

  return Object.keys(merged).length > 0 ? merged : undefined;
}

function normalizeStringArray(
  value: string[] | undefined
): string[] | undefined {
  if (!value) {
    return;
  }

  const items = value.map((entry) => entry.trim()).filter(Boolean);

  return items.length > 0 ? items : undefined;
}

function redactMcpConfig<T>(
  transport: McpTransport,
  config: T
): McpServerConfig {
  const parsed = resolveMcpConfig(transport, config);

  if (transport === "stdio" && "command" in parsed) {
    return {
      args: parsed.args,
      command: parsed.command,
      env: redactStringRecord(parsed.env),
    };
  }

  if (!("url" in parsed)) {
    return { command: "" };
  }

  return {
    headers: redactStringRecord(parsed.headers),
    url: parsed.url,
  };
}

function redactStringRecord(
  value: Record<string, string> | undefined
): Record<string, string> | undefined {
  if (!value) {
    return;
  }

  const redacted: Record<string, string> = {};

  for (const [key, entry] of Object.entries(value)) {
    redacted[key] = entry ? REDACTED_SECRET_VALUE : entry;
  }

  return redacted;
}

function invalidMcpServerRequest(message: string): AirinApiError {
  return new AirinApiError(message, 400);
}

function normalizeTransport(transport: string | undefined): McpTransport {
  const value = transport?.trim().toLowerCase();

  if (value === "http") {
    return "http";
  }

  if (value === "stdio" || value === "command") {
    return "stdio";
  }

  throw invalidMcpServerRequest('MCP transport must be "http" or "stdio".');
}

function validateTransport(
  transport: string
): asserts transport is McpTransport {
  normalizeTransport(transport);
}

function validateConfig(
  transport: McpTransport,
  config: McpServerConfig
): void {
  if (transport === "http") {
    const url = "url" in config ? config.url : undefined;

    if (!(isString(url) && url.trim())) {
      throw invalidMcpServerRequest("HTTP MCP servers require config.url.");
    }

    try {
      new URL(url);
    } catch {
      throw invalidMcpServerRequest(`Invalid MCP server URL: ${url}`);
    }

    return;
  }

  const command = "command" in config ? config.command : undefined;

  if (!(isString(command) && command.trim())) {
    throw invalidMcpServerRequest("stdio MCP servers require config.command.");
  }
}

function readUnknownRecord<T>(value: T): Map<string, unknown> | undefined {
  if (!(value instanceof Object)) {
    return;
  }

  return new Map(Object.entries(value));
}

function readString<T>(value: T): (T & string) | undefined {
  // SAFETY: The object tag check confirms the input uses the string representation.
  return Object.prototype.toString.call(value) === "[object String]"
    ? (value as T & string)
    : undefined;
}

function readStringRecord<T>(value: T): Record<string, string> | undefined {
  const record = readUnknownRecord(value);

  if (!record) {
    return;
  }

  const result: Record<string, string> = {};

  for (const [key, entry] of record) {
    const parsed = readString(entry);

    if (parsed !== undefined) {
      result[key] = parsed;
    }
  }

  return result;
}

function readStringArray<T>(value: T): string[] | undefined {
  if (!Array.isArray(value)) {
    return;
  }

  return value.flatMap((entry) => {
    const parsed = readString(entry);

    return parsed === undefined ? [] : [parsed];
  });
}

export function toMcpServerSummaries(
  servers: StoredMcpServerRecord[]
): McpServerSummary[] {
  return servers.map((server) => toMcpServerSummary(server));
}

function isString<T>(value: T): value is T & string {
  return Object.prototype.toString.call(value) === "[object String]";
}
