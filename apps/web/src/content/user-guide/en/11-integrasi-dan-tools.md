# 11. Integrations and tools

> Built-in tools, custom tools, Connectors (Composio + Airin Library + custom connectors), plugins (Workflows, Supermemory, Meet, Data View), browser, images, and coding agents.

**Who can:** Platform admins (assign tools, install-wide custom connectors including stdio and internal addresses, plugin packages, Composio key). Organization admins (enable plugins/apps, HTTP custom connectors owned by their own organization on public addresses, email mailbox, some providers). Members use tools that are already assigned; each person connects their own Composio account in Connectors.

## Mental model

- A profile only uses the tools assigned to it.
- Give the smallest set of tools that is needed.
- Skills + `bash` add capabilities (local browser, coding CLI) without new built-in tools.

## Builtin tools

**Why:** Without tools, an agent can only talk. Tools determine risk and capability.

**Benefits:** Read/write files, web search, email, sub-agents, artifacts, and more.

### Built-in tool table

| Tool | Default Bot / Airin | New custom profile | Short note |
|---|---|---|---|
| `write_file` | Yes | Yes | Text in the profile workspace |
| `save_artifact` | Yes | Yes | Saves in `artifacts/` + owner |
| `write_docx` | Yes | No | Word from Markdown |
| `delete_file` | Yes | No | |
| `edit_file` | Yes | Yes | Exact text replace |
| `read_file` | Yes | Yes | |
| `search_files` | Yes | Yes | Needs `rg` on the server |
| `knowledge_base_search` | Yes | Yes | KB documents with ready status |
| `web_search` | Yes | No | OpenAI/Anthropic or an Exa/Firecrawl/Serply backend |
| `web_fetch` | Yes | Yes | Public URLs; max body 1 MB; 30 s timeout |
| `email` | Yes | No | Install mailbox; org admins in chat; rejected on Telegram/Discord/WhatsApp |
| `extract_document_text` | Yes | No | PDF/Word/Excel; no OCR for scans; attachment ≤5 MB; text ≤256 KB |
| `bash` | Airin (default) | No | Shell on the host; coding / agent-browser |
| `sub_agent` | No (opt-in) | No | Max 5 child chats; not nested |
| `list_profile_sessions` | Airin | No | Reads the session list of other profiles (same org) |
| `read_profile_session` | Airin | No | Reads transcripts of other profiles |
| `close_session` | No (opt-in) | No | Closes a user's chat |
| `generate_image` | Yes (new agents) | Yes (seed) | PNG ≤5 MB; model from **AI Providers** |
| `org_memory_search` / `org_memory_list` | Automatic | Automatic | Not from the dashboard picker |

**Parallel-safe** (can run in parallel within one turn if every call is parallel-safe): `read_file`, `search_files`, `knowledge_base_search`, `web_search`, `web_fetch`, `sub_agent`. Mixed with `bash`/writes → the whole turn runs sequentially.

**Limits / notes:**
- File tools: max ~10 MB; do not read `config.ini`; do not leave the workspace / `tools/`.
- Profile memory: the `update-profile-memory` / `archive-profile-memory` skills + file tools; `MEMORY.md` soft limit 4096 bytes.
- `AIRIN_TENANT_BASH=0` removes bash from tenants (the CLI is unaffected).

**How to assign:** A platform admin opens **Agent** → profile → **Tools**.

## Custom tools

**Why:** Special integrations without waiting for a new built-in.

**How to use:**
1. A platform admin registers the module in **Settings → Agent tools → Tools** (a `.js` or `.py` file in the install's tools folder).
2. Assign it to a profile like a regular tool.
3. An org admin fills in keys in the **Configuration** playground (or the card in chat).

**Limits / notes:**
- 30-second timeout per call; a separate process (not inside the server).
- The child env only has `PATH`, `AIRIN_CONFIG_DIR`, `AIRIN_WORKSPACE_ROOT` + the saved tool settings (encrypted).
- Setting names: `UPPER_SNAKE_CASE`; `PATH`, `NODE_OPTIONS`, `PYTHONPATH`, and the `AIRIN_` prefix are forbidden.
- Python is sequential by default (not parallelSafe).

## Connectors (Accio hub)

**Why:** One place for SaaS apps, the Airin Library, and custom connectors — without MCP jargon in the dashboard.

**How to use:**
1. **Advanced** mode → sidebar **Plugins** → **Connectors** tab ([/connectors](/connectors)).
2. **Airin Library** — built-in data connectors (research, sheets, …). Status is Connected once configured.
3. **Apps** — the Composio list with app icons. Admin: Enable; each member: **Connect** their own account.
4. **Custom connectors** — additional tool servers. The **Custom connector** button opens the [management page](/settings/mcp) (**Add connector**).
5. Other hub tabs: [Plugins](/settings/plugins) (add-on systems) and [Skills](/settings/skills).

## Composio (SaaS: Gmail, Slack, GitHub, …)

**Why:** Agents act in your SaaS accounts without a custom API.

**How to use:**
1. Create an account at composio.dev; copy the **project API key** (not the `ck_` consumer key).
2. **Platform admin** (not org admin): **Settings → Integrations / Providers area → Composio** → paste the project API key → **Save**. This key card is for platform admins only.
3. Org admin: in [Connectors](/connectors) → **Apps**, enable the allowed apps.
4. Each member: **Connect** their own account.
5. Admin: assign toolkits to agent profiles on the agent page.

**Limits / notes:**
- Web chat uses the connection of the person speaking. Channels/CLI use the earliest org admin's connection.
- Automations without a person → personal Composio tools do not resolve.
- OAuth in channels needs a **Public web URL** that is not loopback.
- The production catalog is large (thousands of apps); agents use `composio__search_actions` + `composio__invoke_action` (not every tool at once).

## Custom connectors

**Why:** External tools (databases, SaaS) without writing Airin code. Under the hood it uses the MCP protocol; in the UI it is called a **custom connector**.

**How to use:**
1. Admin: [Custom connectors](/settings/mcp) → **Add connector** (HTTP, Sign-in, or Command).
2. **Test connection** → save.
3. **Agent** → profile → **Connectors** tab → **Add custom connector** or assign an existing one.
4. Tool names in chat: `{serverName}__{toolName}`.

**Limits / notes:**
- Org admin+ manage them; members use them after assignment.
- Status: Connected / Not connected / Connecting / Error.
- Common preinstalls: **exa**, **firecrawl**; **Airin Library** when configured.
- One-click popular: **Notion**, **Higgsfield**, **Supabase** (sign in to their hosted MCP).
- Sign-in needs a public URL; dynamic client registration only (pasting client_id/secret is not supported yet).
- Deleting a custom one: **Force delete** (detaches it from all profiles). Preinstalled ones cannot be deleted.

## Plugins

**Why:** Complete features (page + tools + data) without changing the core — for example a sheet maker, PPT, vibecoding later.

**How to use (general):**
1. Hub [Plugins](/settings/plugins) → **Add plugin** (agent folder / npm, depending on role).
2. Org admin: enable it for the organization.
3. Platform admin: assign the plugin's tools/skills to profiles.
4. Plugins with a UI: open them from the list of enabled plugins.

### Workflows

See [10. Automation and workflows](./10-otomasi-dan-workflow.md).

### Supermemory

**How to use:**
1. Org admin: **Official plugins → Supermemory → Install** → enable.
2. Needs a saved OpenAI provider (not a ChatGPT subscription for the worker).
3. Restart the Supermemory worker in **Workers** after changing the OpenAI provider.

**Limits / notes:** Old content migrates when read/searched; Airin backups do not contain the external Supermemory dataset; disabling falls back to the local copy.

### Data View (full)

**Why:** Reading a Google Sheet through Composio every time is expensive. Data View keeps a free copy for reading/editing; Google changes only on **Sync**.

**How to use:**
1. Org admin: install **Data View** → open it from **Installed plugins** (or in **Advanced** mode: `Ctrl+K` / `Cmd+K`).
2. Paste a Google Sheets link → **Add**. One link = one tab (`gid=` in the URL).
3. **Anyone with the link** sheets are downloaded directly (without Composio). Private sheets: connect **Google Sheets** in Composio first.
4. Edit cells (Enter saves, Escape cancels). **Add row** adds an empty row.
5. **Sync** writes changed cells to Google (your Google connection). **Refresh** reloads (unsynced edits are lost — there is a confirmation).
6. Assign the Data View tools + the **data-view** skill to a profile for chat.

**Limits / notes:**
- Max ~**400,000 characters** per tab. Larger → "This sheet is too large for Data View."
- Agents read max **200 rows** per call (default 50).
- **Sync is human-only** — agents do not press Sync.
- Sync works by cell position; if rows shifted in Google after the last refresh, refresh before editing.
- Changed cells are tinted yellow until synced.

### Google Meet

**Why:** Meet transcripts without a participant bot in the call.

**How to use:**
1. Org admin: **Settings → Workspace → Google Meet** → enable.
2. An OpenAI provider in **AI Providers** (for speech→text).
3. Install the Chrome extension from the Meet page → Load unpacked → Connect to the Airin address → Approve the code.
4. In the Meet tab: Airin icon → **Start transcription**.
5. Assign the Meet tools/skill to a profile to ask for summaries in chat.
6. Optional: **Import recording** (Composio Gmail/Drive; video ≤1 GiB / 2 hours). Upload Markdown ≤1 MiB or audio ≤7 MiB.

**Limits / notes:** The browser connection lasts ~90 days; the agent is read-only on permitted meetings; tell participants before recording.

## Generate image

**How to use:**
1. Set the model in **Settings → AI Providers → Image generation** (ChatGPT subscription default, `gpt-image-2`, or a compatible endpoint), or **Off**.
2. Ask in chat, or tag **@image** in the web composer.
3. Result: a PNG in **Browse Files → Artifacts**; rejected if >5 MB.

**Limits / notes:** Sizes `1024x1024` / `1024x1536` / `1536x1024` / `auto`; 180 s timeout; no edits/variations; one PNG per call.

## Cloud browser vs agent-browser

| | Cloud browser (Kernel) | Agent-browser |
|---|---|---|
| Where | A per-user browser on Kernel | Chrome on the Airin server |
| Login | You sign in in the **Browser** panel; kept across chats | Fresh each run (unless you set it up yourself) |
| Needs | Platform admin sets **AI Providers → Browser runtime → Kernel** | `bash` + the `agent-browser` skill + CLI/Chrome on the host |
| Automations | No (no user) | Yes (the skill docs mention chat or automations) |
| Approval | The agent asks for "yes" before sending/posting publicly | Follows the agent prompt |

**Cloud browser — how to use:** **Agent → Tools → Add tool → Cloud browser** (six tools at once). Watch the **Browser** panel; **Stop browser** to save the login (~10 minutes idle also saves).

## Coding agent (brief)

**Why:** Large repo work is better done in Codex / Claude Code / OpenCode / pi / Cursor Agent.

**How to use:**
1. Assign `bash` + the `coding-agent` skill (Airin has them by default).
2. Ask for a coding task in chat; the agent picks/installs the CLI (Cursor Agent is installed by the operator).
3. The chat provider's credentials are injected into the harness at spawn (Cursor Agent uses host auth).

**Limits / notes:** This is not `sub_agent`. The bash timeout can be up to 30 minutes. Host bash is not OS-isolated — for trusted profiles only.

## Common problems

| Symptom | Cause | Fix |
|---|---|---|
| Agent "doesn't have" a tool | Not assigned | **Agent → Tools** |
| Composio unreachable | Wrong key / network | Check the project key; server internet |
| Data View "too large" | Tab > ~400k characters | Use a summary tab / the right `gid` |
| Sync not available to the agent | Sync is human-only | Press **Sync** yourself on the plugin page |
| Meet without a transcript | No OpenAI / mic | Check **AI Providers** + Chrome permissions |
| Cloud browser missing from the picker | Kernel not set | Platform admin: **Browser runtime** |

## See also

- [10. Automation and workflows](./10-otomasi-dan-workflow.md)
- [08. Skills](./08-skills.md)
- [09. Files and artifacts](./09-file-dan-artifacts.md)
- [12. Channels](./12-channel.md)
- [13. Platform admin](./13-admin-platform.md)
- [14. Limits, FAQ, and glossary](./14-batas-faq-dan-istilah.md)
- [07. Memory and knowledge](./07-memori-dan-pengetahuan.md)

## Related pages

- [Connectors](/connectors)
- [Tools](/settings/tools)
- [Custom connectors](/settings/mcp)
- [Plugins](/settings/plugins)
- [Skills](/settings/skills)
- [Google Meet](/google-meet)
- [AI Providers](/settings/providers) (platform admin)
- [00. Page map](./00-peta-halaman.md)
