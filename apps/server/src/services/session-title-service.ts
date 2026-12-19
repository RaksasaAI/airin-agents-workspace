import { generateSessionTitleFromMessages } from "@airin/agent";
import type { ChatMessage, ProviderClient, UserConfig } from "@airin/core";
import type { DatabaseAdapter } from "@airin/db";
import { createProviderForInstance } from "../providers/create";
import { wrapProviderWithUsageTracking } from "../providers/usage-tracking";
import type { LlmUsageTracker } from "./llm-usage-tracker";
import { resolveProfileProviderSelection } from "./provider-instance-helpers";

const SESSION_TITLE_FALLBACK = "Untitled";

/**
 * The title call uses the turn's model. Waiting lets the turn's own requests
 * (and a quick follow-up) clear a free tier's per-minute window first. A
 * failed call, a 429 included, falls back to the first user message.
 */
const SESSION_TITLE_DELAY_MS = 3000;

interface SessionTitleServiceOptions {
  delayMs?: number;
  llmUsageTracker?: LlmUsageTracker;
}

export class SessionTitleService {
  private readonly inFlight = new Set<string>();
  private readonly scheduled = new Set<string>();

  constructor(
    private readonly db: DatabaseAdapter,
    private readonly getUserConfig: () => UserConfig | null,
    private readonly options: SessionTitleServiceOptions = {}
  ) {}

  scheduleSessionTitleGeneration(sessionId: string): void {
    if (this.scheduled.has(sessionId)) {
      return;
    }

    this.scheduled.add(sessionId);

    const timer = setTimeout(() => {
      this.scheduled.delete(sessionId);
      void this.generateSessionTitle(sessionId).catch((error) => {
        console.error(
          `Failed to generate session title for ${sessionId}:`,
          error
        );
      });
    }, this.options.delayMs ?? SESSION_TITLE_DELAY_MS);

    // A pending title must not keep the process alive on shutdown.
    timer.unref?.();
  }

  /** A title for messages kept outside the session store, such as a group chat. */
  async titleFor(
    profileId: string,
    messages: readonly ChatMessage[]
  ): Promise<string | null> {
    const provider = await this.createProvider(profileId, null);

    return provider
      ? generateSessionTitleFromMessages(messages, { provider })
      : null;
  }

  private async generateSessionTitle(sessionId: string): Promise<void> {
    if (this.inFlight.has(sessionId)) {
      return;
    }

    this.inFlight.add(sessionId);

    try {
      const session = await this.db.getSession(sessionId);

      if (!session || session.title !== null) {
        return;
      }

      const storedMessages = await this.db.listMessagesForSession(sessionId);

      const messages = storedMessages.map(
        // SAFETY: The message store only contains ChatMessage payloads.
        (record) => record.payload as ChatMessage
      );

      if (!hasCompletedFirstTurn(messages)) {
        return;
      }

      const provider = await this.createProvider(
        session.profileId,
        session.userId ?? null
      );

      if (!provider) {
        await this.db.updateSessionTitle(sessionId, SESSION_TITLE_FALLBACK);

        return;
      }

      const title = await generateSessionTitleFromMessages(messages, {
        provider,
      });

      await this.db.updateSessionTitle(
        sessionId,
        title ?? SESSION_TITLE_FALLBACK
      );
    } finally {
      this.inFlight.delete(sessionId);
    }
  }

  /** The profile's provider, billed to its org like a chat call. */
  private async createProvider(
    profileId: string,
    userId: string | null
  ): Promise<ProviderClient | null> {
    const userConfig = this.getUserConfig();
    const profile = userConfig ? await this.db.getProfile(profileId) : null;

    if (!(userConfig && profile)) {
      return null;
    }

    const selection = resolveProfileProviderSelection({
      defaultProviderId: userConfig.defaultProviderId,
      profileModel: profile.model,
      providers: userConfig.providers,
    });

    const provider = selection
      ? createProviderForInstance(selection.instance, selection.model)
      : null;

    const tracker = this.options.llmUsageTracker;

    if (!(provider && selection && tracker && profile.orgId)) {
      return provider;
    }

    return wrapProviderWithUsageTracking(
      provider,
      tracker,
      selection.model,
      { orgId: profile.orgId, profileId, userId },
      {
        provider: selection.instance.type,
        providerInstance: selection.instance,
      }
    );
  }
}

function hasCompletedFirstTurn(messages: readonly ChatMessage[]): boolean {
  const hasUser = messages.some((message) => message.role === "user");

  const hasAssistant = messages.some(
    (message) =>
      message.role === "assistant" && message.content.trim().length > 0
  );

  return hasUser && hasAssistant;
}
