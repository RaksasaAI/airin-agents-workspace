# 08. Skills

> This chapter explains skills: reusable work recipes for agents — built-in, Airin-only, opt-in, the laundry pack, how to invoke them, assigning, creating, self-learning (off / ask / auto), and permissions.

**Who can:** everyone uses the skills assigned to an agent; Platform admins manage the skill library in the dashboard; Organization admins control how agents learn skills; agent owners can adjust some behavior under **Agent → Behavior**.

## What is a skill?

**Why:** An agent's main prompt fills up fast if every procedure is piled into it. Skills separate out "how to do task X".

**Benefits:**
- One skill = one recurring workflow (triage, reports, SOPs).
- Can be assigned to many agents (global skill) or to just one agent (profile-scoped).
- The agent loads the full instructions only when relevant (`load_skill`), so the catalog stays light.

**How to use (overview):**
1. Identity and always-on rules stay in the soul / system prompt.
2. Skills add specific procedures.
3. Tools and connectors determine which actions are allowed — skills give guidance on when/how to use tools.

**Limits / notes:**
- Skills store **procedures**, not user facts (facts → memory; see [07. Memory and knowledge](./07-memori-dan-pengetahuan.md)).
- Skills with `disable-model-invocation` are not added to the automatic catalog — only via `/skill <name>`.

## Default built-in skills

Every profile gets the following default skills after the server sync (including a backfill to older profiles):

| Skill | Short description |
|-------|-------------------|
| `create-automation` | Schedules, reminders, saved automations |
| `manage-skills` | Create/edit/delete skills in the profile via `skill_manage` |
| `skill-installer` | Install skills from a public GitHub repository into the profile |
| `update-profile-memory` | Record facts in the active `MEMORY.md` |
| `archive-profile-memory` | Move facts to the monthly archive |
| `artifact-design` | HTML layout rules for reports/dashboards |
| `slide-deck-design` | 16:9 deck template (one slide per PDF page) |
| `composio-integrations` | Composio integration guide |
| `airin-guide` | Map of the Airin web pages (where settings are and who may change them) |
| `grounded-research` | Web research with numbered citations + a Sources list |

Some system skills (`create-automation`, `manage-skills`, `update-profile-memory`, `archive-profile-memory`, `artifact-design`) are hidden from the `/` picker, but can still be invoked explicitly with `/skill …`.

## Airin-only skills (super)

Only the **Airin** agent gets these extra skills by default:

| Skill | Short description |
|-------|-------------------|
| `create-plugin` | Create plugins |
| `create-profile` | Create a new agent (draft first, confirm, then create) |
| `create-skill` | Write/fix skills (draft in chat → confirm → save) |
| `coding-agent` | Hand repo work over to a coding agent via `bash` |

There are also runtime-only coding backend skills (`coding-backend-codex`, `coding-backend-claude-code`, `coding-backend-opencode`, `coding-backend-pi`, `coding-backend-cursor`) — used while the coding agent flow is active, not for everyday manual assignment.

## Opt-in skills (install manually)

Not auto-assigned. Assign them yourself when needed:

| Skill | Short description |
|-------|-------------------|
| `agent-browser` | Interactive browser automation via `bash` |
| `google-meet` | Google Meet flows |
| `knowledge-base-wiki` | Compile knowledge documents into a Markdown wiki |
| `hr-uu-ketenagakerjaan` | Answer Indonesian labor law (UU/PP Ketenagakerjaan) questions from the official text in the skill (used by the Marketplace agent Alya) |
| `google-workspace-docs` | Send documents to Google Docs / Sheets / Slides via Composio (PKWT, tables, decks — not HTML) |

## Laundry pack (12 skills)

The Laundry Innovation Summit pack skills are installed when the laundry pack is installed (not a default for every org):

| Skill | Short description |
|-------|-------------------|
| `laundry-local-context` | Local context for laundry businesses |
| `laundry-promo-patterns` | Promo patterns |
| `laundry-weather-triggers` | Weather triggers for content/ops |
| `laundry-openrouter-image` | Images via OpenRouter |
| `laundry-image-aspect-ratio` | Image aspect ratios |
| `laundry-content-writing-playbook` | Content writing playbook |
| `laundry-social-media` | Social media (agent Sari) |
| `laundry-whatsapp-support` | WhatsApp support (agent Rina) |
| `laundry-data-analyst` | Data analyst (agent Ardi) |
| `laundry-finance-dataview` | Finance + Data View (agent Dimas) |
| `laundry-visibility-apify` | Visibility (agent Gilang) |
| `laundry-ops` | Operations (agent Toni) |

## Invoking a skill in chat

**Why:** Sometimes you want to force a particular skill instead of waiting for the agent to pick one from the catalog.

**Benefits:**
- A quick picker in the composer.
- `/learn` turns notes/URLs/folders/a just-finished flow into a skill.
- Slash commands are still plain text — Airin reads `/skill <name>`.

**How to use:**
1. In the web chat composer, type `/` to open the list of skills assigned to the active agent.
2. Type to filter; arrow up/down; Enter to select; Escape to close.
3. The inserted result: `/skill skill-name`, then continue with your instructions.
4. Fallback command **`/learn`**: e.g. `/learn how to claim expenses: open the portal, New > Expense, attach the receipt, submit` or `/learn https://…` or a bare `/learn` after a conversation is done.
5. `/learn` and `skill_manage` are available on **web** and **CLI**. Not on Telegram / WhatsApp / Discord / Slack / automations.

**Limits / notes:**
- Automations and messaging channels do **not** get `skill_manage`.
- When write approval is on, creates/patches by the agent wait for admin approval.

## Assigning skills to an agent

**Why:** One agent doesn't need every skill in the world — only the ones relevant to its role.

**Benefits:**
- The skill catalog in the prompt stays focused.
- The same skill can be used by many agents.
- Usage is tracked (last matched, unused).

**How to use:**
1. Platform admin: open **Agent**, choose a profile, **Skills** section — add, assign, unassign, or inspect.
2. In the skill list, look for hints like **Last matched … · N uses**, the **Unused** badge (not shown for built-in system skills), and details: Created by, Catalog views, Matches, Updates.
3. Usage counts change from **web** and **CLI** chat only.

**Limits / notes:**
- Bundled system skills don't get the Unused badge — they stay assigned by design.
- Statistics don't change from messaging channels or automations.

## Installing skills from outside

**Why:** You want to use a public skill without writing one from scratch.

**How to use:**
1. In web/CLI chat: ask **"Install this skill"** and paste a link to a public GitHub directory or `SKILL.md`.
2. Or as platform admin: **Add skill → Install new → skills.sh** (file preview + a warning if the profile has `bash`).
3. References, scripts, and assets come along. Reinstalling restores missing files. An existing skill with different contents is not overwritten.
4. External programs the skill needs are still installed separately on the server.

## Creating your own skill

**Why:** Your team has unique SOPs — save them once, reuse them many times.

**Benefits:**
- A created skill is automatically assigned to the current profile.
- Can contain a local tool (`tool.js` / `tool.ts` / `tool.py`) or several Python scripts under `scripts:`.
- `SKILL.md` version history can be restored.

**How to use:**
1. Ask an agent that has `manage-skills`: "create a skill for …". Or ask **Airin** to use `create-skill` (draft → you OK it → save).
2. Or a platform admin creates/edits it in the dashboard under **Agent → Skills**.
3. Minimum format: a skill folder containing `SKILL.md` with frontmatter `name` (lowercase letters, digits, hyphens) and `description` (when to use it).
4. If there is a Python tool + `requirements.txt`, the platform admin installs the packages via **Install Python packages** on the skill page (not automatically on create).
5. **Version history**: open the skill → scroll to **Version history**. Labels: Created / Original / Updated / Restored / Suggested · Pending review. **Restore this version** saves the old copy as a new version. Optionally fill in a **Change note** before **Save**.
6. Skills with code in a member's profile folder: when **Ask me before saving a skill** is on, writes wait for approval; unreviewed code does not run until an admin approves it through the `approve_code` flow.

**Limits / notes:**
- Version history covers `SKILL.md` only, not supporting files.
- Bundled / plugin skills cannot be edited or restored in the UI.
- Profile pack import: skill `.py` files are only written when a platform admin imports; org admins get instructions without Python.

## Self-improving skills (agents learn)

**Why:** After complex work succeeds, the flow often gets lost in a single chat. Self-improving saves the flow as a skill.

**Benefits:**
- Less re-explaining of the same steps.
- Admins can require review before a skill goes live.
- Options to clean up stale skills and merge overlapping ones.

### Organization preset: Off / Ask me first / Automatic

Organization admin: **Settings** ([/settings/preferences](/settings/preferences)) ([Settings / Preferences](/settings/preferences)) → **Workspace → Organization → How bots learn skills**.

| Preset | UI label | In practice |
|--------|----------|-------------|
| **off** | **Off** | Agents don't save new skills from automatic learning (post-turn & curator/consolidate off; write approval off). |
| **ask** | **Ask me first** | Agents learn from chats; every new/changed skill needs your approval (post-turn review + write approval on). |
| **auto** | **Automatic** | Agents learn and tidy up skills on their own (post-turn on, curator + consolidate on, write approval off). |

The **Customize** button opens separate toggles if your setup doesn't match a single preset.

### Write approval (optional)

1. Org: **How bots learn skills → Customize → Ask me before a bot saves a skill**.
2. Or per agent: **Agent → your agent → Behavior → Ask me before saving a skill** (or follow the org default).
3. When the gate is on: skill changes go to **Proposals**. **Review** → **Approve** / **Reject**.
4. Platform admins can also open **Agent → profile → Proposals**.

### Learn from chats (optional)

1. Org: the **Bots learn from chats** card. Or **Agent → Behavior → Learn from chats**.
2. Default **off**. When on: after a successful turn that looks complex (many tools / error recovery) where the agent hasn't saved a skill in that turn, Airin reviews it in the background.
3. Write approval **off**: a suggestion card in the chat + an **Apply** button (nothing is written silently).
4. Write approval **on**: a proposal for the admin; the chat says it is waiting for approval.
5. Messaging channels are reviewed too when enabled; **Apply** is most convenient on web. Automations: no.

### `/learn` from a source

See the section on invoking skills. `/learn` uses `skill_manage` (create/patch) with the same skill rules; the same topic should update an existing skill rather than duplicate it.

### Auto clean-up (curator) & Merge similar skills

1. **Customize → Auto clean-up of skills**: default off. Freshness: stale after **30** days, archive after **90** days (adjustable; stale must come before archive).
2. The first pass after enabling only sets a baseline; then roughly every **7** days. **Dry run** / **Run now** are available.
3. Archive **moves** the skill folder (it doesn't delete it). There is no restore UI in this release yet: put the folder back, then assign it again.
4. **Merge similar skills**: opt-in LLM merging of overlapping agent-authored skills. Bundled/hub/human-authored skills are not touched. When write approval is on, a merge becomes an edit proposal; curator archiving is still not blocked by write approval.

### Where can skills be updated?

| Channel | Agent updates skills? | Learn from chats? |
|---------|-----------------------|-------------------|
| Web chat | Yes | Yes (when on) |
| CLI chat | Yes | Yes (Apply web-first) |
| Discord / Telegram / WhatsApp / Slack | No | Yes (when on) |
| Automations | No | No |

## Permissions

| Actor | Manage skills in dashboard/API | Use agents with skills | Change org learning gate | Approve skill proposals | Apply post-turn suggestions |
|------|-------------------------------|------------------------|--------------------------|-------------------------|-----------------------------|
| Platform admin | Yes | Yes | Yes | Yes | Yes |
| Organization admin | No (global library) | Yes | Yes | Yes | Yes |
| Member | No | Yes | Own agents only, in **Behavior** | No | Yes |

Skills vs Org Memory: a skill = how one bot works; Org Memory = shared org facts (proposals always need an admin).

## Common problems

| Symptom | Cause | Fix |
|---------|-------|-----|
| `/skill` doesn't appear in the picker | System skill hidden or not assigned yet | Assign the skill, or type `/skill name` manually |
| New skill isn't live | Write approval on | Admin opens **Proposals** → Approve |
| `skill_manage` fails in an automation | Rejected in automations | Create/edit the skill from web/CLI |
| Skill Python code errors | Not reviewed yet / packages not installed | Approve code; **Install Python packages** |
| Unused skills pile up | Never matched | Turn on Auto clean-up or unassign manually |
| `/learn` on WhatsApp doesn't work | Messaging channels don't support it | Use web or CLI |

## See also

- [04. Agents](./04-agen.md)
- [05. Chat](./05-chat.md)
- [07. Memory and knowledge](./07-memori-dan-pengetahuan.md)
- [09. Files and artifacts](./09-file-dan-artifacts.md)
- [10. Automation and workflows](./10-otomasi-dan-workflow.md)
- [11. Integrations and tools](./11-integrasi-dan-tools.md)

## Related pages

- [Skills](/settings/skills) (org catalog, platform admin)
- [Profiles](/profiles) → Skills per agent
- [00. Page map](./00-peta-halaman.md)
