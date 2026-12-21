import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import type { SqlClient } from "@airin/core/sql";
import type { DatabaseAdapter } from "../../types";
import { createDatabase, createInMemoryDatabase } from "../database";

const NOW = "2026-12-01T00:00:00.000Z";

interface Backend {
  adapter: DatabaseAdapter;
  close: () => Promise<void>;
  sql: SqlClient;
}

const backends: [string, () => Promise<Backend>][] = [
  ["pglite", async () => createInMemoryDatabase({ foreignKeys: true })],
];

const postgresUrl = process.env.AIRIN_TEST_POSTGRES_URL?.trim();

if (postgresUrl) {
  backends.push(["postgres", () => createDatabase(postgresUrl)]);
}

let counter = 0;

/** Unique ids so the suite can run against a shared Postgres. */
function ids() {
  counter += 1;
  const p = `t${Date.now().toString(36)}${counter}`;

  return {
    admin: `${p}_admin`,
    member: `${p}_member`,
    orgA: `${p}_org_a`,
    orgB: `${p}_org_b`,
    request: `${p}_req`,
    team: `${p}_team`,
  };
}

async function seedUser(sql: SqlClient, id: string, disabled = false) {
  await sql.run(
    `INSERT INTO users (id, email, password_hash, disabled_at, created_at, updated_at)
    VALUES ($1, $2, 'x', $3, $4, $4)`,
    [id, `${id}@example.com`, disabled ? NOW : null, NOW]
  );
}

async function seedProfile(
  sql: SqlClient,
  id: string,
  orgId: string,
  flags: { isDefault?: boolean; isSuper?: boolean } = {}
) {
  await sql.run(
    `INSERT INTO profiles (id, name, org_id, is_default, is_super, created_at, updated_at)
    VALUES ($1, $1, $2, $3, $4, $5, $5)`,
    [id, orgId, flags.isDefault ?? false, flags.isSuper ?? false, NOW]
  );
}

async function seedOrg(db: DatabaseAdapter, id: string, parentOrgId?: string) {
  await db.upsertOrganization({
    createdAt: NOW,
    id,
    name: id,
    parentOrgId,
    slug: id,
    updatedAt: NOW,
  });
}

describe.each(backends)("org adapter on %s", (_name, open) => {
  let backend: Backend;
  let db: DatabaseAdapter;
  let sql: SqlClient;

  beforeAll(async () => {
    backend = await open();
    db = backend.adapter;
    sql = backend.sql;
  });

  afterAll(async () => {
    await backend.close();
  });

  test("deleteOrganization cascades owned rows and clears untracked ones", async () => {
    const id = ids();
    await seedOrg(db, id.orgA);
    await seedUser(sql, id.admin);
    await db.upsertOrgMember({
      createdAt: NOW,
      orgId: id.orgA,
      role: "admin",
      userId: id.admin,
    });
    await seedProfile(sql, `${id.orgA}_p`, id.orgA);
    await sql.run(
      `INSERT INTO tools (id, name, description, handler_type, org_id, created_at, updated_at)
      VALUES ($1, 'n', 'd', 'builtin', $2, $3, $3)`,
      [`${id.orgA}_tool`, id.orgA, NOW]
    );
    await sql.run(
      `INSERT INTO browser_sessions (id, user_id, session_token_hash, csrf_token_hash, created_at, expires_at, active_org_id)
      VALUES ($1, $2, $1, $1, $3, $3, $4)`,
      [`${id.orgA}_bs`, id.admin, NOW, id.orgA]
    );

    await seedOrg(db, id.team, id.orgA);
    expect(await db.deleteOrganization(id.orgA)).toBe(false);
    expect(await db.deleteOrganization(id.team)).toBe(true);

    expect(await db.deleteOrganization(id.orgA)).toBe(true);
    expect(await db.deleteOrganization(id.orgA)).toBe(false);
    expect(await db.getOrganizationById(id.orgA)).toBeNull();
    expect(await db.getOrgMember(id.orgA, id.admin)).toBeNull();
    expect(
      await sql.one("SELECT 1 FROM profiles WHERE id = $1", [`${id.orgA}_p`])
    ).toBeUndefined();
    expect(
      await sql.one("SELECT 1 FROM tools WHERE id = $1", [`${id.orgA}_tool`])
    ).toBeUndefined();
    expect(
      await sql.one(
        "SELECT active_org_id FROM browser_sessions WHERE id = $1",
        [`${id.orgA}_bs`]
      )
    ).toEqual({ active_org_id: null });
  });

  test("team creation begins, retries, completes and aborts", async () => {
    const id = ids();
    await seedOrg(db, id.orgA);
    await seedUser(sql, id.admin);
    await seedUser(sql, id.member);
    await db.upsertOrgMember({
      createdAt: NOW,
      orgId: id.orgA,
      role: "member",
      userId: id.member,
    });

    const input = {
      adminUserId: id.admin,
      creatorUserId: id.admin,
      organization: {
        createdAt: NOW,
        id: id.team,
        name: "Team",
        parentOrgId: id.orgA,
        slug: id.team,
        updatedAt: NOW,
      },
      requestHash: "hash",
      requestId: id.request,
    };

    // The creator must administer the parent.
    await expect(db.beginOrgTeamCreation(input)).rejects.toThrow();
    await expect(
      db.beginOrgTeamCreation({ ...input, creatorUserId: id.member })
    ).rejects.toThrow();
    await db.upsertOrgMember({
      createdAt: NOW,
      orgId: id.orgA,
      role: "admin",
      userId: id.admin,
    });

    const request = await db.beginOrgTeamCreation(input);
    expect(request).toMatchObject({
      adminUserId: id.admin,
      completedAt: null,
      parentOrgId: id.orgA,
      teamOrgId: id.team,
    });
    expect(await db.beginOrgTeamCreation(input)).toEqual(request);
    await expect(
      db.beginOrgTeamCreation({ ...input, requestHash: "other" })
    ).rejects.toThrow();
    expect((await db.getOrganizationById(id.team))?.setupPending).toBe(true);
    expect((await db.getOrgMember(id.team, id.admin))?.role).toBe("admin");

    // Completion needs the team's default and super profiles.
    expect(
      await db.completeOrgTeamCreation(id.orgA, id.request, id.team, NOW)
    ).toBe(false);
    await seedProfile(sql, `${id.team}_default`, id.team, { isDefault: true });
    await seedProfile(sql, `${id.team}_super`, id.team, { isSuper: true });
    expect(
      await db.completeOrgTeamCreation(id.orgA, id.request, id.team, NOW)
    ).toBe(true);
    expect(
      await db.completeOrgTeamCreation(id.orgA, id.request, id.team, NOW)
    ).toBe(true);
    expect((await db.getOrganizationById(id.team))?.setupPending).toBe(false);
    expect(
      (await db.getOrgTeamCreation(id.orgA, id.request))?.completedAt
    ).toBe(NOW);
    expect(await db.abortOrgTeamCreation(id.orgA, id.request, id.team)).toBe(
      false
    );

    const second = { ...input, organization: { ...input.organization } };
    second.requestId = `${id.request}2`;
    second.organization.id = `${id.team}2`;
    second.organization.slug = `${id.team}2`;
    await db.beginOrgTeamCreation(second);
    expect(
      await db.abortOrgTeamCreation(id.orgA, second.requestId, id.team)
    ).toBe(false);
    expect(
      await db.abortOrgTeamCreation(
        id.orgA,
        second.requestId,
        second.organization.id
      )
    ).toBe(true);
    expect(await db.getOrganizationById(second.organization.id)).toBeNull();
    expect(await db.getOrgTeamCreation(id.orgA, second.requestId)).toBeNull();
    expect(await db.getOrganizationById(id.orgA)).not.toBeNull();
  });

  test("invites are accepted once and an acceptance can be released", async () => {
    const id = ids();
    await seedOrg(db, id.orgA);
    await seedUser(sql, id.admin);

    const invite = {
      acceptedAt: null,
      createdAt: NOW,
      email: `${id.member}@example.com`,
      expiresAt: "2099-01-01T00:00:00.000Z",
      id: `${id.orgA}_inv`,
      invitedByUserId: id.admin,
      orgId: id.orgA,
      revokedAt: null,
      role: "member" as const,
      tokenHash: `${id.orgA}_hash`,
    };

    await db.createOrgInvite(invite);

    expect(await db.getOrgInviteByTokenHash(invite.tokenHash)).toEqual(invite);
    expect(
      (await db.getPendingOrgInvite(id.orgA, `  ${invite.email.toUpperCase()}`))
        ?.id
    ).toBe(invite.id);
    expect(
      (await db.listPendingOrgInvites(id.orgA, NOW)).map((row) => row.id)
    ).toEqual([invite.id]);
    expect(
      await db.listPendingOrgInvites(id.orgA, "2100-01-01T00:00:00.000Z")
    ).toEqual([]);

    const acceptedAt = "2026-12-02T00:00:00.000Z";
    expect(await db.markOrgInviteAccepted(invite.id, acceptedAt)).toBe(true);
    expect(await db.markOrgInviteAccepted(invite.id, acceptedAt)).toBe(false);
    expect(await db.getPendingOrgInvite(id.orgA, invite.email)).toBeNull();

    await db.releaseOrgInviteAcceptance(invite.id, "2026-12-03T00:00:00.000Z");
    expect(
      (await db.getOrgInviteByTokenHash(invite.tokenHash))?.acceptedAt
    ).toBe(acceptedAt);
    await db.releaseOrgInviteAcceptance(invite.id, acceptedAt);
    expect(
      (await db.getOrgInviteByTokenHash(invite.tokenHash))?.acceptedAt
    ).toBeNull();

    expect(await db.revokeOrgInvite(id.orgB, invite.id, NOW)).toBe(false);
    expect(await db.revokeOrgInvite(id.orgA, invite.id, NOW)).toBe(true);
    expect(await db.markOrgInviteAccepted(invite.id, acceptedAt)).toBe(false);
  });

  test("upsertOrgMember updates only the role and the last admin stays", async () => {
    const id = ids();
    await seedOrg(db, id.orgA);
    await seedUser(sql, id.admin);
    await seedUser(sql, id.member);
    await db.upsertOrgMember({
      createdAt: NOW,
      orgId: id.orgA,
      role: "admin",
      userContext: "context",
      userId: id.admin,
    });
    await db.upsertOrgMember({
      createdAt: "2027-01-01T00:00:00.000Z",
      orgId: id.orgA,
      role: "admin",
      userContext: null,
      userId: id.admin,
    });
    expect(await db.getOrgMember(id.orgA, id.admin)).toEqual({
      createdAt: NOW,
      orgId: id.orgA,
      role: "admin",
      userContext: "context",
      userId: id.admin,
    });

    expect(await db.updateOrgMemberRole(id.orgA, id.admin, "member")).toBe(
      false
    );
    expect(await db.deleteOrgMember(id.orgA, id.admin)).toBe(false);

    await db.upsertOrgMember({
      createdAt: "2026-12-02T00:00:00.000Z",
      orgId: id.orgA,
      role: "admin",
      userId: id.member,
    });
    expect(
      (await db.listOrgMembers(id.orgA)).map((member) => member.userId)
    ).toEqual([id.admin, id.member]);
    expect(await db.updateOrgMemberRole(id.orgA, id.member, "member")).toBe(
      true
    );
    expect(await db.deleteOrgMember(id.orgA, id.member)).toBe(true);
    expect(await db.deleteOrgMember(id.orgA, id.admin)).toBe(false);
    expect((await db.getOrganizationResourceCounts(id.orgA))?.members).toBe(1);
  });

  test("archive needs another active org and no active team", async () => {
    const id = ids();
    await seedOrg(db, id.orgA);
    await seedOrg(db, id.orgB);
    await seedOrg(db, id.team, id.orgA);

    expect(await db.tryMarkOrganizationArchived(id.orgA, NOW)).toBe(false);
    expect(await db.tryMarkOrganizationArchived(id.team, NOW)).toBe(true);
    expect(await db.tryMarkOrganizationArchived(id.team, NOW)).toBe(false);
    expect(await db.tryMarkOrganizationArchived(id.orgA, NOW)).toBe(true);

    const archived = await db.getOrganizationById(id.orgA);
    expect(archived?.archivedAt).toBe(NOW);
    expect(archived?.updatedAt).not.toBe(NOW);
    await expect(seedOrg(db, `${id.team}2`, id.orgA)).rejects.toThrow();
    expect(await db.getOrganizationById(`${id.team}2`)).toBeNull();
  });
});

test("deleteOrganization cascades on the FK-off test database too", async () => {
  const database = createInMemoryDatabase();

  try {
    await seedOrg(database.adapter, "org");
    await seedProfile(database.sql, "profile", "org");
    expect(await database.adapter.deleteOrganization("org")).toBe(true);
    expect(
      await database.sql.one("SELECT 1 FROM profiles WHERE id = 'profile'")
    ).toBeUndefined();
    // Foreign keys are off again after the delete.
    await seedProfile(database.sql, "orphan", "missing");
  } finally {
    await database.close();
  }
});

test("only one active organization cannot be archived", async () => {
  const database = createInMemoryDatabase();

  try {
    await seedOrg(database.adapter, "only");
    expect(
      await database.adapter.tryMarkOrganizationArchived("only", NOW)
    ).toBe(false);
  } finally {
    await database.close();
  }
});
