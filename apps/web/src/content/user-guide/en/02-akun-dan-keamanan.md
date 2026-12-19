# 02. Account and security

> This chapter explains account preferences, passwords, password reset, MFA (TOTP), passkeys, browser sessions, user context (Personalisation), logout, and the Local API token for CLI/workers.

**Who can do it:** all logged-in users; the Local API token and platform MFA policy sections are **Platform admin** only

## General preferences

**Why:** Everyone needs a suitable language, time zone context, display, and notifications without changing organization data.

**Benefits:**
- Set the UI language and the default agent reply language.
- Set the theme and notifications.
- Optionally show token usage in chat (more relevant in Advanced).

**How to use it:**
1. Open **Settings** ([/settings/preferences](/settings/preferences)) ([Settings / Preferences](/settings/preferences)) from the sidebar footer, or the preferences path in Advanced.
2. In the **General** section:
   - **Appearance** — theme.
   - **Language** — **ID** / **EN**.
   - **Personalisation** — opens the **About you** editor (see the User context section below).
   - **Token usage in chat** — on/off switch.
   - **Notifications** — web push switch + **Test notification**.
3. Scroll to **Active sessions** and **Multi-factor authentication** on the same page (see the following sections).
4. In Simple, the **Advanced settings** button switches to Advanced mode and opens the customize page.

**Limits / notes:**
- The language preference affects the translated UI and the default agent reply language.
- Some button labels stay in English.
- The installation (instance) time zone is set by the Platform admin in the **Instance** section; a personal time zone can come from the About you / user context flow.

## Account profile (name, email, phone, password)

**Why:** The account owner must be able to update their login identity.

**Benefits:**
- Change the display name, email, phone.
- Change the password from the same dialog.

**How to use it:**
1. Open the account menu (avatar) at the bottom of the sidebar.
2. Click **Profile**.
3. Change **Name**, **Email**, and **Phone** (optional).
4. To change the email or password, fill in the **Password** section:
   - **Current** — your current password (required when changing email or password).
   - **New** — the new password.
   - **Confirm** — repeat the new password.
5. Click **Save changes**.
6. If the password changes, Airin signs out all sessions; you must **Sign in** again with the new password.

**Limits / notes:**
- Passwords must be at least 8 characters (same as setup and invitations).
- Changing the email requires the current password.
- Do not share your password; use organization invitations for new members.

## Password reset

**Why:** Users can get locked out if they forget their password.

**Benefits:**
- Request a reset link/token without logging in.
- Set a new password and sign in again.

**How to use it:**
1. On the login page, click **Forgot password?**.
2. On the **Reset password** page, fill in **Email**.
3. Click **Send reset link**.
4. If the system shows a token on screen (certain local installs), or you have a token from the email, continue by filling in **Reset token** and **New password**.
5. If there is no token in the URL yet, you can click **Use reset token** and paste the token.
6. When done (**Password reset**), click **Return to sign in** and log in with the new password.

**Limits / notes:**
- On some installations, the reset email depends on the server's outgoing mail configuration. If there is no email, the platform/self-host admin must use the available token path.
- After a successful reset, log in again with the new password.
- Changing the password from **Profile** also revokes other browser sessions.

## Multi-factor authentication (MFA) — TOTP authenticator

**Why:** A password alone is vulnerable if leaked; a one-time code adds a layer.

**Benefits:**
- Protect login with an authenticator app.
- Backup codes for recovery if you lose your phone.
- The platform can require MFA for certain roles.

**How to use it (enable on your account):**
1. Open **Settings** ([/settings/preferences](/settings/preferences)) → the security section / **Multi-factor authentication** card.
2. In the **Authenticator app** row, click **Add authenticator**.
3. Scan the QR code in the authenticator app (or enter the secret manually if the UI shows it).
4. Enter the verification code, then confirm.
5. Save the **Backup codes** shown now — they are not shown again securely after you leave the screen.
6. On your next login, after the password, enter the **Authentication code** and click **Verify**.
7. If you cannot open the authenticator, choose **Use a backup code instead**.

**How to use it (disable):**
1. On the same card, click **Disable authenticator**.
2. Confirm with a backup code or the method the dialog asks for.
3. The account's MFA status returns to not enrolled unless a passkey is still active.

**How to use it (platform policy — Platform admin):**
1. Open **Settings** ([/settings/preferences](/settings/preferences)) → **Instance**.
2. Set the platform MFA policy card:
   - **Off** — no second code is requested.
   - **Optional** — users may add one themselves.
   - **Required** — selected roles must enroll before using Airin.
3. Choose the required roles: **Admins** and/or **Members**.
4. Confirm the dialog if asked (for example **Require** / **Turn off**).

**Limits / notes:**
- Regenerating backup codes invalidates the old ones.
- If MFA is **Required** for your role and you have not enrolled, a **Multi-factor authentication required** warning appears with a **Set up authentication** button.
- Passkeys and authenticators can both serve as account MFA methods; the status is **Enabled** if either is active.

## Passkey

**Why:** Many devices support passkeys (iCloud Keychain, Windows Hello, security keys) without typing a code.

**Benefits:**
- Log in or verify with biometrics/your device.
- Can be combined with the account MFA flow.

**How to use it:**
1. Open **Settings** ([/settings/preferences](/settings/preferences)) → **Multi-factor authentication**.
2. In the **Passkey** row, click **Add passkey**.
3. Complete the browser/OS prompt.
4. Save backup codes if shown.
5. At login, use **Sign in with a passkey**, or follow the verification step if the server asks for a passkey after the password.
6. To disable: **Disable passkey**, then confirm with a backup code or the requested method.

**Limits / notes:**
- The device and browser must support WebAuthn/passkeys.
- If the passkey fails, use the authenticator/backup code fallback if available on the login screen.

## Browser sessions (Active sessions)

**Why:** An account can be open on several devices; lost/stolen sessions must be closable remotely.

**Benefits:**
- See the devices currently signed in.
- Sign out other sessions without changing the password (unless you also want to rotate credentials).

**How to use it:**
1. Open **Settings** ([/settings/preferences](/settings/preferences)) → the **Active sessions** card.
2. Each row shows the estimated device, last used/sign-in time, and expiry.
3. The current session is marked **This browser** — there is no sign-out button on that row (use **Log out** in the account menu).
4. On another session, click **Sign out** to revoke it.

**Limits / notes:**
- Changing the password from **Profile** revokes all sessions and forces a new login.
- A **Disable**d account rejects all requests, including sessions still open.

## User context (Personalisation / About you)

**Why:** Agents answer more relevantly when they know your role, projects, and rules — without sharing that with all org members.

**Benefits:**
- Stores personal notes for your conversations in the active organization.
- Can be filled in during the setup wizard or any time later.

**How to use it:**
1. From the account menu, click **Personalisation**, or in **Settings** ([/settings/preferences](/settings/preferences)) open the **Personalisation** row.
2. The **About you** dialog shows the context editor (Markdown content saved for you).
3. Edit the text for your role, projects, reply language, Always/Never rules, and time zone if shown in the form.
4. Save the changes in the dialog.
5. The context is used in your conversations in that organization; other members do not see it automatically.

**Limits / notes:**
- This is not shared organization memory (org memory is separate).
- **Set up later** in the wizard only postpones it; you can fill it in any time from the account menu / settings.
- A browser draft may reappear if you typed and then closed the wizard without finishing.

## Log out

**Why:** On shared devices, logging out prevents others from using your session.

**Benefits:**
- Closes the active session in this browser.

**How to use it:**
1. Open the account menu at the bottom of the sidebar.
2. Click **Log out**.
3. You return to the login page.

**Limits / notes:**
- **Log out** is different from **Sign out** on other sessions in the **Active sessions** list.
- Logging out does not disable the account; an admin **Disable**s accounts.

## Local API token (CLI and local workers)

**Why:** The CLI and Telegram/WhatsApp bridges on the same machine as the server use a local token, not the UI password.

**Benefits:**
- Rotate the token if it leaks or after staff changes.
- Copy the new token once when it is shown.

**How to use it:**
1. Sign in as a **Platform admin**.
2. Open **Settings** ([/settings/preferences](/settings/preferences)) → **Instance** → the **Local API token** section.
3. Click **Rotate token**.
4. Confirm the **Rotate the local API token?** dialog with **Rotate**.
5. Copy the token shown (**Copy**). The token is not shown again after you leave the screen.
6. Make sure the CLI/workers load the new token. Bridges still using the old token stop until reloaded/restarted.

**Limits / notes:**
- Only Platform admins can rotate this token in the UI.
- Rotation disconnects the local CLI/Telegram/WhatsApp bridges until the new token is used.
- Do not paste the token into public chats or tickets without a secure channel.
- Some demo hosts may hide sensitive instance sections.

## Security paths at a glance

| Goal | UI path |
|---|---|
| Change name/email/password | Account menu → **Profile** |
| Language, theme, notifications, MFA, sessions | **Settings** ([/settings/preferences](/settings/preferences)) ([Settings / Preferences](/settings/preferences)) |
| Personal agent context | Account menu → **Personalisation** |
| Password reset (forgotten) | Login → **Forgot password?** |
| Require MFA on the installation | Platform admin → **Settings** ([/settings/preferences](/settings/preferences)) → **Instance** |
| CLI/worker token | Platform admin → **Local API token** → **Rotate token** |
| Sign out | Account menu → **Log out** |

## Common problems

| Symptom | Cause | Solution |
|---|---|---|
| MFA keeps being requested | **Required** policy or enrollment not finished | Finish **Add authenticator** / **Add passkey** |
| Backup code rejected | The code was already used or replaced | Use another code; regenerate while still logged in |
| Cannot change email | **Current** password empty/wrong | Enter the current password |
| Signed out right after changing the password | Normal behavior (sessions revoked) | Log in again with the new password |
| **Rotate token** not shown | Not a Platform admin | Ask a Platform admin |
| Bridge disconnected after rotate | Worker still has the old token | Restart/reload the worker so it reads the new token |
| Notifications do not appear | Browser permission blocked / iPhone without Home Screen | Allow in the browser; on iPhone add to the Home Screen |
| Personalisation 404 | Server too old | Restart/upgrade the Airin server, try again |

## See also

- [01. Getting started](./01-mulai.md)
- [03. Organizations and users](./03-organisasi-dan-pengguna.md)

## Related pages

- [Preferences](/settings/preferences) — MFA, sessions, security
- [00. Page map](./00-peta-halaman.md)
