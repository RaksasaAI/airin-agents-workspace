import { AirinApiError, type EmailOutboundAdapter } from "@airin/core";
import type { DatabaseAdapter, StoredEmailChangeTokenRecord } from "@airin/db";
import type { AuthService } from "./auth-service";

/**
 * Email change with proof of ownership (M-07): the new address receives a
 * single-use link and becomes the account's address only when it is opened.
 * Until then sign-in, invites and password resets keep using the old one.
 */

const EMAIL_CHANGE_EXPIRY_MINUTES = 60;

export interface EmailChangeDependencies {
  authService: Pick<AuthService, "hashToken">;
  databaseAdapter: Pick<
    DatabaseAdapter,
    | "cancelEmailChangeTokens"
    | "consumeEmailChangeToken"
    | "createEmailChangeToken"
  >;
  email: EmailOutboundAdapter;
  getWebPublicUrl: () => string | undefined;
}

function generateEmailChangeToken(): string {
  return `tc_email_${crypto.randomUUID().replace(/-/g, "")}${crypto.randomUUID().replace(/-/g, "")}`;
}

/**
 * Stores the pending change and mails the confirmation link to the new
 * address. Throws 503 when no mail could be delivered, so nothing changes
 * without a confirmation.
 */
export async function startEmailChange(
  deps: EmailChangeDependencies,
  user: { id: string; email: string },
  newEmail: string
): Promise<void> {
  const now = new Date();
  const token = generateEmailChangeToken();

  const record: StoredEmailChangeTokenRecord = {
    consumedAt: null,
    createdAt: now.toISOString(),
    expiresAt: new Date(
      now.getTime() + EMAIL_CHANGE_EXPIRY_MINUTES * 60 * 1000
    ).toISOString(),
    id: `email_change_${crypto.randomUUID().replace(/-/g, "")}`,
    newEmail,
    tokenHash: deps.authService.hashToken(token),
    userId: user.id,
  };

  const webPublicUrl = deps.getWebPublicUrl();

  const instruction = webPublicUrl
    ? `Confirm the new address: ${webPublicUrl}/confirm-email?token=${encodeURIComponent(token)}`
    : `Email change confirmation code: ${token}`;

  await deps.databaseAdapter.createEmailChangeToken(record);

  const delivery = await deps.email.send({
    subject: "Confirm your new Airin email address",
    text: [
      "Someone asked to use this address for an Airin account.",
      "",
      instruction,
      "",
      `This link expires on ${record.expiresAt}. If you did not ask for this, ignore this message; nothing changes.`,
    ].join("\n"),
    to: newEmail,
  });

  if (!delivery.ok) {
    // Void the link: the user never received it, and a later request starts over.
    await deps.databaseAdapter.cancelEmailChangeTokens(
      user.id,
      new Date().toISOString()
    );

    throw new AirinApiError(
      "Changing your email needs a confirmation email, and email delivery is not configured. Ask a platform admin to set up email, then try again.",
      503
    );
  }

  // The old address learns about the request; failure here changes nothing.
  void deps.email
    .send({
      subject: "Your Airin email address is being changed",
      text: [
        `A change of this account's email address to ${newEmail} was requested.`,
        "",
        "It takes effect only when the new address confirms it. If this was not you, change your password and contact your administrator.",
      ].join("\n"),
      to: user.email,
    })
    .catch(() => undefined);
}

/** Applies a confirmed change. Returns the user id and the new address. */
export async function completeEmailChange(
  deps: EmailChangeDependencies,
  token: string | undefined
): Promise<{ userId: string; email: string }> {
  const trimmed = token?.trim();

  if (!trimmed) {
    throw new AirinApiError("Email change token is required.", 400);
  }

  const result = await deps.databaseAdapter.consumeEmailChangeToken(
    deps.authService.hashToken(trimmed),
    new Date().toISOString()
  );

  if (result.status === "taken") {
    throw new AirinApiError("An account with that email already exists.", 409);
  }

  if (result.status !== "applied") {
    throw new AirinApiError(
      "Email change link is invalid or has expired.",
      400
    );
  }

  return { email: result.email, userId: result.userId };
}
