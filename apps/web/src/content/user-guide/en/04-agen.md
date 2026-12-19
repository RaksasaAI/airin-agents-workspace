# 04. Agents

> This chapter covers built-in agents, the Marketplace, how to create and configure agents, soul, model, tools, skills, connectors, knowledge base, clone/export/import, pin/mute, role subtitles, and ACP chat agents.

**Who can:** Organization Admin (install from the Marketplace, export/import), Member (chat, create personal agents), agent owner / Platform admin (edit soul, tools, skills, connectors). Platform admin only for ACP Chat agents.

## Default Bot and Airin

**Why:** Every new organization needs ready-to-use agents without a long setup.

**Benefits:**
- **Default Bot** answers when a session or channel does not point to another agent.
- **Airin** helps admins: create agents, configure tools, create groups (confirmed in chat first).
- Both get the built-in tools and the standard bundled skills.

**How to use:**
1. Create a new organization (or do the first install). Airin creates **Default Bot** and **Airin** automatically.
2. **Simple** mode: open **Your team**. **Default Bot** appears with the subtitle **Assistant**. The **Airin** (super) profile is hidden in the Simple list.
3. **Advanced** mode: open the profile rail. Both agents are visible. Choose an agent, then chat or open the **Profiles** page.
4. Ask Airin in chat to create an agent or change a saved prompt. Airin shows a draft, then waits for your **OK** before saving.

**Limits / notes:**
- One **Default Bot** per organization (`isDefault`). You may delete it if the organization has at least 3 profiles; another non-Super profile becomes the default.
- **Airin** cannot be cloned and cannot be deleted.
- If a channel or session has no valid profile id, Airin uses that organization's **Default Bot**.
- The **Default Bot** soul is already filled in (identity, style, rules, memory). Edit it in the **Prompt** tab.

## Marketplace

**Why:** You need role-ready agents (HR, finance, sales) without writing a soul from scratch.

**Benefits:**
- One-click install creates a profile in your organization.
- Agents' default language: Indonesian (follows the user's language when clear).
- A ready laundry pack for a laundry shop demo.

**How to use:**
1. **Simple** mode: open **Marketplace** ([/marketplace](/marketplace)) in the sidebar. **Advanced** mode: open the **Marketplace** page ([/marketplace](/marketplace)).
2. Choose an agent. Read the description. Pick a photo if asked.
3. Organization Admin: press **Install**. Member: the view asks you to ask an admin to install it.
4. After installing, the agent appears in **Your team** / the profile rail. Open the chat.

### Core catalog agents

| Name | Sidebar role (EN) | Summary |
|---|---|---|
| **Jovan** | Orchestrator | Single entry point; pulls specialist answers via `send_to_bot` |
| **Alya** | HR · Labor law | Indonesian labor laws/regulations + PKWT documents to Google Docs (`hr-uu-ketenagakerjaan`, `google-workspace-docs`); not legal counsel |
| **Maya** | Recruiting | Job openings, shortlists, interview scores |
| **Rani** | Payroll | Draft payslips, THR/attendance checklists; not a tax consultant |
| **Dimas** | Finance | Receivables, cash notes, simple summaries |
| **Fajar** | Sales | Follow-ups, outreach, pipeline checklists |
| **Hana** | Customer Success | Draft customer replies (WhatsApp/chat) |
| **Kezia** | Social media | Captions and content plans; Instagram via Connectors when connected |
| **Bima** | Operations | SOPs, checklists, automation ideas |
| **Nisa** | Legal | Flags contract risks in plain language; not a substitute for a lawyer |

### Laundry Innovation Summit pack

Install the laundry pack (shop demo). Six agents:

| Name | Sidebar role (EN) | Summary |
|---|---|---|
| **Sari** | Social media | Laundry promo drafts and content calendar |
| **Rina** | WhatsApp support | WhatsApp-ready FAQ (hours, prices, status) |
| **Ardi** | Data analyst | Load vs weather forecasts + sheet/CSV data |
| **Dimas** | Finance | Reads sheets / Data View for cash flow (demo data) |
| **Gilang** | Visibility | Map listing/review summaries (Apify demo) |
| **Toni** | Operations | SOPs, SLAs, machine checklists |

**Limits / notes:**
- Browsing the catalog: all Members. Installing: organization Admins only.
- Composio (Instagram, Sheets, etc.) is optional; connect it in Connectors after installing if needed.
- The laundry pack uses demo data. Don't treat POS numbers as live and correct without your confirmation.

## Create an agent

**Why:** A new role needs its own agent (different instructions, tools, or knowledge).

**Benefits:**
- One agent = one clear purpose.
- Members can create personal agents; Platform admins can create full profiles.

**How to use:**
1. **Simple** mode: in **Your team**, press **+**. In the **New agent** dialog, fill in **Name**, optionally **First task**, then **Create**.
2. **Advanced** mode (not a Platform admin): press **New agent** in the rail. The **What do you need help with?** dialog, then **Create agent**.
3. Platform admin: **Manage profiles** / **New profile**, or open **Profiles** with create. Fill in the name, tools, and optionally an ACP Chat agent.
4. Or on the **Profiles** page (empty or the create dialog): press **Ask Airin**. Airin creates a draft in chat; confirm before it is saved.
5. New agents get basic file/knowledge tools. Extra tools must be requested or assigned in the dashboard.

**Limits / notes:**
- One profile = one purpose. Create a new profile if the instructions, tools, tone, or knowledge differ.
- A new agent's `MEMORY.md` starts empty.
- Shared agents from a parent organization: choose them in **System → Organization** (shared agents). Teams cannot change the source's identity/style/model; team memory and chats stay separate.

## Soul, style, instructions, memory

**Why:** A name alone is not enough. The soul defines who the agent is and how it works.

**Benefits:**
- Identity, writing style, working rules, and cross-session memory are clearly separated.
- Full memory can be archived without being lost.

**How to use:**
1. Open **Profiles** (Advanced mode / Profiles URL). Choose an agent.
2. Open the **Prompt** tab (**Agent prompt**).
3. Edit the soul files:
   - **SOUL.md** — identity
   - **STYLE.md** — voice and writing format
   - **INSTRUCTIONS.md** — operating rules
   - **MEMORY.md** — facts to remember across sessions
4. Optional: fill in the **System prompt** in the database for a short operational override. On a new install it is usually empty; identity lives in the soul.
5. Archive old memory via an agent skill (`archive-profile-memory`); monthly files go to the memory archive and are not part of the chat soul stack.

**Limits / notes:**
- Active `MEMORY.md`: soft limit of **4096 bytes**. When full → archive first, then add.
- Only the agent owner or a Platform admin manages the soul in the UI (not for shared agents).
- Org memory (shared organization facts) differs from per-agent `MEMORY.md` — see [07. Memory and knowledge](./07-memori-dan-pengetahuan.md).

## Model

**Why:** Some agents need a model different from the workspace default.

**Benefits:**
- An agent can use a fixed model.
- In Advanced chat, you can change the model for that turn.

**How to use:**
1. Open **Profiles** → choose an agent.
2. In the header, open **Select model** (search in **Search models…**).
3. For ACP agents: choose the model and **Reasoning effort** / **Effort** from the external agent's list (see the ACP section below).
4. In **Advanced** chat mode, open the model picker in the composer (`Select model and effort`). **Simple** mode does not show a model picker in the composer.

**Limits / notes:**
- The profile model replaces the workspace default for that agent.
- Manual choices in Advanced chat are saved per agent in the browser.

## Assign tools, skills, and connectors

**Why:** Agents may only use the capabilities you allow.

**Benefits:**
- Tools = actions (read files, web, email, etc.).
- Skills = ready-made instructions the agent loads with `load_skill` when relevant.
- Connectors = SaaS apps, Airin Library, or custom connectors.

**How to use:**
1. Open **Profiles** → choose an agent.
2. **Tools** tab: **Add tool**. Tools / Plugins / Apps subtabs as needed.
3. **Connectors** tab: **Add custom connector**, or **Add** to use an existing organization connector.
4. **Skills** tab: **Add skill** or **Create skill**.
5. In Advanced chat (Platform admin): type `/add-tool`, `/add-mcp`, `/add-skill`, or `/add-plugin` to open the assign dialog (the old `/add-mcp` slash = custom connector).
6. Advanced mode: agent menu → **Edit agent** if you are the owner, an organization Admin, or a Platform admin.

**Limits / notes:**
- Assigning in the dashboard: agent owner or Platform admin (`canManage`).
- `sub_agent` is opt-in — not default on custom profiles. See [06. Agent teamwork](./06-kerja-tim-agen.md).
- `send_to_bot` is automatic in almost every chat turn (not in read-only chats / limited-tools turns).

## Knowledge base (KB)

**Why:** Agents need searchable reference documents (SOPs, prices, policies).

**Benefits:**
- Upload documents; the agent searches with `knowledge_base_search` when the tool is assigned and the document is **ready**.
- ZIP many files at once.

**How to use:**
1. Platform admin: open **Chat → Browse Files** (or **Browse Files**) → **Knowledge** tab.
2. Press **Add document or ZIP**. Formats: txt, md, csv, pdf, docx, zip.
3. Wait for the **ready** status. Then chat with an agent that has `knowledge_base_search`.
4. Optional skill `knowledge-base-wiki`: ask the agent to build a wiki from ready documents (not automatic on upload).

**Limits / notes:**
- ZIP maximum **20 MB**. Each document maximum **20 MB**.
- The **Knowledge** tab in Files: Platform admin. Upload API: profile owner or Platform admin.
- Members/organization Admins see **Artifacts** in Files (files they created), not profile KB management.
- Duplicate names: skip or replace. Invalid/too-large ZIP: adds no documents.
- No OCR for scanned PDFs (only extractable text).
- Built-in Airin documentation (`llms.txt` URL): agents use `web_fetch`, not `knowledge_base_search`.

## Clone, export, import

**Why:** You want an agent variant, or to move one agent between organizations/installs.

**Benefits:**
- Clone = a quick copy in the same org.
- `.zip` pack = move one agent without a full backup.

**How to use — Clone:**
1. Open **Profiles** → choose an agent → **Prompt** tab.
2. In the footer, press **Duplicate**. **Clone profile?** dialog → **Clone**.
3. Result: `{name} (copy)` is selected. Soul, avatar, KB, prompt, model, tools, skills, connectors, and Composio toolkits are copied. `MEMORY.md` is empty. It is not the org default.

**How to use — Export / Import:**
1. Export: **Profiles** → agent → **Export agent** → confirm **Export**. Download the `.zip`.
2. Import: **Profiles** → **Import agent** / **Import profile**. Preview what will be created or skipped → confirm.
3. Import always creates a **new** profile. It never overwrites an existing one.

**Limits / notes:**
- **Airin** cannot be cloned.
- A pack does **not** contain: API keys, tokens, provider config, saved artifacts, chat history, attachments, plugin assignments.
- Tool/connector names missing at the destination: shown in the preview and skipped — reassign after import.
- Export: organization Admin / Platform admin / owner (per the pack UI). Import pack UI: organization Admin or Platform admin; the server may accept a Member's import as an owned personal agent.
- A pack ≠ a full install backup.

## Pin and mute

**Why:** Important agents stay at the top of the list; push notifications can be silenced per agent.

**Benefits:**
- Pin sets the order in the sidebar.
- Mute reduces push interruptions (it does not turn off the chat on screen).

**How to use:**
1. **Simple** mode: right-click / the agent row menu in **Your team**.
2. **Pin chat** or **Unpin chat**.
3. **Mute notifications** or **Unmute notifications**.
4. **Advanced** mode: rail menu → **Pin to top** / **Unpin**.

**Limits / notes:**
- Mute is stored in the browser (`localStorage`) and synced to the service worker cache for push.
- Mute does not close the chat in the app.

## Role subtitles

**Why:** In the team list, you want to see the role under the name, not just the name.

**Benefits:**
- Marketplace and laundry pack agents have ready role labels (in the dashboard language in Simple mode).
- In groups, speaker names can include the role.

**How to use:**
1. Install agents from the Marketplace or the laundry pack.
2. In **Your team**, read the line under the name (example: **Jovan** → **Orchestrator**; **Alya** → **HR · Labor law**).
3. **Default Bot** → **Assistant**. Custom agents without a mapping → a generic agent label.

**Limits / notes:**
- UI subtitles come from a mapping of agent id/name, not a separate field you edit in a form.
- The `roleOneLiner` text in the catalog goes into the instructions on install, not a separate on-screen label.

## ACP chat agent (summary)

**Why:** Coding teams already pay for Claude / Codex / OpenCode and want that model to answer in an Airin profile, still with Airin tools.

**Benefits:**
- The model loop runs in the ACP agent; chat, profile, and tools stay in Airin.
- Choose the model and reasoning level from the composer.

**How to use:**
1. **Platform admin** only.
2. Create or edit an agent: under **Chat agent**, choose **Claude**, **Codex**, or **OpenCode** (default **Airin** = built-in loop).
3. Make sure the agent's credentials exist on the server (API key / sign-in on the Airin machine).
4. Open the chat. The composer shows the models and effort that agent supports.
5. To return to the Airin loop: set **Chat agent** to **Airin**.

**Limits / notes:**
- ACP needs a child process on the server; the default Docker image may not include the binary — follow the platform admin setup.
- ACP agents use the profile workspace; shell/edits outside the workspace are rejected.
- Server operational details: ask a Platform admin / see the ACP docs.

## Common problems

| Symptom | Cause | Solution |
|---|---|---|
| No Install button in the Marketplace / told to ask an admin | Only organization Admins install | Ask an admin, or raise your role |
| Cannot edit soul / Tools | Not the agent owner and not a Platform admin; or a shared agent | Ask the owner/Platform admin; shared: change it at the parent source |
| Clone does not open a dialog | Full clone UI is for Platform admins | Ask a Platform admin, or export/import |
| Agent can't read the KB | Document not yet **ready**, or tool not assigned | Wait for ready; assign `knowledge_base_search` |
| Airin not shown in Simple | Super profile is hidden in Simple mode | Switch to Advanced, or use the **Ask Airin** flow from Profiles |
| ACP error in chat | Agent binary/credentials not on the server | Platform admin installs & authenticates the agent on the host |

## See also

- [01. Getting started](./01-mulai.md)
- [05. Chat](./05-chat.md)
- [06. Agent teamwork](./06-kerja-tim-agen.md)
- [07. Memory and knowledge](./07-memori-dan-pengetahuan.md)
- [08. Skills](./08-skills.md)
- [09. Files and artifacts](./09-file-dan-artifacts.md)
- [11. Integrations and tools](./11-integrasi-dan-tools.md)

## Related pages

- [Marketplace](/marketplace)
- [Profiles](/profiles)
- [Skills](/settings/skills)
- [Tools](/settings/tools)
- Ask **Airin** in [chat](/chat) to create a new agent
- [00. Page map](./00-peta-halaman.md)
