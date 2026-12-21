import { describe, expect, test } from "bun:test";
import { setupTestConfigDir } from "../test-config-dir";
import { setupTestSqlClient } from "../test-sql-client";
import {
  appendAgentGroupMessage,
  listAgentGroupMessages,
} from "./agent-group-message-store";
import {
  addAgentGroupHandles,
  createAgentGroup,
  createGroupSession,
  deleteAgentGroup,
  deleteAgentGroupAvatar,
  deleteGroupSession,
  getAgentGroup,
  getAgentGroupAvatar,
  getGroupSession,
  listAgentGroups,
  listGroupSessions,
  listRailPins,
  setAgentGroupAvatar,
  setRailPin,
  updateAgentGroup,
  updateGroupSession,
} from "./agent-group-store";

const ORG_ID = "org_test";

setupTestConfigDir("airin-agent-group-store-");

setupTestSqlClient();

describe("agent group store", () => {
  test("only the owner sees a group, its sessions, and its image", async () => {
    const group = await createAgentGroup(ORG_ID, "u1", "Launch", ["p1", "p2"]);
    const session = await createGroupSession(ORG_ID, group.id, "Kickoff");

    expect(await getAgentGroup(ORG_ID, "u2", group.id)).toBeNull();
    expect(await getAgentGroup("org_other", "u1", group.id)).toBeNull();
    expect(await listAgentGroups(ORG_ID, "u2")).toEqual([]);
    expect(await listGroupSessions(ORG_ID, "u2", group.id)).toEqual([]);
    expect(
      await getGroupSession(ORG_ID, "u2", group.id, session.id)
    ).toBeNull();
    expect(
      await updateAgentGroup(ORG_ID, "u2", group.id, "X", ["p1", "p2"])
    ).toBe(false);
    expect(
      await setAgentGroupAvatar(
        ORG_ID,
        "u2",
        group.id,
        "image/png",
        new Uint8Array([1])
      )
    ).toBe(false);
    expect(await deleteGroupSession(ORG_ID, "u2", group.id, session.id)).toBe(
      false
    );
    expect(await deleteAgentGroup(ORG_ID, "u2", group.id)).toBe(false);
  });

  test("renames a group and swaps its members", async () => {
    const group = await createAgentGroup(ORG_ID, "u1", "Launch", ["p1", "p2"]);

    expect(
      await updateAgentGroup(ORG_ID, "u1", group.id, "Ship", ["p2", "p3"])
    ).toBe(true);
    expect(await getAgentGroup(ORG_ID, "u1", group.id)).toMatchObject({
      memberIds: ["p2", "p3"],
      name: "Ship",
    });
  });

  test("only adds handles: a saved handle never changes", async () => {
    const group = await createAgentGroup(
      ORG_ID,
      "u1",
      "Launch",
      ["p1", "p2"],
      "",
      { p1: "writer", p2: "writer-2" }
    );

    await updateAgentGroup(ORG_ID, "u1", group.id, "Launch", ["p2", "p3"], "", {
      p2: "editor",
      p3: "writer-3",
    });
    await addAgentGroupHandles(ORG_ID, group.id, { p3: "other", p4: "ads" });

    expect((await getAgentGroup(ORG_ID, "u1", group.id))?.handles).toEqual({
      p1: "writer",
      p2: "writer-2",
      p3: "writer-3",
      p4: "ads",
    });
  });

  test("keeps a group's brief across create and update", async () => {
    const group = await createAgentGroup(
      ORG_ID,
      "u1",
      "Launch",
      ["p1", "p2"],
      "Ship v2"
    );

    expect((await getAgentGroup(ORG_ID, "u1", group.id))?.brief).toBe(
      "Ship v2"
    );

    await updateAgentGroup(
      ORG_ID,
      "u1",
      group.id,
      "Launch",
      ["p1", "p2"],
      "Ship v3"
    );

    expect((await getAgentGroup(ORG_ID, "u1", group.id))?.brief).toBe(
      "Ship v3"
    );
  });

  test("keeps each session's messages apart and lists the latest session first", async () => {
    const group = await createAgentGroup(ORG_ID, "u1", "Launch", ["p1", "p2"]);
    const first = await createGroupSession(ORG_ID, group.id, "First");
    const second = await createGroupSession(ORG_ID, group.id, "Second");

    await appendAgentGroupMessage(ORG_ID, second, null, "two");
    await appendAgentGroupMessage(ORG_ID, first, null, "one");
    await appendAgentGroupMessage(ORG_ID, first, "p1", "reply");

    expect(
      (await listAgentGroupMessages(ORG_ID, first.id)).map((m) => m.content)
    ).toEqual(["one", "reply"]);
    expect(
      (await listAgentGroupMessages(ORG_ID, second.id, 1))[0]?.content
    ).toBe("two");
    expect(
      (await listGroupSessions(ORG_ID, "u1", group.id)).map((s) => s.id)
    ).toEqual([first.id, second.id]);
  });

  test("memory-only notices preserve the group preview across sessions", async () => {
    const group = await createAgentGroup(ORG_ID, "u1", "Team", ["p1", "p2"]);
    const first = await createGroupSession(ORG_ID, group.id, "First");
    const second = await createGroupSession(ORG_ID, group.id, "Second");
    await appendAgentGroupMessage(ORG_ID, first, "p1", "Answer");
    const preview = (await getAgentGroup(ORG_ID, "u1", group.id))?.lastMessage;

    if (preview === undefined) {
      throw new Error("Expected the group to exist.");
    }

    await appendAgentGroupMessage(
      ORG_ID,
      second,
      "p2",
      "",
      undefined,
      [],
      [{ newEntry: "- Saved fact", oldEntry: null }]
    );
    expect((await getAgentGroup(ORG_ID, "u1", group.id))?.lastMessage).toEqual(
      preview
    );
    expect((await listAgentGroups(ORG_ID, "u1"))[0]?.lastMessage).toEqual(
      preview
    );
    expect(
      (await listAgentGroupMessages(ORG_ID, second.id))[0]?.memoryChanges
    ).toHaveLength(1);

    // Empty user messages can carry attachments and must not be skipped.
    await appendAgentGroupMessage(ORG_ID, second, null, "", undefined, [
      { filename: "notes.txt", text: "Attached fact" },
      { filename: "photo.png", path: "uploads/ab.png", text: "" },
    ]);
    expect(
      (await getAgentGroup(ORG_ID, "u1", group.id))?.lastMessage
    ).toMatchObject({ authorProfileId: null, content: "" });
    expect((await listAgentGroupMessages(ORG_ID, second.id))[1]).toMatchObject({
      files: ["notes.txt"],
      images: ["uploads/ab.png"],
    });
  });

  test("renames and pins a session, and deleting it drops its messages", async () => {
    const group = await createAgentGroup(ORG_ID, "u1", "Launch", ["p1", "p2"]);
    const session = await createGroupSession(ORG_ID, group.id, "Kickoff");
    await appendAgentGroupMessage(ORG_ID, session, null, "hello");

    expect(
      await updateGroupSession(ORG_ID, "u1", group.id, session.id, {
        pinned: true,
      })
    ).toBe(true);
    expect(
      await updateGroupSession(ORG_ID, "u1", group.id, session.id, {
        title: "Plan",
      })
    ).toBe(true);
    expect(
      await getGroupSession(ORG_ID, "u1", group.id, session.id)
    ).toMatchObject({ pinned: true, title: "Plan" });

    expect(await deleteGroupSession(ORG_ID, "u1", group.id, session.id)).toBe(
      true
    );
    expect(await listAgentGroupMessages(ORG_ID, session.id)).toEqual([]);
    await expect(
      appendAgentGroupMessage(ORG_ID, session, "p1", "late")
    ).rejects.toThrow();
  });

  test("stores, replaces, and removes the group image", async () => {
    const group = await createAgentGroup(ORG_ID, "u1", "Launch", ["p1", "p2"]);

    expect(group.avatarVersion).toBeNull();
    await setAgentGroupAvatar(
      ORG_ID,
      "u1",
      group.id,
      "image/png",
      new Uint8Array([7])
    );
    const avatar = await getAgentGroupAvatar(ORG_ID, "u1", group.id);
    expect(avatar?.mediaType).toBe("image/png");
    expect([...(avatar?.bytes ?? [])]).toEqual([7]);
    expect(
      (await getAgentGroup(ORG_ID, "u1", group.id))?.avatarVersion
    ).toBeString();

    expect(await deleteAgentGroupAvatar(ORG_ID, "u1", group.id)).toBe(true);
    expect(
      (await getAgentGroup(ORG_ID, "u1", group.id))?.avatarVersion
    ).toBeNull();
  });

  test("keeps rail pins per user, latest first, and drops a deleted group's pin", async () => {
    const group = await createAgentGroup(ORG_ID, "u1", "Launch", ["p1", "p2"]);

    await setRailPin(ORG_ID, "u1", "agent-a", true);
    await setRailPin(ORG_ID, "u1", group.id, true);
    await setRailPin(ORG_ID, "u2", "agent-b", true);

    expect(await listRailPins(ORG_ID, "u1")).toEqual([group.id, "agent-a"]);

    // A re-pin moves the item to the top.
    await setRailPin(ORG_ID, "u1", "agent-a", true);
    expect(await listRailPins(ORG_ID, "u1")).toEqual(["agent-a", group.id]);

    await setRailPin(ORG_ID, "u1", "agent-a", false);
    await deleteAgentGroup(ORG_ID, "u1", group.id);

    expect(await listRailPins(ORG_ID, "u1")).toEqual([]);
    expect(await listRailPins(ORG_ID, "u2")).toEqual(["agent-b"]);
  });
});
