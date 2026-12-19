# 03. Organizations and users

> This chapter covers organizations, roles, invitations, changing roles, removing members, disabling accounts, parent org + teams + shared resources, chat history privacy, the org switcher, usage/quota, and the permission matrix.

**Who can:** **Member** (uses the workspace); organization/team **Admin** (manages people & org settings); **Platform admin** (manages the installation, disables users, removes orgs from use); **Parent org admin** (publishes resources & creates teams)

## Organizations

**Why:** The organization is the main data boundary. One team must not see another team's data.

**Benefits:**
- Separates members, agents, sessions, tools, skills, connectors, usage, and organization memory.
- One Airin installation can serve many organizations, or teams under a parent.

**How to use:**
1. The first organization is created in the setup wizard (**Create Organization**).
2. Other organizations (when allowed) are created from the **Org switcher** → **Create organization** (Advanced mode).
3. Admins open the **Organization** page from:
   - The account menu → **Organization**, or
   - The **System** → **Organization** navigation (Advanced).
4. In a standalone/parent organization you see **Organization settings**; in a team you see **Current team settings**.

**Limits / notes:**
- Organizations share some installation settings (provider keys, system defaults) that only a Platform admin can change.
- The last remaining organization cannot be removed from use.
- A parent cannot be archived while it still has active teams.

## Roles

**Why:** Access rights must be clear: who invites people, who configures the installation, who only uses agents.

**Benefits:**
- Only two organization roles: **Admin** and **Member**.
- Platform admin is an installation flag, not an org role.

**How to use:**
1. When inviting or adding a member, pick a role card:
   - **Admin** — “Manages members and settings”
   - **Member** — “Chats and uses agents”
2. Don't look for a viewer role — it has been removed.

| Actor | Scope | Can | Cannot (important) |
|---|---|---|---|
| **Platform admin** | Whole install | Create/remove orgs from use, providers, backup, upgrade, rotate the **Local API token**, **Disable** users across the install, search agents across orgs (command palette), open chats via deep link for support | Is not automatically a member of every team; their own chat history stays theirs only |
| **Parent org admin** | Parent organization | Publish resources to teams, **Add team**, view team summaries | Does not automatically read team chats/files |
| Org/team **Admin** | One org | Invite, change roles, remove org members, allowed org settings, view org usage/quota, org memory, export/import agent packs | Does not configure installation providers; does not create general profiles without a Platform admin (except paths the product allows) |
| **Member** | One org | Chat, Simple mode, Marketplace (when allowed), groups/connectors per permissions | Cannot invite members; no admin system pages |

**Limits / notes:**
- There is no **viewer** role.
- One person can be Admin in org A and Member in org B.
- A Platform admin who is also an org Admin can bypass invitation domain limits for contractors (see **Who can join**).

## Invite members

**Why:** New members join through controlled invitations.

**Benefits:**
- Send email invitations with the **Admin** or **Member** role.
- Restrict which email domains may join.

**How to use:**
1. Open **Organization** (as Admin).
2. On the members card, click **Invite by email** (the **Invite member** popover).
3. Enter the email, choose the **Admin** or **Member** role, and send the invitation.
4. Optional: **Add member** to add someone who already exists in the system (direct credential/member flow per the dialog).
5. The recipient opens the link → **Accept invitation** page → sets a **Password** → **Join organization**.

**Who can join (domain limits):**
1. In the member settings, find **Who can join**.
2. If the list is empty, it reads **Anyone can be invited**.
3. Add a domain in the **Add a domain, e.g. acme.com** field, then save.
4. Once a domain exists, invitations and direct adds reject emails outside the list. Subdomains follow their parent (`acme.com` allows `jane@eng.acme.com`).
5. A team uses its own list **and** the parent's list — new addresses must pass both. People already in the parent can join the team if the team's list allows them.
6. A Platform admin who is also an org Admin can still add/invite outside the list when needed (for example, contractors).

**Limits / notes:**
- Invitees have no dashboard access until they accept.
- Roles other than admin/member are rejected by the system.

## Change roles

**Why:** The same person can be promoted to Admin or demoted to Member without a new invitation.

**Benefits:**
- Adjust rights without creating a new account.

**How to use:**
1. Open **Organization** → member list.
2. Open the **Actions** menu for that person → **Edit**.
3. In the dialog, choose the **Admin** or **Member** card.
4. Save the change.

**Limits / notes:**
- Only Admins (and the relevant Platform admin paths) change roles.
- Make sure the organization still has an active Admin before demoting the last Admin.

## Remove a member from the organization

**Why:** Someone who moves teams must not keep seeing the org's agents and data.

**Benefits:**
- Revokes access to that organization.

**How to use:**
1. Open **Organization** → member list.
2. **Actions** menu → **Remove**.
3. Confirm the **Remove member?** dialog.
4. That person loses access to the organization.

**Limits / notes:**
- Removing from an org is not the same as **Disable** on the account across the installation.
- Channel pairings (Telegram/WhatsApp/Discord) are tied to the chat app identity — revoke them separately if needed.

## Disable a user

**Why:** When someone leaves or a password may have leaked, the account must be locked without deleting its history.

**Benefits:**
- Blocks login and every request from that account across the install.
- Can be turned back on with **Enable**.

**How to use:**
1. As a **Platform admin**, open **Organization** → the **Members** list.
2. Action menu next to the name → **Disable**.
3. The status in the list becomes **Disabled**.
4. To restore: **Enable**.

**Limits / notes:**
- Disable applies installation-wide, not to a single org.
- Airin refuses to disable the only Admin of an organization.
- Sessions already open are also rejected after disabling.
- Remove channel pairings separately.

## Parent organization, teams, and shared resources

**Why:** A parent company wants to share templates/agents/knowledge with several teams without mixing team chats and credentials.

**Benefits:**
- The parent publishes resources; teams use copies/permissions depending on the resource type.
- Each team has its own members, chats, files, memory, credentials, automations, usage, and local agents.

**How to use — create a team:**
1. Switch to the parent organization.
2. Open **System** → **Organization**.
3. Click **Add team**.
4. Fill in **Team name** and **Slug** (lowercase letters, numbers, hyphens).
5. Set the **First admin** (your user ID or another existing user).
6. Click **Create team**.
7. The **Teams** card shows a summary; open a team row → **Work in this team** to switch to that team.
8. Team admins use **Add person** to add people who are already organization members (and not yet in the team).

**How to use — shared resources:**
1. In the parent, open **Organization**.
2. The **Shared with every team** card has rows: Knowledge, Skills, Agents, Tools, Models.
3. Click **Manage** on a resource row.
4. Choose an item, then **Publish document** / **Publish skill** / **Publish agent** / **Publish tool** / **Publish model**.
5. To withdraw: **Unpublish**.

**Limits / notes:**
- Nested teams and moving an existing org under a parent are not supported. Teams are only one level below the parent.
- Publishing does not automatically assign every tool/skill to every agent — that still goes through agent assignment.
- **Default Bot** and **Airin** cannot be published.
- Published tools do not carry the parent's credentials; connect integrations in the team that executes them.
- Parent admins do not automatically read team chats/files. A team summary ≠ full access.
- Unpublish stops new use; it does not guarantee cancelling calls already in progress.
- A parent cannot be deleted/archived while active teams still exist.

## Chat history privacy

**Why:** Questions to agents often contain sensitive data; colleagues must not read each other's chats by default.

**Benefits:**
- Web history is private to the chat owner.
- Platform admins can still help with support via deep link without changing their own history list.

**How to use / behavior:**
1. In chat history, you only see chats you started — org Admins included.
2. Platform admins can open a chat via a direct link for support; their history list remains only their own.
3. Chats from Telegram, Discord, Slack, and WhatsApp follow the messaging channel model (not private per Airin user like personal web chats).
4. Old chats without an owner, or whose owner was deleted, may fall to the first Platform admin; owners of messaging channel chats are not changed by that rule.

**Limits / notes:**
- Cognito / temporary chats (if used) are not saved in history and do not write memory — see the chat guide where there is a dedicated section.
- Do not assume org Admins can audit all members' web chats; they cannot.

## Org switcher

**Why:** One person can be a member of several organizations or teams.

**Benefits:**
- Switch work context quickly.
- Create a new organization (Platform admin / permitted rights).
- See teams in the same list.

**How to use:**
1. In **Advanced** mode, open the **Org switcher** in the sidebar (it shows the active organization/team).
2. Choose another organization or team from the list.
3. To create a new org: **Create organization**, enter a name and slug, save.
4. On a team page, **Work in this team** also moves you into that team's context.
5. In **Simple** mode, the active organization name appears in the sidebar footer; for the full switcher, use **Advanced** or enter a team via the **Organization** page.

**Limits / notes:**
- After switching orgs, agents, files, and settings follow the active org.
- Orgs removed from use disappear from the switcher.

## LLM usage and quota

**Why:** Model costs must be visible so Admins know the current month's usage.

**Benefits:**
- See token/cost usage statistics on the **Usage** page.
- See the organization's monthly quota status (if there is a limit).

**How to use:**
1. **Advanced** mode → **Usage** navigation (or **Settings → Usage**).
2. Review the usage dashboard (day, model, statistic groups as shown).
3. As an org Admin, see the **LLM monthly quota** card:
   - No limit: a short line “This month: … turns · … tokens · no limit”.
   - With a limit: **Month**, **Status**, **Turns**, **Tokens** rows, plus percentage warnings and a reset at **00:00 UTC**.
4. The **Token usage in chat** switch in preferences only controls the usage display in the chat composer, not the org quota.

**Limits / notes:**
- The quota card is only for Admins of the active organization.
- Quota numbers follow the executing org/team; team usage is not added to the parent.
- Setting limit values (`tokenLimit` / `turnLimit`) is done on the installation/authorized admin side; the member UI usually shows status, not a free form for everyone.

## Remove an organization from use

**Why:** Test or leftover orgs can keep appearing in the switcher and running scheduled jobs.

**Benefits:**
- Hides the org from the switcher, chat, and workers.

**How to use:**
1. As a **Platform admin**, switch to the org to remove from use.
2. Open **System** → **Organization**.
3. Confirm **Delete organization** / **Delete organization?**.

**Limits / notes:**
- Regular org Admins cannot do this.
- Members, profiles, and files remain on disk; the org is only taken out of active use.
- The last org cannot be deleted. A parent with active teams cannot be archived first.

## Permission matrix (summary)

| Action | Member | Org/team Admin | Parent admin | Platform admin |
|---|---|---|---|---|
| Chat with agents in their org | Yes | Yes | If a member of that org | If a member / support path |
| Invite / change role / remove members | No | Yes | In the parent per role | Yes (plus special paths) |
| Set **Who can join** | No | Yes | Yes (in managed orgs) | Yes |
| **Disable** / **Enable** users install-wide | No | No | No | Yes |
| **Add team** / publish shared resources | No | No* | Yes | Yes (if parent capacity) |
| **Work in this team** / **Add person** | Per membership | Yes (team admin) | Summary + if a member | Per membership |
| View org **Usage** / quota | Limited | Yes (quota) | Per active org | Yes |
| **Delete organization** (from use) | No | No | No | Yes |
| Rotate **Local API token** | No | No | No | Yes |
| Change installation provider keys | No | No | No | Yes |
| Read other people's web chats from history | No | No | No | Support deep link only |
| Simple mode / Personalisation | Yes | Yes | Yes | Yes |

\*A standalone org Admin becomes a parent admin after creating the first team; before that there is no team publishing.

## Common problems

| Symptom | Cause | Solution |
|---|---|---|
| Invitation rejected | Domain not in **Who can join** | Add the domain, or ask a Platform admin |
| No viewer option | Role removed | Use **Member** |
| Cannot Disable someone | That person is the org's only Admin | Appoint another Admin first |
| Team doesn't see parent resources | Not yet **Publish**ed | Parent admin → **Shared with every team** → **Manage** → Publish |
| Cannot delete the parent | Active teams still exist | Empty/archive the teams first per procedure |
| Colleague's history not visible | Private by design | Normal; support via Platform admin + deep link |
| No org switcher | Simple mode | Switch to **Advanced**, or open **Organization** |
| Quota rejects a turn | Monthly limit reached | Wait for the UTC reset, or ask the installation admin to raise the limit |

## See also

- [01. Getting started](./01-mulai.md)
- [02. Account and security](./02-akun-dan-keamanan.md)

## Related pages

- [Organization](/organization) — invite members, teams, org memory
- [Preferences](/settings/preferences) — personal preferences
- [00. Page map](./00-peta-halaman.md) — screenshots of where to click
- Ask **Airin** in [chat](/chat) for step-by-step help
