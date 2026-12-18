import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AirinApiError } from "@airin/core";
import { createInMemoryDatabaseAdapter } from "@airin/db";
import { SkillProposalService } from "./skill-proposal-service";
import { SkillsService } from "./skills-service";
import {
  ORG_ID,
  seedSkillOrg as seedOrg,
} from "./skills-service-test-fixtures";

const sampleSkillMarkdown = `---
name: deploy-notes
description: Notes about deploy process.
---

Run the deploy checklist before shipping.
`;

describe("SkillProposalService review races", () => {
  beforeEach(async () => {
    process.env.AIRIN_CONFIG_DIR = await mkdtemp(
      join(tmpdir(), "airin-skill-proposal-race-")
    );
  });

  afterEach(() => {
    delete process.env.AIRIN_CONFIG_DIR;
  });

  test("concurrent reviews write the skill once and agree on one outcome", async () => {
    const db = createInMemoryDatabaseAdapter();
    const profile = await seedOrg(db);
    const skills = new SkillsService(db);
    const service = new SkillProposalService(db, skills);

    let writes = 0;
    const create = skills.createAndAssignRawSkillToProfile.bind(skills);

    skills.createAndAssignRawSkillToProfile = async (...args) => {
      writes += 1;

      return await create(...args);
    };

    const staged = await service.stageProposal({
      action: "create",
      content: sampleSkillMarkdown,
      orgId: ORG_ID,
      profileId: profile.id,
    });

    const id = staged.proposalId!;

    // Two approvals: one writes, the other sees it approved.
    const approvals = await Promise.all([
      service.approveProposal(ORG_ID, id, "admin_a"),
      service.approveProposal(ORG_ID, id, "admin_b"),
    ]);

    expect(writes).toBe(1);
    expect(approvals.map((proposal) => proposal.status)).toEqual([
      "approved",
      "approved",
    ]);

    // An approval racing a rejection: whichever wins, the stored status
    // matches what was written to disk.
    const second = await service.stageProposal({
      action: "create",
      content: sampleSkillMarkdown.replace("deploy-notes", "rollback-notes"),
      orgId: ORG_ID,
      profileId: profile.id,
    });

    const raced = await Promise.allSettled([
      service.approveProposal(ORG_ID, second.proposalId!, "admin_a"),
      service.rejectProposal(ORG_ID, second.proposalId!, "admin_c"),
    ]);

    const final = await proposalById(service, second.proposalId!);

    expect(writes).toBe(final.status === "approved" ? 2 : 1);
    expect(raced.filter((result) => result.status === "rejected")).toEqual([
      expect.objectContaining({
        reason: expect.objectContaining({ status: 409 }),
      }),
    ]);
  });

  test("a failed write reopens the proposal for another review", async () => {
    const db = createInMemoryDatabaseAdapter();
    const profile = await seedOrg(db);
    const skills = new SkillsService(db);
    const service = new SkillProposalService(db, skills);

    skills.createAndAssignRawSkillToProfile = async () => {
      throw new AirinApiError("disk full", 500);
    };

    const staged = await service.stageProposal({
      action: "create",
      content: sampleSkillMarkdown,
      orgId: ORG_ID,
      profileId: profile.id,
    });

    await expect(
      service.approveProposal(ORG_ID, staged.proposalId!, "admin")
    ).rejects.toMatchObject({ status: 500 });
    expect((await proposalById(service, staged.proposalId!)).status).toBe(
      "pending"
    );
  });
});

async function proposalById(service: SkillProposalService, id: string) {
  const { proposals } = await service.listProposals(ORG_ID);
  const found = proposals.find((proposal) => proposal.id === id);

  if (!found) {
    throw new Error(`proposal ${id} missing`);
  }

  return found;
}
