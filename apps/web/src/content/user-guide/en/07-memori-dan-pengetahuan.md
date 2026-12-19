# 07. Memory and knowledge

> This chapter explains how Airin remembers facts: per-agent memory, organization memory, group memory, the knowledge base (documents), the Supermemory plugin, and Cognito chats that do not write memory.

**Who can:** everyone uses memory in chat; Organization admins manage Org Memory and proposals; Platform admins upload knowledge ZIPs; Members read/search Org Memory and use knowledge that is ready.

## Agent memory (`MEMORY.md`)

**Why:** An agent needs to remember preferences, names, and valuable decisions across chats — without bloating the main prompt.

**Benefits:**
- Active facts go into the prompt as part of the agent's soul.
- The agent writes them itself through a skill, not through a long form.
- Old facts can be archived without being lost.

**How to:**
1. Open the agent in **Agent** (Advanced) or pick the agent in the sidebar (Simple).
2. Open the **Prompt** / soul tab to view or edit `MEMORY.md` if you want to fix facts by hand.
3. In a normal chat, state the fact you want remembered. The agent uses the `update-profile-memory` skill together with file tools (`read_file` / `edit_file` / `write_file`) to add a dated bullet.
4. If memory is full or you want to “forget but keep history”, ask the agent to archive. The `archive-profile-memory` skill moves bullets to the monthly archive `memory-archive/YYYY-MM.md`, then removes them from the active `MEMORY.md`.
5. Monthly archives are **not** loaded into the chat prompt. Only the active `MEMORY.md` is.

**Limits / notes:**
- Active file soft limit: **4096 bytes**.
- Typical format: a `# Memory Log` preamble plus dated sections `## YYYY-MM-DD` and bullets `- …`.
- The system skills `update-profile-memory` and `archive-profile-memory` are hidden from the `/skill` picker, but can still be called explicitly.
- A cloned agent starts with an empty `MEMORY.md` — continuity is not copied.
- **Cognito** chats refuse to write to `MEMORY.md` and the memory archive (see the Cognito section).
- Never store passwords or secrets in memory.

## Organization memory (Org Memory)

**Why:** Every agent in the organization needs the same facts (support hours, key customer names, policies) without copying them into each `MEMORY.md`.

**Benefits:**
- One shared source of facts, curated by admins.
- Members can search; agents can propose new facts.
- Change history can be undone or restored.

**How to:**
1. An organization admin opens **Settings** ([/settings/preferences](/settings/preferences)) ([Settings / Preferences](/settings/preferences)) → **Workspace → Organization → Org Memory** (the Organization page).
2. **Live memory** tab: see pinned facts + the latest log. Choose **Edit** to change the raw Markdown. Keep the structure `## Org Memory`, `## Pinned`, then date sections `## YYYY-MM-DD`.
3. **Proposals** tab: review agent proposals. **Approve** or **Reject**. Tick **Pin on approve** if the fact must always be in the prompt summary.
4. **History** tab: see change snapshots. **Undo latest** reverts to the previous revision. **Restore** on an older row reloads that snapshot as live memory (and records the restore as a new entry).
5. Use **Archive** when the pinned list grows too large — old facts move to a monthly archive, and the live file stays within limits.
6. Members and admins can read and search. Only admins write through the UI.
7. Agents (if the profile has the tools) use `org_memory_search`, `org_memory_list`, and `propose_org_memory`. Proposals wait in a queue until an admin approves. Do not propose secrets, credentials, or sensitive personal data.
8. On approval, Airin merges the fact into live memory (a model merge when a provider is available; if that fails, it appends mechanically and cleans up near-duplicates).

**Limits / notes:**
- Summary injected into the prompt: max **2048 bytes** (pinned + up to **20** latest log bullets).
- Live file on save: max **8192 bytes**.
- Change history: up to **50** revisions; older ones are dropped automatically.
- Proposals are stored in the database; they are not yet included in the workspace ZIP export.
- Cross-organization requests are refused (not found).
- Automations and sub-agents use member-level organization context if the profile has the tools.

### Org Memory roles

| Role | Read | Search | Write (UI) | In prompt | Agent tools |
|------|------|------|------------|--------------|-----------|
| Organization admin | Yes | Yes | Yes | Yes | Yes (if the profile has the tools) |
| Member | Yes | Yes | No | Yes | Yes (if the profile has the tools) |

## Group memory

**Why:** Decisions made in a group chat (project names, agreed preferences) must be remembered by all group members in later chats.

**Benefits:**
- One shared memory for every agent in that group.
- Agents write only after you agree — not one-sided suggestions.
- Does not mix with per-agent `MEMORY.md` or Org Memory.

**How to:**
1. Open **Groups**, enter the group, then chat as usual.
2. When you state or approve a valuable fact (decision, name, preference), an agent may save it with the `update_group_memory` tool.
3. To fix or delete an entry, the agent replaces the exact same text (`replaces`) or empties `entry` together with `replaces`.
4. All group members read that memory in every chat of that group.

**Limits / notes:**
- Capacity about **4096** characters. When full, replace or delete entries first.
- Only available in group chats (not ordinary 1:1 chats).
- Don't store secrets. Agent suggestions you have not approved must not be saved.
- Shared group files live in the group file panel; separate from text memory.

## Knowledge base (documents)

**Why:** Some documents (policies, catalogs, SOPs) must be searchable by agents, not memorized in short memory.

**Benefits:**
- Agents search with `knowledge_base_search` when that tool is assigned.
- Organization documents can be attached to several agents.
- The opt-in `knowledge-base-wiki` skill builds a Markdown wiki from ready documents.

**How to:**
1. Open **Chat → Browse Files** (or navigate to **Browse Files** / the **Files** page).
2. Choose the **Knowledge** tab.
3. Platform admin: upload TXT, Markdown, CSV, PDF files (and via ZIP also `.docx`) — each document max **20 MB**. Knowledge ZIP max **20 MB**.
4. Duplicate file names: choose to skip or replace the old document. Invalid / too-large ZIP: no documents are added.
5. The import result shows documents that are new, already present, unreadable, or unsupported. Duplicates inside a ZIP do not overwrite existing ones.
6. Agents only search documents with status **ready**.
7. Platform admins can attach shared organization documents to a profile; removing an attachment unlinks it, it does not delete the organization source.
8. The `knowledge-base-wiki` skill (opt-in): assign it to the agent first, then ask “compile wiki”. It is not automatic on upload. The wiki lives under the agent's knowledge base; shared organization documents are not compiled. Delete the wiki folder and compile again to rebuild.
9. Airin's built-in documentation (legacy source) appears in Knowledge. For questions about how to use Airin, the agent should fetch the documentation index and then the relevant page — not rely on `knowledge_base_search` for those legacy documents.

**Limits / notes:**
- Knowledge ZIP ≤ **20 MB**; each document ≤ **20 MB**.
- **No OCR** for scanned / image-only PDFs. Only extractable text.
- Chat attachments are separate: general limit **5 MB** per attachment; attachment text extraction also has no OCR.
- Members/org admins in **Files** usually only see their own **Artifacts** — managing Knowledge on the Files page is platform-admin territory.

## Supermemory (plugin)

**Why:** You want more semantic memory/knowledge search through an external service, without changing the existing upload and approval flows.

**Benefits:**
- Memory tools, Org Memory approval, and knowledge upload stay the same.
- Existing content moves to Supermemory the next time it is read/searched; new uploads sync too.
- You can fall back to the local copy if the plugin is turned off.

**How to:**
1. Organization admin: **Settings** ([/settings/preferences](/settings/preferences)) ([Settings / Preferences](/settings/preferences)) → **Agent tools → Plugins → Official plugins → Supermemory → Install**, then enable.
2. Airin uses the default OpenAI provider (or the first saved OpenAI one). A ChatGPT subscription is not supported by this worker. Add an OpenAI provider in **Settings → Agent tools → AI Providers** if there is none.
3. Self-managed server: open **Supermemory → Settings**, save the URL + API token, then **Check saved connection**.
4. After changing the provider, restart Supermemory in **Settings → Workspace → Workers**.
5. Keep using memory and knowledge as usual. Shared organization facts still need admin approval.
6. Ask agents to search knowledge in everyday language. Explicit regex searches still use the locally extracted text.

**Limits / notes:**
- One Supermemory server per organization; the address is locked once content is stored (the token can still be changed).
- Airin backups store the connection/tracking, **not** the external dataset — back up the Supermemory server separately.
- Disable/uninstall keeps the external data. Restore to the same organization for access; moving orgs needs a re-ingest.
- The plugin's **Memory** / **Knowledge** collections are separate from built-in memory; installing does not automatically record every conversation.
- PDF: text extraction stays local. This plugin adds no new OCR.

## Cognito: chats without a memory trail

**Why:** Sometimes you want to ask something without saving the chat and without changing agent memory.

**Benefits:**
- The chat does not go into History / the URL.
- Does not write `MEMORY.md` or the memory archive.
- Good for quick trials or data you don't want remembered.

**How to:**
1. In an empty chat composer (web), turn on the **Cognito** control (incognito icon). Label: *Cognito: a chat that is not saved and never written to memory*.
2. Chat as usual. Mode on: *Cognito is on. This chat is not saved and never written to memory.*
3. Turning Cognito off starts a new chat (the two modes are never mixed in the same session).

**Limits / notes:**
- Not saved in history; does not write memory.
- File tools refuse to write `MEMORY.md` and `memory-archive/YYYY-MM.md` in a Cognito session.
- The **BTW** side chat also runs as locked Cognito.

## Comparison table: which one to use?

| Type | Contents | Who writes | In prompt? | When to use |
|------|-----|---------------|---------------|---------------|
| Agent memory (`MEMORY.md`) | Per-agent preferences & facts | Agent (skill) / soul edit | Yes (soul) | “This agent remembers I like it brief” |
| Org Memory | Organization-wide facts | Admin UI; agents propose | Yes (summary ≤2048 B) | Support hours, key customer names |
| Group memory | Decisions in that group | Agent via `update_group_memory` | Yes, in group chats | Shared project decisions across 2–12 agents |
| Knowledge base | Long documents / SOPs | Upload (platform admin) | Via tool search | Catalogs, policies, text PDFs |
| Chat history | Per-user conversations | User & agent in the session | Active session context | Conversation details, not lasting facts |
| Cognito | Temporary only | Writes no memory | Not saved | Trials / no trail |

Skills store **procedures** (how to work). Memory stores **facts**. Don't put long SOPs into `MEMORY.md`.

## Tips for keeping memory clean

1. Store short one-line facts. Avoid long paragraphs in `MEMORY.md`.
2. When approaching 4096 bytes, archive old bullets first.
3. Facts for every agent → Org Memory (pin the ones that must always be visible).
4. Long documents → Knowledge, not memory.
5. Reject Org Memory proposals containing secrets or unnecessary personal data.
6. Use Cognito when testing data that must not be remembered.
7. After cloning an agent, build the new memory from scratch — don't rely on the old copy.
8. After filling Org Memory, test with the same question to several agents.

## Common problems

| Symptom | Cause | Fix |
|--------|----------|--------|
| Agent “forgets” an old fact | Already archived or beyond the Org Memory summary | Search the archive / `org_memory_search`; pin important facts |
| Can't add to Org Memory | Member account | Ask an admin to write it, or let the agent `propose_org_memory` |
| PDF can't be read | Scanned / image-only (no OCR) | Upload a text PDF or copy the text into `.md`/`.txt` |
| Knowledge ZIP fails | >20 MB or corrupt | Shrink the ZIP; make sure it contains `.txt`/`.md`/`.csv`/`.pdf`/`.docx` |
| Cognito still “remembers” in the next chat | New non-Cognito chat, or the fact is in Org Memory/KB | Turn Cognito off only when you want the session saved; check Org Memory |
| Supermemory error after migrating | Worker/backend not ready | Restart the worker or disable the plugin to fall back to local for now |
| Wiki empty after upload | Skill not assigned / not compiled | Assign `knowledge-base-wiki`, ask it to compile |
| Agent still invents the business name | Org Memory empty / not pinned | Fill **Pinned** in Org Memory |

## See also

- [03. Organizations and users](./03-organisasi-dan-pengguna.md)
- [04. Agents](./04-agen.md)
- [05. Chat](./05-chat.md)
- [06. Agent teamwork](./06-kerja-tim-agen.md)
- [08. Skills](./08-skills.md)
- [09. Files and artifacts](./09-file-dan-artifacts.md)
- [11. Integrations and tools](./11-integrasi-dan-tools.md)

## Related pages

- [Profiles](/profiles) → Memory
- [Organization](/organization) → org memory
- [Notifications](/notifications)
- [00. Page map](./00-peta-halaman.md)
