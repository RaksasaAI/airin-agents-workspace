import { describe, expect, test } from "bun:test";
import type { EmailOutboundAdapter } from "@airin/core";
import { createInMemoryDatabaseAdapter } from "@airin/db";
import { AuthService } from "./auth-service";
import { OrgService } from "./org-service";

interface SentMail {
  subject: string;
  text: string;
  to: string;
}

function setup(delivery: "ok" | "unconfigured" = "ok") {
  const sent: SentMail[] = [];

  const email: EmailOutboundAdapter = {
    send(input) {
      sent.push({ subject: input.subject, text: input.text, to: input.to });

      return Promise.resolve(
        delivery === "ok"
          ? { ok: true }
          : { error: "Email is not configured.", ok: false }
      );
    },
  };

  const databaseAdapter = createInMemoryDatabaseAdapter();
  const authService = new AuthService();

  const orgService = new OrgService(
    databaseAdapter,
    authService,
    email,
    () => "https://airin.example.com"
  );

  return { databaseAdapter, orgService, sent };
}

async function createAdmin(orgService: OrgService, slug: string) {
  const created = await orgService.createOrganization({
    admin: { email: "admin@acme.com", name: "Acme Admin", phone: "" },
    name: "Acme",
    slug,
  });

  return {
    password: created.adminMember!.temporaryPassword!,
    userId: created.adminMember!.member.userId,
  };
}

function linkToken(mail: SentMail | undefined): string {
  const match = mail?.text.match(/confirm-email\?token=([^\s]+)/);

  if (!match?.[1]) {
    throw new Error("no confirmation link in the mail");
  }

  return decodeURIComponent(match[1]);
}

describe("email change needs the new address to confirm (M-07)", () => {
  test("the address changes only after the link is opened", async () => {
    const { databaseAdapter, orgService, sent } = setup();
    const admin = await createAdmin(orgService, "acme-m07-a");

    const response = await orgService.updateOwnProfile(admin.userId, {
      currentPassword: admin.password,
      email: "new@acme.com",
    });

    expect(response.email).toBe("admin@acme.com");
    expect(response.pendingEmail).toBe("new@acme.com");
    expect((await databaseAdapter.getUserById(admin.userId))?.email).toBe(
      "admin@acme.com"
    );

    const confirmation = sent.find((mail) => mail.to === "new@acme.com");
    expect(sent.some((mail) => mail.to === "admin@acme.com")).toBe(true);

    const completed = await orgService.completeEmailChange(
      linkToken(confirmation)
    );

    expect(completed).toEqual({ email: "new@acme.com", userId: admin.userId });
    expect((await databaseAdapter.getUserById(admin.userId))?.email).toBe(
      "new@acme.com"
    );
    await expect(
      orgService.completeEmailChange(linkToken(confirmation))
    ).rejects.toMatchObject({ status: 400 });
  });

  test("refuses the change when no confirmation email can be sent", async () => {
    const { databaseAdapter, orgService, sent } = setup("unconfigured");
    const admin = await createAdmin(orgService, "acme-m07-b");

    await expect(
      orgService.updateOwnProfile(admin.userId, {
        currentPassword: admin.password,
        email: "new@acme.com",
      })
    ).rejects.toMatchObject({ status: 503 });
    expect((await databaseAdapter.getUserById(admin.userId))?.email).toBe(
      "admin@acme.com"
    );
    await expect(
      orgService.completeEmailChange(linkToken(sent[0]))
    ).rejects.toMatchObject({ status: 400 });
  });

  test("a newer request voids the earlier link", async () => {
    const { orgService, sent } = setup();
    const admin = await createAdmin(orgService, "acme-m07-c");

    for (const address of ["first@acme.com", "second@acme.com"]) {
      await orgService.updateOwnProfile(admin.userId, {
        currentPassword: admin.password,
        email: address,
      });
    }

    const first = sent.find((mail) => mail.to === "first@acme.com");
    await expect(
      orgService.completeEmailChange(linkToken(first))
    ).rejects.toMatchObject({ status: 400 });
  });

  test("an address taken before confirming is refused", async () => {
    const { databaseAdapter, orgService, sent } = setup();
    const admin = await createAdmin(orgService, "acme-m07-d");

    await orgService.updateOwnProfile(admin.userId, {
      currentPassword: admin.password,
      email: "contested@acme.com",
    });
    await orgService.createOrganization({
      admin: { email: "contested@acme.com", name: "Other", phone: "" },
      name: "Other",
      slug: "acme-m07-other",
    });

    const confirmation = sent.find((mail) => mail.to === "contested@acme.com");
    await expect(
      orgService.completeEmailChange(linkToken(confirmation))
    ).rejects.toMatchObject({ status: 409 });
    expect((await databaseAdapter.getUserById(admin.userId))?.email).toBe(
      "admin@acme.com"
    );
  });

  test("confirming signs the account out everywhere", async () => {
    const { databaseAdapter, orgService, sent } = setup();
    const admin = await createAdmin(orgService, "acme-m07-e");
    const now = new Date().toISOString();

    await databaseAdapter.createBrowserSession({
      activeOrgId: null,
      createdAt: now,
      csrfTokenHash: "csrf",
      expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
      id: "browser_session_m07",
      lastUsedAt: now,
      revokedAt: null,
      sessionTokenHash: "session-hash-m07",
      userId: admin.userId,
    });
    await orgService.updateOwnProfile(admin.userId, {
      currentPassword: admin.password,
      email: "moved@acme.com",
    });
    await orgService.completeEmailChange(
      linkToken(sent.find((mail) => mail.to === "moved@acme.com"))
    );

    const session =
      await databaseAdapter.getBrowserSessionBySessionTokenHash(
        "session-hash-m07"
      );

    expect(session?.revokedAt).not.toBeNull();
  });
});
