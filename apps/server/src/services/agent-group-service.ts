import type { ImageAttachment } from "@airin/core";
import { AirinApiError } from "@airin/core";
import {
  type AgentGroup,
  type AgentGroupMessage,
  type AgentGroupSession,
  type AgentGroupSessionDetail,
  type AgentGroupThreadDetail,
  assignHandles,
  type GroupRoster,
  groupRoster,
  groupSessionTitle,
} from "@airin/core/agent-groups";
import { validateImageAttachments } from "@airin/core/message-content";
import { filterProfilesForChatAccess } from "@airin/core/profiles";
import type { DatabaseAdapter } from "@airin/db";
import {
  requireGroup,
  requireSession,
  requireThreadRoot,
} from "./agent-group-lookup";
import {
  listAgentGroupMessages,
  listAgentGroupThreadMessages,
  listGroupSessionUploads,
} from "./agent-group-message-store";
import {
  type ActiveRun,
  appendUserMessage,
  enqueue,
  type GroupAccess,
  halt,
  type PostedMessage,
  type ThreadRun,
  threadKey,
} from "./agent-group-runs";
import {
  addAgentGroupHandles,
  createAgentGroup,
  createGroupSession,
  deleteAgentGroup,
  deleteAgentGroupAvatar,
  deleteGroupSession,
  getAgentGroup,
  getAgentGroupAvatar,
  listAgentGroups,
  listGroupSessions,
  type StoredGroupSession,
  setAgentGroupAvatar,
  updateAgentGroup,
  updateGroupSession,
} from "./agent-group-store";
import { retitleGroupSession } from "./agent-group-title";
import { addressedMembers, takeGroupTurn } from "./agent-group-turn";
import { type PostedDocument, workspaceOfGroup } from "./agent-group-workspace";
import type { AgentService } from "./agent-service";

/** Agent replies allowed per user message, so two agents cannot loop forever. */
const MAX_GROUP_HOPS = 6;

export class AgentGroupService {
  // ponytail: run state lives in this process. A restart ends a run (saved
  // replies stay), and with several server instances behind one URL, Stop and
  // `active` only reach the instance running the turn. Move it to the database
  // when runs must be shared across instances.
  private readonly runs = new Map<string, ActiveRun>();

  /** Thread runs, keyed by `sessionId:rootId`. */
  private readonly threadRuns = new Map<string, ThreadRun>();

  constructor(
    private readonly db: Pick<DatabaseAdapter, "getOrgMember" | "getUserById">,
    private readonly agent: Pick<
      AgentService,
      "generateSessionTitle" | "listProfiles" | "runGroupTurn"
    >
  ) {}

  list(orgId: string, userId: string): Promise<AgentGroup[]> {
    return listAgentGroups(orgId, userId);
  }

  get(orgId: string, userId: string, groupId: string): Promise<AgentGroup> {
    return requireGroup(orgId, userId, groupId);
  }

  async create(
    orgId: string,
    userId: string,
    name: string,
    memberIds: string[],
    brief = ""
  ): Promise<AgentGroup> {
    const handles = await this.assertMembers(orgId, userId, memberIds, {});

    return await createAgentGroup(
      orgId,
      userId,
      name,
      memberIds,
      brief,
      handles
    );
  }

  /** Members kept from before may have lost access; only new ones are checked. */
  async update(
    orgId: string,
    userId: string,
    groupId: string,
    name: string,
    memberIds: string[],
    brief = ""
  ): Promise<AgentGroup> {
    const group = await requireGroup(orgId, userId, groupId);
    const handles = await this.assertMembers(orgId, userId, memberIds, group);
    await updateAgentGroup(
      orgId,
      userId,
      groupId,
      name,
      memberIds,
      brief,
      handles
    );

    return await requireGroup(orgId, userId, groupId);
  }

  async delete(orgId: string, userId: string, groupId: string): Promise<void> {
    if (!(await deleteAgentGroup(orgId, userId, groupId))) {
      throw new AirinApiError("Group not found", 404);
    }

    for (const run of this.runs.values()) {
      if (run.groupId === groupId) {
        halt(run);
      }
    }

    workspaceOfGroup(orgId, groupId).remove();
  }

  async setAvatar(
    orgId: string,
    userId: string,
    groupId: string,
    image: ImageAttachment
  ): Promise<void> {
    validateImageAttachments([image]);

    const base64 = image.data.includes(",")
      ? (image.data.split(",")[1] ?? "")
      : image.data;

    if (
      !(await setAgentGroupAvatar(
        orgId,
        userId,
        groupId,
        image.mediaType,
        Buffer.from(base64, "base64")
      ))
    ) {
      throw new AirinApiError("Group not found", 404);
    }
  }

  async avatar(
    orgId: string,
    userId: string,
    groupId: string
  ): Promise<{ bytes: Uint8Array; mediaType: string }> {
    const avatar = await getAgentGroupAvatar(orgId, userId, groupId);

    if (!avatar) {
      throw new AirinApiError("Group image not found", 404);
    }

    return avatar;
  }

  async removeAvatar(
    orgId: string,
    userId: string,
    groupId: string
  ): Promise<void> {
    await requireGroup(orgId, userId, groupId);
    await deleteAgentGroupAvatar(orgId, userId, groupId);
  }

  async sessions(
    orgId: string,
    userId: string,
    groupId: string
  ): Promise<AgentGroupSession[]> {
    await requireGroup(orgId, userId, groupId);

    return (await listGroupSessions(orgId, userId, groupId)).map((session) =>
      this.withActive(session)
    );
  }

  async session(
    orgId: string,
    userId: string,
    groupId: string,
    sessionId: string
  ): Promise<AgentGroupSessionDetail> {
    const group = await requireGroup(orgId, userId, groupId);
    const session = await requireSession(orgId, userId, groupId, sessionId);
    const messages = await listAgentGroupMessages(orgId, sessionId);
    const run = this.runs.get(sessionId);

    return {
      group,
      messages,
      run: run
        ? {
            activity: run.activity,
            speakerProfileId: run.speakerProfileId,
            steps: run.steps,
            stopping: run.stopping,
            text: run.text,
          }
        : null,
      session: this.withActive(session),
      threadRunIds: [...this.threadRuns.keys()].flatMap((key) =>
        key.startsWith(`${sessionId}:`)
          ? [Number(key.slice(sessionId.length + 1))]
          : []
      ),
    };
  }

  async thread(
    orgId: string,
    userId: string,
    groupId: string,
    sessionId: string,
    rootId: number
  ): Promise<AgentGroupThreadDetail> {
    await requireGroup(orgId, userId, groupId);
    await requireSession(orgId, userId, groupId, sessionId);
    const root = await requireThreadRoot(orgId, sessionId, rootId);

    const replies = await listAgentGroupThreadMessages(
      orgId,
      sessionId,
      rootId
    );

    const run = this.threadRuns.get(threadKey(sessionId, rootId));

    return {
      messages: [root, ...replies],
      profileId: root.authorProfileId ?? "",
      rootId,
      run: run
        ? {
            activity: run.activity,
            speakerProfileId: run.speakerProfileId,
            stopping: run.stopping,
          }
        : null,
    };
  }

  /**
   * Saves the user's message in the thread and has the thread's agent answer
   * it in the background. A message sent while the agent replies is answered
   * in the same run, once.
   */
  async postThread(
    orgId: string,
    userId: string,
    groupId: string,
    sessionId: string,
    rootId: number,
    content: string,
    posted: PostedDocument[] = []
  ): Promise<PostedMessage> {
    const session = await requireSession(orgId, userId, groupId, sessionId);
    const root = await requireThreadRoot(orgId, sessionId, rootId);
    const key = threadKey(sessionId, rootId);

    await appendUserMessage(orgId, session, content, rootId, posted);

    // Checked after the save, so a run cannot end between check and save.
    const active = this.threadRuns.get(key);

    if (active) {
      active.again = true;
      active.stopping = false;

      return { run: Promise.resolve() };
    }

    const run: ThreadRun = {
      activity: null,
      again: true,
      groupId,
      hop: null,
      speakerProfileId: root.authorProfileId,
      stopping: false,
      userId,
    };

    this.threadRuns.set(key, run);

    return {
      run: this.replyInThread(orgId, userId, session, root, run).finally(() => {
        if (this.threadRuns.get(key) === run) {
          this.threadRuns.delete(key);
        }
      }),
    };
  }

  async stopThread(
    orgId: string,
    userId: string,
    groupId: string,
    sessionId: string,
    rootId: number
  ): Promise<void> {
    // Stopped before the check awaits, so a reply about to start sees it.
    const run = this.threadRuns.get(threadKey(sessionId, rootId));

    if (run?.userId === userId && run.groupId === groupId) {
      run.stopping = true;
      run.again = false;
      run.hop?.abort();
    }

    await requireSession(orgId, userId, groupId, sessionId);
  }

  /**
   * Opens a session with its first message and starts the reply run. The
   * session is returned at once; the run comes back as `run` for the caller.
   */
  async start(
    orgId: string,
    userId: string,
    groupId: string,
    content: string,
    documents: PostedDocument[] = []
  ): Promise<PostedMessage & { session: AgentGroupSession }> {
    await requireGroup(orgId, userId, groupId);

    const session = await createGroupSession(
      orgId,
      groupId,
      groupSessionTitle(
        content ||
          (documents.find((d) => !("image" in d || ("path" in d && d.path)))
            ?.filename ??
            "")
      )
    );

    let posted: PostedMessage;

    try {
      posted = await this.post(
        orgId,
        userId,
        groupId,
        session.id,
        content,
        documents
      );
    } catch (error) {
      // A first message that cannot be saved leaves no empty chat behind.
      await deleteGroupSession(orgId, userId, groupId, session.id);
      throw error;
    }

    return { run: posted.run, session: this.withActive(session) };
  }

  async updateSession(
    orgId: string,
    userId: string,
    groupId: string,
    sessionId: string,
    changes: { pinned?: boolean; title?: string }
  ): Promise<void> {
    if (
      !(await updateGroupSession(orgId, userId, groupId, sessionId, changes))
    ) {
      throw new AirinApiError("Session not found", 404);
    }
  }

  async deleteSession(
    orgId: string,
    userId: string,
    groupId: string,
    sessionId: string
  ): Promise<void> {
    const uploads = await listGroupSessionUploads(orgId, sessionId);

    if (!(await deleteGroupSession(orgId, userId, groupId, sessionId))) {
      throw new AirinApiError("Session not found", 404);
    }

    this.stopRun(sessionId);
    workspaceOfGroup(orgId, groupId).removeUploads(uploads);
  }

  async stop(
    orgId: string,
    userId: string,
    groupId: string,
    sessionId: string
  ): Promise<void> {
    // Halted before the check awaits, so a reply about to start sees it.
    const run = this.runs.get(sessionId);

    if (run?.userId === userId && run.groupId === groupId) {
      halt(run);
    }

    await requireSession(orgId, userId, groupId, sessionId);
  }

  /**
   * Saves the user message. With agents already replying it joins that run,
   * so the user can keep talking; otherwise it starts a run and returns it.
   */
  async post(
    orgId: string,
    userId: string,
    groupId: string,
    sessionId: string,
    content: string,
    posted: PostedDocument[] = []
  ): Promise<PostedMessage> {
    const session = await requireSession(orgId, userId, groupId, sessionId);

    if (!this.runs.has(sessionId)) {
      return await this.startRun(orgId, userId, session, content, posted);
    }

    await appendUserMessage(orgId, session, content, undefined, posted);

    // Looked up after the save: a run that ended meanwhile never sees it.
    const active = this.runs.get(sessionId);

    if (!active) {
      return await this.startRun(orgId, userId, session, content, null);
    }

    active.inbox.push(content);
    // A new message outranks an earlier Stop.
    active.stopping = false;

    return { run: Promise.resolve() };
  }

  /**
   * Registers the run before the first await, so two posts cannot start two
   * runs. `posted` is null when the message is already saved.
   */
  private async startRun(
    orgId: string,
    userId: string,
    session: StoredGroupSession,
    content: string,
    posted: PostedDocument[] | null
  ): Promise<PostedMessage> {
    const run: ActiveRun = {
      activity: null,
      groupId: session.groupId,
      hop: null,
      hopsLeft: 0,
      inbox: [content],
      lastSpeaker: null,
      queue: [],
      speakerProfileId: null,
      steps: [],
      stopping: false,
      text: "",
      titling: null,
      userId,
    };

    this.runs.set(session.id, run);

    try {
      if (posted) {
        await appendUserMessage(orgId, session, content, undefined, posted);
      }

      run.lastSpeaker =
        (
          await listAgentGroupMessages(orgId, session.id, undefined, false)
        ).findLast(
          (message) =>
            message.authorProfileId !== null && message.content !== ""
        )?.authorProfileId ?? null;
    } catch (error) {
      if (this.runs.get(session.id) === run) {
        this.runs.delete(session.id);
      }

      throw error;
    }

    return {
      run: this.reply(orgId, userId, session, run).finally(() => {
        if (this.runs.get(session.id) === run) {
          this.runs.delete(session.id);
        }
      }),
    };
  }

  private async reply(
    orgId: string,
    userId: string,
    session: StoredGroupSession,
    run: ActiveRun
  ): Promise<void> {
    for (;;) {
      // Re-read every hop: the group may be edited or deleted, and sharing or
      // membership may change mid-run.
      const group = await getAgentGroup(orgId, userId, session.groupId);
      const access = await this.access(orgId, userId);
      const roster = await this.roster(orgId, group, access);

      for (const message of run.inbox.splice(0)) {
        const woken = addressedMembers(message, roster, run.lastSpeaker);

        // Everyone woken gets a turn, even past the cap (`@all`).
        run.hopsLeft = Math.max(MAX_GROUP_HOPS, woken.length);
        enqueue(run.queue, woken);
      }

      // The session list polls only while a run is active, so the title has
      // to land before the run ends.
      if (
        run.titling &&
        (!group || run.stopping || run.queue.length === 0 || run.hopsLeft <= 0)
      ) {
        await run.titling;
        run.titling = null;
        continue;
      }

      const profileId = run.queue.shift();

      // Decided and cleared in one synchronous step, so a post() can never
      // land in a run that has already finished.
      if (!group || run.stopping || !profileId || run.hopsLeft <= 0) {
        this.runs.delete(session.id);

        return;
      }

      run.speakerProfileId = profileId;
      run.activity = null;
      run.steps = [];
      run.text = "";
      run.hop = new AbortController();

      const outcome = await takeGroupTurn(this.agent, {
        group,
        onActivity: (label) => {
          run.activity = label;
          run.steps.push(label);
        },
        onText: (chunk) => {
          run.text += chunk;
        },
        orgId,
        orgRole: access.orgRole,
        profileId,
        roster,
        session,
        signal: run.hop.signal,
        userId,
      });

      if (outcome.kind === "silent") {
        continue;
      }

      run.hopsLeft -= 1;
      run.lastSpeaker = profileId;

      if (outcome.kind === "replied") {
        run.titling ??= retitleGroupSession(
          this.agent,
          orgId,
          userId,
          session,
          profileId,
          outcome.text
        );
        enqueue(run.queue, roster.mentions(outcome.text, profileId));
      }
    }
  }

  private async replyInThread(
    orgId: string,
    userId: string,
    session: StoredGroupSession,
    root: AgentGroupMessage,
    run: ThreadRun
  ): Promise<void> {
    const profileId = root.authorProfileId;

    while (run.again && !run.stopping && profileId) {
      run.again = false;

      const group = await getAgentGroup(orgId, userId, session.groupId);
      const access = await this.access(orgId, userId);

      // Stop may land while access loads, before there is a hop to abort.
      if (run.stopping) {
        return;
      }

      run.hop = new AbortController();

      const outcome = await takeGroupTurn(this.agent, {
        group,
        onActivity: (label) => {
          run.activity = label;
        },
        orgId,
        orgRole: access.orgRole,
        profileId,
        root,
        roster: await this.roster(orgId, group, access),
        session,
        signal: run.hop.signal,
        userId,
      });

      run.activity = null;

      if (outcome.kind === "silent") {
        return;
      }
    }
  }

  /** Checks the new members and returns the handles to save for them. */
  private async assertMembers(
    orgId: string,
    userId: string,
    memberIds: string[],
    kept: Partial<Pick<AgentGroup, "handles" | "memberIds">>
  ): Promise<Record<string, string>> {
    if (new Set(memberIds).size !== memberIds.length) {
      throw new AirinApiError("Each agent can join a group once.", 400);
    }

    const { profiles } = await this.access(orgId, userId);

    const allowed = memberIds.every(
      (id) => kept.memberIds?.includes(id) || profiles.some((p) => p.id === id)
    );

    if (!allowed) {
      throw new AirinApiError("You cannot use one of these agents.", 403);
    }

    // A group saved before handles were kept gets its old ones first, in the
    // old member order, so the edit does not move a handle to another agent.
    const before = assignHandles(
      kept.handles ?? {},
      kept.memberIds ?? [],
      profiles
    );

    return assignHandles(before, memberIds, profiles);
  }

  /**
   * The group's roster for a turn. A group saved before handles were kept
   * saves them here, before any agent reads a mention.
   */
  private async roster(
    orgId: string,
    group: AgentGroup | null,
    access: GroupAccess
  ): Promise<GroupRoster> {
    if (!group) {
      return groupRoster({ handles: {}, memberIds: [] }, []);
    }

    const handles = assignHandles(
      group.handles,
      group.memberIds,
      access.profiles
    );

    if (Object.keys(handles).length > Object.keys(group.handles).length) {
      await addAgentGroupHandles(orgId, group.id, handles);
    }

    return groupRoster({ ...group, handles }, access.profiles);
  }

  /** The agents this user may chat with right now; none once they leave the org. */
  private async access(orgId: string, userId: string): Promise<GroupAccess> {
    const [member, user] = await Promise.all([
      this.db.getOrgMember(orgId, userId),
      this.db.getUserById(userId),
    ]);

    if (!(member && user) || user.disabledAt) {
      return { profiles: [] };
    }

    const { profiles } = await this.agent.listProfiles(orgId);

    return {
      orgRole: member.role,
      profiles: filterProfilesForChatAccess(profiles, {
        excludeSuperAirin: true,
        isPlatformAdmin: user.isPlatformAdmin === true,
        orgRole: member.role,
        userId,
      }),
    };
  }

  private withActive(session: StoredGroupSession): AgentGroupSession {
    return { ...session, active: this.runs.has(session.id) };
  }

  private stopRun(sessionId: string): void {
    const run = this.runs.get(sessionId);

    if (run) {
      halt(run);
    }
  }
}
