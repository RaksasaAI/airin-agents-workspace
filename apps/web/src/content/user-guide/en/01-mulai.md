# 01. Getting started

> This chapter explains what Airin is, how to sign in, first-time setup, invitations, Simple vs Advanced mode, the sidebar, the Cmd+K shortcut, language, theme, notifications, and the landing page and waitlist.

**Who can do it:** everyone (landing visitors, new users, Members, organization Admins, Platform admins)

## What Airin is

**Why:** Many businesses use one general-purpose AI assistant. The results get mixed and roles are hard to separate.

**Benefits:**
- One Airin server can host many organizations.
- Each organization has its own members, agents (profiles), tools, and data.
- Each agent has a clear role, instructions, memory, and tool access.
- The human team still decides; agents help get the work done.

**How to use it:**
1. Think of Airin as four parts: **organization** (data boundary), **profile/agent** (the bot you talk to), **tool access** (what the agent is allowed to do), and **channel** (web, CLI, Telegram, WhatsApp, Discord, Slack, Microsoft Teams).
2. A new organization usually already has a **Default Bot** (in Simple mode often labeled **Assistant**) and **Airin** (the admin helper agent).
3. Add specialist agents through the **Marketplace** ([/marketplace](/marketplace)), or ask **Airin** to help set up a profile.

**Limits / notes:**
- Airin is an agent platform, not a single assistant chat.
- Data is never mixed between organizations.
- The public demo is for exploration, not for real data or API keys.



## Ask Airin (one-point)

**Why:** One chat for setup, settings, and “where do I click?”.

**How to use it:**
1. In [Your team](/chat), open the **Airin** agent.
2. Ask, for example: “Where is the API key?”, “Invite a member”, “Install an agent from the Marketplace”.
3. Airin replies with clickable links (for example [Settings](/settings/preferences), [Organization](/organization), [Marketplace](/marketplace)) and can change the configuration for you with its tools.
4. For the full map + screenshots, open [00. Page map](./00-peta-halaman.md).

## Landing and waitlist

**Why:** Before having an account on a production instance, visitors need to learn about the product and register their interest.

**Benefits:**
- Read the product description without logging in.
- Submit the waitlist form to be contacted.
- Switch the landing language EN/ID.

**How to use it:**
1. Open the home page `/` (production example: the site your instance uses).
2. In the header, choose **Features**, **For your business**, **How to start**, **Join Waitlist**, or **Log in**.
3. To register interest, open **Join Waitlist** and fill in:
   - **Contact name**
   - **Company name**
   - **Business type**
   - **WhatsApp number**
   - **Email**
4. Click **Submit form**. If it succeeds, a message confirms the form was received.
5. Switch the landing language with the **Language** control on the same page (**ID** / **EN**).

**Limits / notes:**
- The waitlist does not create a dashboard account, and there is no payment in that form.
- Some self-hosted instances may not use the public waitlist landing; they go straight to login or setup.

## Onboarding on the landing page (How to start)

**Why:** Business owners need a short sequence before using agents.

**Benefits:**
- Know a realistic first step.
- Avoid drowning in technical settings right away.

**How to use it:**
1. On the landing page, open the **How to start** section.
2. Follow the three steps shown:
   1. **Pick the first job.**
   2. **Introduce your business.** — SOPs, files, apps.
   3. **Work together, get sharper.** — review results, then add tasks.
3. Once you have dashboard access, fill in your preferences via the account menu **Personalisation** or **Settings** ([/settings/preferences](/settings/preferences)) ([Settings / Preferences](/settings/preferences)).

**Limits / notes:**
- This section is a product guide on the landing page, not a server setup wizard.

## Login

**Why:** The dashboard and chat are only for valid accounts.

**Benefits:**
- Sign in with email and password.
- Optional: passkey or authenticator code.
- Reset your password if you forget it.

**How to use it:**
1. Open the **Sign in to Airin** page (or click **Log in** on the landing page).
2. Fill in **Email** and **Password**.
3. Click **Sign in**.
4. If verification is requested:
   - Passkey: follow the browser prompt (**Sign in with a passkey** or the verification flow).
   - Authenticator code: enter the **Authentication code**, then **Verify**.
   - Or choose **Use a backup code instead** and enter the **Backup code**.
5. Once successful, you usually land in chat ([`/chat`](/chat)).
6. Forgot your password: click **Forgot password?** — see chapter [02. Account and security](./02-akun-dan-keamanan.md).

**Limits / notes:**
- The shared demo (if available on the demo host) shows a sample email/password on the login page. Do not use it for real data.
- **Disabled** accounts cannot log in; old sessions are rejected too.
- If the platform requires MFA, you will be asked to set up an authenticator before continuing.

## First-time setup

**Why:** A new install has no admin, organization, or model provider yet.

**Benefits:**
- One wizard creates the first platform admin account and the first organization.
- Choose an LLM provider so chat can answer.
- Optionally fill in the “About you” context.

**How to use it:**
1. Open your instance's dashboard. A new install redirects to the wizard automatically.
2. **Account** step:
   - Fill in **Name**, **Email**, **Phone** (optional), **Password**, **Confirm Password** (at least 8 characters).
   - Click **Continue**.
   - Or choose **Upload backup ZIP** to restore from a backup, then restart and log in with an account from the backup.
3. **Organization** step:
   - Fill in the organization name and **Slug** (lowercase letters, numbers, hyphens).
   - Click **Create Organization**.
4. **Provider** step:
   - Add a model provider and choose the default model.
   - Other providers can be added later in the AI provider settings.
5. **About You** step (optional):
   - Answer short questions (role, work, reply style, language).
   - Or click **Set up later**.
   - The answers are saved as personal context (`USER.md`) for you in that organization — not shared with all members.
6. Once the provider is ready, Airin opens chat with the default profile. Send a test message.

**Limits / notes:**
- The first person to finish the wizard becomes the platform admin of that install.
- Some Docker/managed installs can skip the wizard via a seed admin in the environment — after that, complete your preferences in **Settings** ([/settings/preferences](/settings/preferences)).
- Without a valid model provider, chat may fail or be limited; check the provider settings again.

## Accept an invitation

**Why:** New members join through an invitation link, not open public sign-up.

**Benefits:**
- Join the organization that invited you.
- Set a password (new, or the one already used on the same instance).

**How to use it:**
1. Open the invitation link from the email or admin (it contains a token).
2. On the **Accept invitation** page, fill in **Password** (at least 8 characters).
3. Click **Join organization**.
4. Once successful, you enter that organization's chat.

**Limits / notes:**
- Without an invitation token, the page redirects to login.
- If the organization restricts email domains (**Who can join**), addresses outside the list are rejected (except special Platform admin cases — see the organization chapter).
- Before acceptance, an invitation gives no dashboard access.

## Simple vs Advanced mode

**Why:** Business owners need a simple view; admins need full control.

**Benefits:**
- **Simple**: focus on the agent team, groups, marketplace.
- **Advanced**: settings, the Plugins \| Skills \| Connectors hub, tools, usage.

**How to use it:**
1. At the bottom of the sidebar, open the account menu (avatar).
2. In the **Mode** row, choose **Simple** or **Advanced**.
3. The mode is saved in your browser.

| Mode | For whom | What you see |
|---|---|---|
| **Simple** (internal code `owner`; default for new installs) | Business owners | **Your team** (agents + role under the name), **Groups**, **Marketplace** ([/marketplace](/marketplace)), **Settings** ([/settings/preferences](/settings/preferences)) ([Settings / Preferences](/settings/preferences)). Tool details are collapsed. Opening a chat resumes that agent's last conversation (saved per browser). |
| **Advanced** | Admins / operators | Full profile rail, **Settings**, **Plugins** sidebar (Plugins \| Skills \| Connectors hub), Tools, **Usage**, organization switcher |

**Limits / notes:**
- In Simple, choose **New chat** or the `/new` path for an empty conversation.
- The **Airin** (super) agent is hidden from the Simple list; it is still there for admins in Advanced.
- The command palette (**⌘K** / **Ctrl K**) only works in **Advanced** mode.

## Sidebar

**Why:** Main navigation differs between Simple and Advanced.

**Benefits:**
- Simple: quickly pick an agent, group, or the marketplace.
- Advanced: access system pages and settings.

**How to use it (Simple):**
1. On the left, see **Your team** — the list of agents with their role under the name.
2. Click an agent to open your last chat with that agent.
3. Below the agent list, open **Groups** if there are agent groups.
4. Footer: **Marketplace** ([/marketplace](/marketplace)), **Settings** ([/settings/preferences](/settings/preferences)), the organization name, and the account menu.
5. Hide/show the sidebar with the sidebar control if available (**Hide sidebar** / **Show sidebar**).

**How to use it (Advanced):**
1. Use the profile rail and app sidebar for the **Organization**, **Usage**, Tools, **Plugins** hub (Plugins \| Skills \| Connectors), and other settings pages.
2. Switch organizations with the **Org switcher** in the sidebar (see the organization chapter).

**Limits / notes:**
- Per-agent notification mute is available from the agent's context menu (**Mute notifications** / **Unmute notifications**).
- Pin an agent chat with **Pin chat** / **Unpin chat**.

## Command palette (⌘K / Ctrl K)

**Why:** In Advanced, jump quickly to a page, agent, or group without clicking through many menus.

**Benefits:**
- Search agents and groups.
- Jump to navigation pages.
- Platform admins can search agents across the organizations they can access.

**How to use it:**
1. Make sure you are in **Advanced** mode.
2. Press **⌘K** (Mac) or **Ctrl K** (Windows/Linux).
3. Type in the **Jump to a page, agent or group...** box.
4. Choose a result in the **Agents**, **Groups**, or page navigation group.

**Limits / notes:**
- Not available in **Simple** mode.
- Results follow the active organization and your access rights.

## Interface language (EN / ID)

**Why:** Indonesian and international teams can use the same UI.

**Benefits:**
- Switch the UI language.
- The language also becomes the default reply language of agents (unless you ask otherwise).

**How to use it:**
1. Open **Settings** ([/settings/preferences](/settings/preferences)) ([Settings / Preferences](/settings/preferences)) → the **General** section.
2. In the **Language** row, choose **ID** or **EN**.
3. The change is saved to your account preferences.

**Limits / notes:**
- The whole dashboard (Simple and Advanced mode), this guide and the built-in plugins follow the chosen language.
- Product names, technical terms (for example **API key**, **webhook**) and error messages from the server stay in English.
- The landing page has its own ID/EN copy; the landing default tends to be Indonesian.

## Display theme

**Why:** Comfortable reading by day or night.

**Benefits:**
- Choose light, dark, or follow the system.

**How to use it:**
1. Open the account menu at the bottom of the sidebar.
2. In the **Theme** row, choose **Light**, **Dark**, or **System**.
3. Or in **Settings** ([/settings/preferences](/settings/preferences)) → **Appearance**, use the same theme switch.

**Limits / notes:**
- The theme preference is saved in the browser/account depending on the local display implementation.

## Notifications

**Why:** Agent replies can finish while you are away from the screen.

**Benefits:**
- Get a browser notification when a reply is ready.
- Test notifications on this device.

**How to use it:**
1. Open **Settings** ([/settings/preferences](/settings/preferences)) ([Settings / Preferences](/settings/preferences)) → **Notifications**.
2. Turn on the switch with the hint text: notify when a reply is ready while you are away from the screen.
3. Allow notifications in the browser dialog if asked.
4. Optional: click **Test notification**.
5. In the agent list (Simple), you can also **Mute notifications** / **Unmute notifications** per agent.

**Limits / notes:**
- Browsers that do not support web push do not show the full switch; on iPhone you usually need to add Airin to the Home Screen first.
- If notifications are blocked in the browser settings, enable them there again.

## After setup: first practical steps

**Why:** Finishing setup does not mean the team is ready to use.

**Benefits:**
- A safe order of work for business owners.

**How to use it:**
1. Send a test message to the **Default Bot** or an agent from the **Marketplace** ([/marketplace](/marketplace)).
2. Open the **Marketplace** ([/marketplace](/marketplace)) → **Install** the agents you need (example: Jovan as orchestrator).
3. Invite team members (organization chapter) if you are an Admin.
4. Fill in **Personalisation** / **About you** so agents know your context.
5. Connect channels (WhatsApp/Telegram/etc.) if needed — see the separate channel guide.

**Limits / notes:**
- Installing Marketplace agents follows organization permissions.
- Do not enter API keys or sensitive data in the shared demo.

## Common problems

| Symptom | Cause | Solution |
|---|---|---|
| Goes straight to the wizard, not login | The install is still empty | Finish setup: account → organization → provider |
| Login fails | Wrong password, disabled account, or wrong MFA | Check/reset the password; ask an admin to **Enable**; enter the MFA code/backup code |
| Chat does not answer | Provider not configured correctly | Check the AI provider in settings; test again |
| No ⌘K | Simple mode | Switch to **Advanced** in the account menu |
| Some text is in English | A message from the server, a product name or a technical term | Normal; server messages are not translated |
| Waitlist fails to save | Network or form validation | Check the fields, submit again |
| Invitation rejected | Email domain restricted or token expired | Ask an admin to renew the invitation or the domain list |

## See also

- [02. Account and security](./02-akun-dan-keamanan.md)
- [03. Organizations and users](./03-organisasi-dan-pengguna.md)
