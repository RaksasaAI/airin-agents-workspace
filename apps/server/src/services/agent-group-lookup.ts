import { AirinApiError } from "@airin/core";
import type { AgentGroup, AgentGroupMessage } from "@airin/core/agent-groups";
import { getAgentGroupMessage } from "./agent-group-message-store";
import {
  getAgentGroup,
  getGroupSession,
  type StoredGroupSession,
} from "./agent-group-store";

/** A thread opens on an agent's message in the main chat. */
export async function requireThreadRoot(
  orgId: string,
  sessionId: string,
  rootId: number
): Promise<AgentGroupMessage> {
  const root = await getAgentGroupMessage(orgId, sessionId, rootId);

  if (!root?.authorProfileId) {
    throw new AirinApiError("Message not found", 404);
  }

  return root;
}

export async function requireGroup(
  orgId: string,
  userId: string,
  groupId: string
): Promise<AgentGroup> {
  const group = await getAgentGroup(orgId, userId, groupId);

  if (!group) {
    throw new AirinApiError("Group not found", 404);
  }

  return group;
}

export async function requireSession(
  orgId: string,
  userId: string,
  groupId: string,
  sessionId: string
): Promise<StoredGroupSession> {
  const session = await getGroupSession(orgId, userId, groupId, sessionId);

  if (!session) {
    throw new AirinApiError("Session not found", 404);
  }

  return session;
}
