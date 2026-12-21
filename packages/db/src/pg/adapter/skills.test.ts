import { afterEach, describe, expect, test } from "bun:test";
import type {
  StoredSkillProposal,
  StoredSkillRecord,
  StoredSkillSuggestion,
} from "../../types";
import { createDatabase, createInMemoryDatabase } from "../database";

const NOW = "2026-01-01T00:00:00.000Z";

function skill(overrides: Partial<StoredSkillRecord> = {}): StoredSkillRecord {
  return {
    createdAt: NOW,
    createdBy: "human",
    description: "Writes things",
    disableModelInvocation: false,
    enabled: true,
    hasTool: false,
    id: "skill-1",
    name: "writer",
    orgId: null,
    pluginId: null,
    pluginKey: null,
    sourcePath: "/skills/writer",
    updatedAt: NOW,
    ...overrides,
  };
}

function proposal(
  overrides: Partial<StoredSkillProposal> = {}
): StoredSkillProposal {
  return {
    action: "create",
    content: "# writer",
    createdAt: NOW,
    id: "prop-1",
    orgId: "org-1",
    patchNewString: null,
    patchOldString: null,
    profileId: "profile-1",
    proposedByUserId: "user-1",
    relativePath: null,
    reviewedAt: null,
    reviewerUserId: null,
    sessionId: "session-1",
    skillName: "writer",
    status: "pending",
    ...overrides,
  };
}

function suggestion(
  overrides: Partial<StoredSkillSuggestion> = {}
): StoredSkillSuggestion {
  return {
    action: "create",
    appliedAt: null,
    content: "# writer",
    createdAt: NOW,
    id: "sug-1",
    orgId: "org-1",
    patchNewString: null,
    patchOldString: null,
    profileId: "profile-1",
    proposedByUserId: null,
    sessionId: "session-1",
    skillName: "writer",
    source: "post_turn_review",
    status: "pending",
    warnings: null,
    ...overrides,
  };
}

let close: (() => Promise<void>) | undefined;

function openDb() {
  const db = createInMemoryDatabase();
  close = db.close;

  return db.adapter;
}

afterEach(async () => {
  await close?.();
  close = undefined;
});

describe("postgres skill adapter", () => {
  test("upserts and looks skills up by id, name and source path", async () => {
    const db = openDb();
    await db.upsertSkill(skill({ hasTool: true }));
    await db.upsertSkill(
      skill({ id: "skill-2", orgId: "org-1", sourcePath: "/org/writer" })
    );
    await db.upsertSkill(
      skill({ id: "skill-3", name: "Alpha", sourcePath: "/a" })
    );

    expect(await db.getSkill("skill-1")).toEqual(skill({ hasTool: true }));
    expect((await db.getSkillByName("writer", "org-1"))?.id).toBe("skill-2");
    expect((await db.getSkillByName("writer"))?.id).toBe("skill-1");
    expect((await db.getSkillByName("writer", "org-2"))?.id).toBe("skill-1");
    expect((await db.getSkillBySourcePath("/org/writer"))?.id).toBe("skill-2");
    expect(await db.getSkillBySourcePath("/missing")).toBeNull();

    await db.upsertSkill(
      skill({ description: "Edited", enabled: false, updatedAt: "later" })
    );
    const updated = await db.getSkill("skill-1");
    expect(updated?.description).toBe("Edited");
    expect(updated?.enabled).toBe(false);
    expect(updated?.hasTool).toBe(false);
    expect(updated?.createdAt).toBe(NOW);

    // Binary name order: upper-case sorts before lower-case.
    expect((await db.listSkills()).map((s) => s.name)).toEqual([
      "Alpha",
      "writer",
      "writer",
    ]);
  });

  test("assigns and unassigns skills to profiles", async () => {
    const db = openDb();
    await db.upsertSkill(skill());
    await db.upsertSkill(
      skill({ id: "skill-0", name: "aaa", sourcePath: "/b" })
    );

    await db.assignSkillToProfile("profile-1", "skill-1");
    await db.assignSkillToProfile("profile-1", "skill-1");
    await db.assignSkillToProfile("profile-1", "skill-0");

    expect(
      (await db.listSkillsForProfile("profile-1")).map((s) => s.id)
    ).toEqual(["skill-0", "skill-1"]);
    expect(await db.unassignSkillFromProfile("profile-1", "skill-1")).toBe(
      true
    );
    expect(await db.unassignSkillFromProfile("profile-1", "skill-1")).toBe(
      false
    );
    expect(
      (await db.listSkillsForProfile("profile-1")).map((s) => s.id)
    ).toEqual(["skill-0"]);
  });

  test("numbers versions per skill and deletes them with the skill", async () => {
    const db = openDb();
    await db.upsertSkill(skill());

    const base = {
      actorUserId: null,
      content: "v",
      createdAt: NOW,
      kind: "created" as const,
      note: null,
      skillId: "skill-1",
      source: null,
    };

    const first = await db.createSkillVersion({ ...base, id: "v1" });

    const second = await db.createSkillVersion({
      ...base,
      content: "v2",
      id: "v2",
      kind: "updated",
    });

    const other = await db.createSkillVersion({
      ...base,
      id: "v3",
      skillId: "skill-x",
    });

    expect(first.version).toBe(1);
    expect(second.version).toBe(2);
    expect(other.version).toBe(1);
    expect(await db.getSkillVersion("skill-1", "v2")).toEqual(second);
    expect(await db.getSkillVersion("skill-x", "v2")).toBeNull();
    expect(
      (await db.listSkillVersions("skill-1")).map((v) => v.version)
    ).toEqual([2, 1]);
    expect(await db.listSkillVersions("skill-1", { limit: 1 })).toHaveLength(1);

    expect(await db.deleteSkill("skill-1")).toBe(true);
    expect(await db.deleteSkill("skill-1")).toBe(false);
    expect(await db.getSkill("skill-1")).toBeNull();
    expect(await db.listSkillVersions("skill-1")).toEqual([]);
  });

  test("runs the proposal lifecycle", async () => {
    const db = openDb();

    const create = proposal({
      consolidateLoserSkillNames: ["old"],
      supportingFiles: [{ contentBase64: "YQ==", path: "a.txt" }],
    });

    const patch = proposal({
      action: "patch",
      content: null,
      createdAt: "2026-01-02T00:00:00.000Z",
      id: "prop-2",
      patchNewString: "new",
      patchOldString: "old",
      profileId: "profile-2",
      sessionId: "session-2",
    });

    await db.createSkillProposal(create);
    await db.createSkillProposal(patch);

    expect(await db.getSkillProposal("org-1", "prop-1")).toMatchObject({
      consolidateLoserSkillNames: ["old"],
      supportingFiles: [{ contentBase64: "YQ==", path: "a.txt" }],
    });
    expect(await db.getSkillProposal("org-2", "prop-1")).toBeNull();
    expect(
      (
        await db.getPendingSkillProposalForCreate(
          "org-1",
          "profile-1",
          "writer"
        )
      )?.id
    ).toBe("prop-1");
    expect(
      (
        await db.getPendingSkillProposalForPatch(
          "org-1",
          "profile-2",
          "writer",
          "old",
          "new"
        )
      )?.id
    ).toBe("prop-2");
    expect(
      await db.getPendingSkillProposalForPatch(
        "org-1",
        "profile-2",
        "writer",
        "old",
        "other"
      )
    ).toBeNull();
    expect(
      (await db.getPendingSkillProposalForSkill("org-1", "profile-2", "writer"))
        ?.id
    ).toBe("prop-2");

    expect(await db.countPendingSkillProposals("org-1")).toBe(2);
    expect(await db.countPendingSkillProposals("org-1", "profile-1")).toBe(1);
    expect((await db.listSkillProposals("org-1")).map((p) => p.id)).toEqual([
      "prop-2",
      "prop-1",
    ]);
    expect(
      (await db.listSkillProposals("org-1", { profileId: "profile-1" })).map(
        (p) => p.id
      )
    ).toEqual(["prop-1"]);
    expect(
      (await db.listSkillProposals("org-1", { sessionId: "session-2" })).map(
        (p) => p.id
      )
    ).toEqual(["prop-2"]);

    const review = {
      reviewedAt: NOW,
      reviewerUserId: "admin",
      status: "approved" as const,
    };

    expect(await db.updateSkillProposalStatus("org-1", "prop-1", review)).toBe(
      true
    );
    expect(await db.updateSkillProposalStatus("org-1", "prop-1", review)).toBe(
      false
    );
    expect(await db.countPendingSkillProposals("org-1")).toBe(1);
    expect(
      (await db.listSkillProposals("org-1", { status: "approved" })).map(
        (p) => p.id
      )
    ).toEqual(["prop-1"]);
    expect(
      await db.listSkillProposals("org-1", {
        profileId: "profile-2",
        status: "approved",
      })
    ).toEqual([]);
    expect(
      await db.getPendingSkillProposalForCreate("org-1", "profile-1", "writer")
    ).toBeNull();

    await db.reopenSkillProposal("org-1", "prop-1");
    expect(await db.getSkillProposal("org-1", "prop-1")).toMatchObject({
      reviewedAt: null,
      reviewerUserId: null,
      status: "pending",
    });
    expect(await db.countPendingSkillProposals("org-1")).toBe(2);
  });

  test("lists and applies suggestions", async () => {
    const db = openDb();
    await db.createSkillSuggestion(suggestion({ warnings: ["careful"] }));
    await db.createSkillSuggestion(
      suggestion({
        createdAt: "2026-01-02T00:00:00.000Z",
        id: "sug-2",
        profileId: "profile-2",
        sessionId: null,
      })
    );

    expect(await db.getSkillSuggestion("org-1", "sug-1")).toEqual(
      suggestion({ warnings: ["careful"] })
    );
    expect((await db.listSkillSuggestions("org-1")).map((s) => s.id)).toEqual([
      "sug-2",
      "sug-1",
    ]);
    expect(
      (await db.listSkillSuggestions("org-1", { sessionId: "session-1" })).map(
        (s) => s.id
      )
    ).toEqual(["sug-1"]);

    expect(await db.markSkillSuggestionApplied("org-1", "sug-1", NOW)).toBe(
      true
    );
    expect(await db.markSkillSuggestionApplied("org-2", "sug-2", NOW)).toBe(
      false
    );
    expect(await db.getSkillSuggestion("org-1", "sug-1")).toMatchObject({
      appliedAt: NOW,
      status: "applied",
    });
    expect(
      (
        await db.listSkillSuggestions("org-1", {
          profileId: "profile-2",
          status: "pending",
        })
      ).map((s) => s.id)
    ).toEqual(["sug-2"]);
  });

  test("increments skill usage counters", async () => {
    const db = openDb();
    const key = { orgId: "org-1", profileId: "profile-1" };
    await db.incrementSkillUsage({
      ...key,
      skillId: "skill-b",
      viewDelta: 1,
      viewedAt: "t1",
    });
    await db.incrementSkillUsage({
      ...key,
      skillId: "skill-b",
      useDelta: 2,
      usedAt: "t2",
    });
    await db.incrementSkillUsage({ ...key, patchDelta: 1, skillId: "skill-a" });

    expect(await db.getSkillUsage("profile-1", "skill-b")).toMatchObject({
      lastPatchedAt: null,
      lastUsedAt: "t2",
      lastViewedAt: "t1",
      patchCount: 0,
      useCount: 2,
      viewCount: 1,
    });
    const usage = await db.listSkillUsageForProfile("profile-1");
    expect(usage.map((u) => [u.skillId, u.patchCount])).toEqual([
      ["skill-a", 1],
      ["skill-b", 0],
    ]);
    expect(await db.getSkillUsage("profile-2", "skill-b")).toBeNull();
  });
});

const postgresUrl = process.env.AIRIN_TEST_POSTGRES_URL?.trim();

describe.skipIf(!postgresUrl)("skill versions on real Postgres", () => {
  test("concurrent versions of one skill get distinct numbers", async () => {
    // SAFETY: skipIf above guarantees the URL is set when this runs.
    const database = await createDatabase(postgresUrl!);
    const skillId = `skill-race-${Date.now().toString(36)}`;

    try {
      await database.adapter.upsertSkill(
        skill({ id: skillId, name: skillId, sourcePath: `/skills/${skillId}` })
      );

      const created = await Promise.all(
        Array.from({ length: 8 }, (_, index) =>
          database.adapter.createSkillVersion({
            actorUserId: null,
            content: `v${index}`,
            createdAt: NOW,
            id: `${skillId}-v${index}`,
            kind: "updated",
            note: null,
            skillId,
            source: null,
          })
        )
      );

      expect(created.map((v) => v.version).sort((a, b) => a - b)).toEqual([
        1, 2, 3, 4, 5, 6, 7, 8,
      ]);
    } finally {
      await database.adapter.deleteSkill(skillId);
      await database.close();
    }
  });
});
