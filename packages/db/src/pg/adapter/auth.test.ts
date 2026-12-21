import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { LOCAL_CLIENT_USER_ID } from "@airin/core/local-auth";
import type { SqlClient } from "@airin/core/sql";
import type { DatabaseAdapter } from "../../types";
import { createDatabase, createInMemoryDatabase } from "../database";

const NOW = "2026-01-01T00:00:00.000Z";

const LATER = "2026-01-01T01:00:00.000Z";

const EARLIER = "2025-12-31T00:00:00.000Z";

interface Harness {
  adapter: DatabaseAdapter;
  close: () => Promise<void>;
  sql: SqlClient;
}

/** Unique ids, so the suite can also run against a shared Postgres server. */
function ids() {
  const tag = crypto.randomUUID().slice(0, 8);

  return (name: string) => `${name}_${tag}`;
}

async function seedUser(db: DatabaseAdapter, id: string, admin = false) {
  await db.createUser({
    createdAt: NOW,
    email: `${id}@example.com`,
    id,
    isPlatformAdmin: admin,
    passwordHash: "old-hash",
    updatedAt: NOW,
  });
}

async function seedOrg(sql: SqlClient, orgId: string, admins: string[]) {
  await sql.run(
    "INSERT INTO organizations (id, name, slug, created_at, updated_at) VALUES ($1, $1, $1, $2, $2)",
    [orgId, NOW]
  );

  for (const userId of admins) {
    await sql.run(
      "INSERT INTO org_members (org_id, user_id, role, created_at) VALUES ($1, $2, 'admin', $3)",
      [orgId, userId, NOW]
    );
  }
}

async function seedSession(db: DatabaseAdapter, id: string, userId: string) {
  await db.createBrowserSession({
    createdAt: NOW,
    csrfTokenHash: `${id}_csrf`,
    expiresAt: LATER,
    id,
    lastUsedAt: null,
    revokedAt: null,
    sessionTokenHash: `${id}_token`,
    userId,
  });
}

function authSuite(open: () => Promise<Harness>) {
  let h: Harness;

  beforeAll(async () => {
    h = await open();
  });

  afterAll(async () => {
    await h.close();
  });

  test("consumePasswordResetToken resets once across concurrent links", async () => {
    const id = ids();
    const user = id("user_reset");
    await seedUser(h.adapter, user);
    await seedSession(h.adapter, id("session"), user);

    for (const name of ["a", "b"]) {
      await h.adapter.createPasswordResetToken({
        consumedAt: null,
        createdAt: NOW,
        expiresAt: LATER,
        id: id(`reset_${name}`),
        tokenHash: id(`hash_${name}`),
        userId: user,
      });
    }

    const results = await Promise.all([
      h.adapter.consumePasswordResetToken(id("hash_a"), "new-a", NOW),
      h.adapter.consumePasswordResetToken(id("hash_b"), "new-b", NOW),
    ]);

    expect(results.filter((value) => value === user)).toHaveLength(1);
    expect(results.filter((value) => value === null)).toHaveLength(1);
    expect((await h.adapter.getUserById(user))?.passwordHash).toMatch(/^new-/);
    expect(await h.adapter.listBrowserSessionsForUser(user, NOW)).toEqual([]);
    expect(
      await h.adapter.consumePasswordResetToken(id("hash_a"), "x", NOW)
    ).toBeNull();
  });

  test("consumePasswordResetToken rejects an expired token", async () => {
    const id = ids();
    const user = id("user_expired");
    await seedUser(h.adapter, user);
    await h.adapter.createPasswordResetToken({
      consumedAt: null,
      createdAt: EARLIER,
      expiresAt: EARLIER,
      id: id("reset"),
      tokenHash: id("hash"),
      userId: user,
    });

    expect(
      await h.adapter.consumePasswordResetToken(id("hash"), "new", NOW)
    ).toBeNull();
    expect((await h.adapter.getUserById(user))?.passwordHash).toBe("old-hash");
  });

  test("email change: a new request voids the earlier link", async () => {
    const id = ids();
    const user = id("user_email");
    await seedUser(h.adapter, user);

    for (const name of ["first", "second"]) {
      await h.adapter.createEmailChangeToken({
        consumedAt: null,
        createdAt: NOW,
        expiresAt: LATER,
        id: id(`change_${name}`),
        newEmail: id(`${name}@example.com`),
        tokenHash: id(`hash_${name}`),
        userId: user,
      });
    }

    expect(
      await h.adapter.consumeEmailChangeToken(id("hash_first"), NOW)
    ).toEqual({ status: "invalid" });
    expect(
      await h.adapter.consumeEmailChangeToken(id("hash_second"), NOW)
    ).toEqual({
      email: id("second@example.com"),
      status: "applied",
      userId: user,
    });
    expect((await h.adapter.getUserById(user))?.email).toBe(
      id("second@example.com")
    );
  });

  test("email change: concurrent claims of one address apply once", async () => {
    const id = ids();
    const target = id("shared@example.com");

    for (const name of ["a", "b"]) {
      await seedUser(h.adapter, id(`user_${name}`));
      await h.adapter.createEmailChangeToken({
        consumedAt: null,
        createdAt: NOW,
        expiresAt: LATER,
        id: id(`change_${name}`),
        newEmail: target,
        tokenHash: id(`hash_${name}`),
        userId: id(`user_${name}`),
      });
    }

    const results = await Promise.all([
      h.adapter.consumeEmailChangeToken(id("hash_a"), NOW),
      h.adapter.consumeEmailChangeToken(id("hash_b"), NOW),
    ]);

    expect(results.map((result) => result.status).sort()).toEqual([
      "applied",
      "taken",
    ]);
  });

  test("recordMfaFailure counts every concurrent failure", async () => {
    const id = ids();
    const user = id("user_mfa");
    await seedUser(h.adapter, user);

    await Promise.all(
      Array.from({ length: 8 }, () =>
        h.adapter.recordMfaFailure(user, (previous) => ({
          failureCount: (previous?.failureCount ?? 0) + 1,
          lastFailureAt: NOW,
          lockedUntil: null,
          userId: user,
        }))
      )
    );

    expect((await h.adapter.getMfaFailureState(user))?.failureCount).toBe(8);
    await h.adapter.deleteMfaFailureState(user);
    expect(await h.adapter.getMfaFailureState(user)).toBeNull();
  });

  test("disableUserUnlessLastAdmin keeps one usable admin under concurrency", async () => {
    const id = ids();
    const admins = [id("admin_a"), id("admin_b")];

    for (const admin of admins) {
      await seedUser(h.adapter, admin);
    }

    await seedOrg(h.sql, id("org"), admins);

    const results = await Promise.all(
      admins.map((admin) => h.adapter.disableUserUnlessLastAdmin(admin, NOW))
    );

    expect(results.filter(Boolean)).toHaveLength(1);
    await h.adapter.enableUser(admins[results.indexOf(true)]!);
    expect(
      (await h.adapter.getUserById(admins[results.indexOf(true)]!))?.disabledAt
    ).toBeNull();
  });

  test("eraseUser anonymizes, clears auth state, and keeps one admin", async () => {
    const id = ids();
    const admins = [id("erase_a"), id("erase_b")];

    for (const admin of admins) {
      await seedUser(h.adapter, admin);
      await seedSession(h.adapter, `${admin}_session`, admin);
    }

    await seedOrg(h.sql, id("org"), admins);

    const erase = (userId: string) =>
      h.adapter.eraseUser({
        email: `erased-${userId}@deleted.invalid`,
        id: userId,
        passwordHash: "erased",
        updatedAt: NOW,
      });

    const results = await Promise.all(admins.map(erase));

    expect(results.filter(Boolean)).toHaveLength(1);

    const erased = admins[results.indexOf(true)]!;
    const kept = admins[results.indexOf(false)]!;

    expect(await h.adapter.getUserById(erased)).toMatchObject({
      disabledAt: NOW,
      email: `erased-${erased}@deleted.invalid`,
      name: null,
      passwordHash: "erased",
    });
    expect(await h.adapter.listUserOrganizations(erased)).toEqual([]);
    expect(
      await h.adapter.getBrowserSessionBySessionTokenHash(
        `${erased}_session_token`
      )
    ).toBeNull();
    expect((await h.adapter.getUserById(kept))?.email).toBe(
      `${kept}@example.com`
    );
    expect(await h.adapter.listUserOrganizations(kept)).toHaveLength(1);
  });
}

describe("auth adapter (PGlite, foreign keys on)", () => {
  authSuite(async () => createInMemoryDatabase({ foreignKeys: true }));

  // Install-wide claims: these need a database of their own.
  test("bootstrapInitialSetup claims once, even when raced", async () => {
    const h = createInMemoryDatabase({ foreignKeys: true });

    try {
      const input = (name: string) => ({
        member: {
          createdAt: NOW,
          orgId: `org_${name}`,
          role: "admin" as const,
          userId: `user_${name}`,
        },
        organization: {
          createdAt: NOW,
          id: `org_${name}`,
          name,
          slug: name,
          updatedAt: NOW,
        },
        user: {
          createdAt: NOW,
          email: `${name}@example.com`,
          id: `user_${name}`,
          isPlatformAdmin: true,
          passwordHash: "hash",
          updatedAt: NOW,
        },
      });

      // The CLI identity is not a human, so it does not block the claim, but
      // its email makes the admin insert fail and roll the org back.
      await h.adapter.createUser({
        createdAt: NOW,
        email: "taken@example.com",
        id: LOCAL_CLIENT_USER_ID,
        passwordHash: "hash",
        updatedAt: NOW,
      });
      await expect(
        h.adapter.bootstrapInitialSetup(input("taken"))
      ).rejects.toThrow();
      expect(
        await h.sql.one("SELECT 1 FROM organizations WHERE id = 'org_taken'")
      ).toBeUndefined();

      const results = await Promise.all([
        h.adapter.bootstrapInitialSetup(input("first")),
        h.adapter.bootstrapInitialSetup(input("second")),
      ]);

      expect(results.filter(Boolean)).toHaveLength(1);
      expect(await h.adapter.countHumanUsers()).toBe(1);
      expect(
        await h.sql.one<{ count: number }>(
          "SELECT count(*) AS count FROM organizations"
        )
      ).toEqual({ count: 1 });
    } finally {
      await h.close();
    }
  });

  test("the last usable platform admin cannot be disabled or erased", async () => {
    const h = createInMemoryDatabase({ foreignKeys: true });

    try {
      for (const id of ["platform_a", "platform_b"]) {
        await seedUser(h.adapter, id, true);
      }

      const results = await Promise.all([
        h.adapter.disableUserUnlessLastAdmin("platform_a", NOW),
        h.adapter.eraseUser({
          email: "erased@deleted.invalid",
          id: "platform_b",
          passwordHash: "erased",
          updatedAt: NOW,
        }),
      ]);

      expect(results.filter(Boolean)).toHaveLength(1);
      expect(await h.adapter.listPlatformAdminUsers()).toHaveLength(
        results[0] ? 2 : 1
      );
    } finally {
      await h.close();
    }
  });
});

const serverUrl = process.env.AIRIN_TEST_POSTGRES_URL;

describe.skipIf(!serverUrl)("auth adapter (Postgres server)", () => {
  authSuite(() => createDatabase(serverUrl ?? ""));
});
