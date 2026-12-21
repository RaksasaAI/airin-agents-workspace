import { groupSessionTitle } from "@airin/core/agent-groups";
import { listAgentGroupMessages } from "./agent-group-message-store";
import {
  getGroupSession,
  type StoredGroupSession,
  updateGroupSession,
} from "./agent-group-store";
import type { AgentService } from "./agent-service";

/**
 * After the first agent reply, swaps the first-line title for a generated
 * one, like the main chat. A title the user changed stays.
 */
export async function retitleGroupSession(
  agent: Pick<AgentService, "generateSessionTitle">,
  orgId: string,
  userId: string,
  session: StoredGroupSession,
  profileId: string,
  reply: string
): Promise<void> {
  try {
    await retitle(agent, orgId, userId, session, profileId, reply);
  } catch (error) {
    console.error(
      `Failed to generate group session title for ${session.id}:`,
      error
    );
  }
}

async function retitle(
  agent: Pick<AgentService, "generateSessionTitle">,
  orgId: string,
  userId: string,
  session: StoredGroupSession,
  profileId: string,
  reply: string
): Promise<void> {
  const messages = await listAgentGroupMessages(orgId, session.id);
  const first = messages[0];

  if (
    !first ||
    first.authorProfileId !== null ||
    messages.filter((message) => message.authorProfileId !== null).length !== 1
  ) {
    return;
  }

  const placeholder = groupSessionTitle(
    first.content || (first.files?.[0] ?? "")
  );

  const isPlaceholder = async () =>
    (await getGroupSession(orgId, userId, session.groupId, session.id))
      ?.title === placeholder;

  if (!(await isPlaceholder())) {
    return;
  }

  const userText = [
    first.content,
    ...(first.files ?? []).map((name) => `[File: ${name}]`),
    ...(first.images ?? []).map(() => "[Image]"),
  ]
    .filter(Boolean)
    .join("\n");

  const title = await agent.generateSessionTitle(profileId, [
    { content: userText, role: "user" },
    { content: reply, role: "assistant" },
  ]);

  if (title && (await isPlaceholder())) {
    await updateGroupSession(orgId, userId, session.groupId, session.id, {
      title,
    });
  }
}
