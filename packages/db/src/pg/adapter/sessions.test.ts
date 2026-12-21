import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import type { StoredSessionMessageRecord } from "../../types";
import { createDatabase, type Database } from "../database";

// AIRIN_TEST_POSTGRES_URL runs the same tests against a real server; every id
// is unique to the run and only this run's org is deleted afterwards.
const url = process.env.AIRIN_TEST_POSTGRES_URL ?? ":memory:";

const run = crypto.randomUUID().slice(0, 8);

const id = (name: string) => `${name}_${run}`;

const NOW = "2026-01-01T00:00:00.000Z";

const ORG = id("org");

const PROFILE = id("profile");

const USER = id("user");

let database: Database;

beforeAll(async () => {
  database = await createDatabase(url);
  await database.sql.run(
    "INSERT INTO organizations (id, name, slug, created_at, updated_at) VALUES ($1, $1, $1, $2, $2)",
    [ORG, NOW]
  );
  await database.sql.run(
    "INSERT INTO users (id, email, password_hash, created_at, updated_at) VALUES ($1, $2, 'x', $3, $3)",
    [USER, `${USER}@example.test`, NOW]
  );
});

afterAll(async () => {
  await database.sql.run("DELETE FROM organizations WHERE id = $1", [ORG]);
  await database.sql.run("DELETE FROM users WHERE id = $1", [USER]);
  await database.close();
});

async function profile(name: string): Promise<string> {
  const profileId = id(name);
  await database.sql.run(
    "INSERT INTO profiles (id, name, org_id, created_at, updated_at) VALUES ($1, $1, $2, $3, $3)",
    [profileId, ORG, NOW]
  );

  return profileId;
}

async function session(
  sessionId: string,
  profileId: string,
  extra: { createdAt?: string; parentSessionId?: string } = {}
) {
  await database.adapter.upsertSession({
    agentQuestionnaire: null,
    agentTodos: [],
    channel: "web",
    createdAt: extra.createdAt ?? NOW,
    id: sessionId,
    model: null,
    parentSessionId: extra.parentSessionId ?? null,
    profileId,
    title: null,
    userId: USER,
  });
}

function message(
  sessionId: string,
  seq: number,
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- Accepts untyped SQL driver or JSON values and narrows them here.
  content: unknown,
  role = "user"
): StoredSessionMessageRecord {
  return {
    createdAt: NOW,
    id: `${sessionId}_m${seq}`,
    // SAFETY: SQL rows match the selected columns; the driver returns them untyped.
    payload: { content, role } as StoredSessionMessageRecord["payload"],
    seq,
    sessionId,
  };
}

describe("messages", () => {
  test("list in seq order across appends and replaces", async () => {
    const profileId = await profile("p_messages");
    const sessionId = id("s_messages");
    await session(sessionId, profileId);

    await database.adapter.appendMessagesForSession(sessionId, [
      message(sessionId, 2, "c"),
      message(sessionId, 0, "a"),
    ]);
    await database.adapter.appendMessagesForSession(sessionId, [
      message(sessionId, 1, "b"),
    ]);
    expect(
      (await database.adapter.listMessagesForSession(sessionId)).map(
        (m) => m.seq
      )
    ).toEqual([0, 1, 2]);

    await database.adapter.replaceMessagesForSession(sessionId, [
      message(sessionId, 5, "z"),
      message(sessionId, 3, "x"),
    ]);
    expect(
      (await database.adapter.listMessagesForSession(sessionId)).map(
        (m) => m.payload
      )
    ).toEqual([
      { content: "x", role: "user" },
      { content: "z", role: "user" },
    ]);

    await database.adapter.deleteMessagesForSession(sessionId);
    expect(await database.adapter.listMessagesForSession(sessionId)).toEqual(
      []
    );
  });

  test("refuse a retired app-user session", async () => {
    const profileId = await profile("p_retired");
    const sessionId = id("s_retired");
    await session(sessionId, profileId);
    await database.sql.run(
      "UPDATE sessions SET app_user_id = 'app' WHERE id = $1",
      [sessionId]
    );

    expect(await database.adapter.getSession(sessionId)).toBeNull();
    await expect(
      database.adapter.appendMessagesForSession(sessionId, [
        message(sessionId, 0, "a"),
      ])
      // oxlint-disable-next-line anti-slop/no-copy-assertions -- Postgres reports this outcome only as message text.
    ).rejects.toThrow("Session not found.");
  });
});

describe("session tree", () => {
  test("children list under the parent and detach when it is deleted", async () => {
    const profileId = await profile("p_tree");
    const parent = id("s_parent");
    await session(parent, profileId);
    await session(id("s_child_b"), profileId, {
      createdAt: "2026-01-02T00:00:00.000Z",
      parentSessionId: parent,
    });
    await session(id("s_child_a"), profileId, { parentSessionId: parent });

    expect(
      (await database.adapter.listChildSessions(parent)).map((s) => s.id)
    ).toEqual([id("s_child_a"), id("s_child_b")]);

    expect(await database.adapter.deleteSession(parent)).toBe(true);
    expect(await database.adapter.listChildSessions(parent)).toEqual([]);
    expect(
      (await database.adapter.getSession(id("s_child_a")))?.parentSessionId
    ).toBeNull();
    expect(await database.adapter.deleteSession(parent)).toBe(false);
  });
});

describe("listSessionSummaries", () => {
  test("searches text case-insensitively with wildcards taken literally", async () => {
    const profileId = await profile("p_search");
    const plain = id("s_plain");
    const parts = id("s_parts");
    const literal = id("s_literal");
    const roleOnly = id("s_role");

    for (const [sessionId, content] of [
      [plain, "Hello World"],
      [parts, [{ text: "big HELLO here", type: "text" }]],
      [literal, "100% sure_thing"],
      [roleOnly, "nothing"],
    ] as const) {
      await session(sessionId, profileId);
      await database.adapter.replaceMessagesForSession(sessionId, [
        message(sessionId, 0, content),
      ]);
    }

    const search = async (query: string) =>
      (
        await database.adapter.listSessionSummaries(profileId, ["web"], {
          query,
        })
      )
        .map((s) => s.id)
        .sort();

    expect(await search("hello")).toEqual([parts, plain].sort());
    expect(await search("0% s")).toEqual([literal]);
    expect(await search("e_t")).toEqual([literal]);
    expect(await search("%")).toEqual([literal]);
    // "role" is a JSON key, not message text.
    expect(await search("role")).toEqual([]);

    const all = await database.adapter.listSessionSummaries(profileId, ["web"]);
    expect(all).toHaveLength(4);
    expect(all.map((s) => s.position)).toEqual([1, 2, 3, 4]);
    expect(all.find((s) => s.id === plain)).toMatchObject({
      messageCount: 1,
      preview: "Hello World",
    });

    const firstPage = await database.adapter.listSessionSummaries(
      profileId,
      ["web"],
      { limit: 2 }
    );

    const last = firstPage.at(-1);
    expect(firstPage.map((s) => s.id)).toEqual(
      all.slice(0, 2).map((s) => s.id)
    );

    if (!last) {
      throw new Error("expected a first page");
    }

    const nextPage = await database.adapter.listSessionSummaries(
      profileId,
      ["web"],
      { after: last, limit: 10 }
    );

    expect(nextPage.map((s) => s.id)).toEqual(all.slice(2).map((s) => s.id));
    expect(nextPage.map((s) => s.position)).toEqual([3, 4]);
  });
});

describe("attachments", () => {
  test("hand over to another live session that names them", async () => {
    const profileId = await profile("p_attach");
    const source = id("s_source");
    const branch = id("s_branch");
    const attachmentId = id("att");

    await session(source, profileId);
    await session(branch, profileId);
    await database.adapter.replaceMessagesForSession(branch, [
      message(branch, 0, [{ attachmentId }]),
    ]);
    await database.adapter.insertAttachment({
      channel: "web",
      createdAt: NOW,
      ephemeral: true,
      filename: null,
      id: attachmentId,
      kind: "image",
      mediaType: "image/png",
      orgId: ORG,
      profileId,
      sessionId: source,
      sizeBytes: 1,
      storagePath: attachmentId,
    });

    expect(
      (await database.adapter.listAttachmentsForSession(source)).map(
        (a) => a.id
      )
    ).toEqual([attachmentId]);

    await database.adapter.handOverSharedAttachments(source, ORG);
    expect(
      (await database.adapter.getAttachment(attachmentId))?.sessionId
    ).toBe(branch);
    expect(await database.adapter.deleteAttachment(attachmentId)).toBe(true);
    expect(await database.adapter.getAttachment(attachmentId)).toBeNull();
  });
});

describe("artifact shares and pins", () => {
  test("a revoked share stops resolving and revokes once", async () => {
    const profileId = await profile("p_share");
    const shareId = id("share");

    await database.adapter.createArtifactShare({
      createdAt: NOW,
      createdByUserId: USER,
      filename: "report.md",
      id: shareId,
      mimeType: "text/markdown",
      orgId: ORG,
      profileId,
      revokedAt: null,
      sizeBytes: 10,
      sourcePath: "out/report.md",
      storagePath: "shares/report.md",
      tokenHash: id("hash"),
    });

    expect(
      (await database.adapter.getArtifactShareByTokenHash(id("hash")))?.id
    ).toBe(shareId);
    expect(
      (
        await database.adapter.getActiveArtifactShareByPath(
          ORG,
          profileId,
          "out/report.md"
        )
      )?.id
    ).toBe(shareId);

    expect(await database.adapter.revokeArtifactShare(shareId, NOW)).toBe(true);
    expect(await database.adapter.revokeArtifactShare(shareId, NOW)).toBe(
      false
    );
    expect(
      await database.adapter.getArtifactShareByTokenHash(id("hash"))
    ).toBeNull();
    expect(
      (await database.adapter.getArtifactShareById(ORG, profileId, shareId))
        ?.revokedAt
    ).toBe(NOW);
  });

  test("renaming a folder moves the pins under it", async () => {
    const profileId = await profile("p_pins");

    for (const path of ["docs", "docs/a.md", "docs_other", "keep.md"]) {
      await database.adapter.setFilePinned(ORG, USER, profileId, path, true);
    }

    await database.adapter.renameFilePins(ORG, profileId, "docs", "notes");

    expect(await database.adapter.listFilePins(ORG, USER, profileId)).toEqual([
      "docs_other",
      "keep.md",
      "notes",
      "notes/a.md",
    ]);
  });
});
