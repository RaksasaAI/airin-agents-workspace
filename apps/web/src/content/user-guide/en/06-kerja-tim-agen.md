# 06. Agent teamwork

> This chapter explains agent groups, the Jovan orchestrator with `send_to_bot`, the `sub_agent` tool, when to use each, and three business scenarios.

**Who can:** Organization admins and Members (groups, chatting with Jovan). Assign the `sub_agent` tool: agent owner / Platform admin. Install Jovan from the Marketplace: Organization admin.

## Agent groups

**Why:** Several roles need to read the same brief and talk in one room, without copy-pasting between chats.

**Benefits:**
- One chat, 2–12 agents, one **Brief**.
- You choose who answers with `@handle` or `@all`.
- Private threads with one agent; agents can pass work to each other (limited chain); **Stop after this reply** halts it.
- HTML reports/dashboards with a fixed layout.

**How to — create a group:**
1. Open **Groups**. In Simple mode: in the sidebar below the team.
2. Press **New group**.
3. Enter a name. Optional: a photo.
4. Add **2 to 12** agents.
5. Write the **Brief** (max 4000 characters): the group's goal. Every member reads it.
6. Press **Create group**.

**How to — edit a group:**
1. In the **Groups** list, open the group menu → **Edit group**.
2. Or in an open group chat: actions menu → **Edit group** (add/remove members in the same dialog).
3. The group menu also has **Files** and **Memory** (side panel).

**How to — talk:**
1. Each agent has an `@handle` derived from its name. Type `@` in the composer to pick one.
2. Example: `@writer draft the intro` → only the writer.
3. `@all introduce yourselves` → every agent, in turn.
4. If an agent mentions another agent in its reply, that agent answers next. The hand-off chain is limited. Press **Stop after this reply** to stop after the current reply.
5. Replies are short; ask for detail when needed. Agent names and roles show on messages.

**How to — reports:**
1. Ask for a dashboard, chart, or report.
2. The agent saves HTML (example path `artifacts/…-dashboard.html`).
3. Fixed layout: executive summary → 3–5 key figures → chart (if there are numbers) → detail table. White background; follows light/dark theme.
4. Open it from the path in the reply or from **Artifacts**.

**How to — chats & threads:**
1. **New chat** in a group: a new session; same brief and members.
2. On an agent message: **Reply in thread** → talk privately with that agent. Other members do not see the thread.
3. Quick group search (**Advanced** mode only): **Cmd+K** (Mac) or **Ctrl+K** (Windows/Linux), type the group name. In Simple, open **Groups** in the sidebar.
4. Or ask Airin to create a group; Airin first asks you to confirm the name, members, and brief.

**Limits / notes:**
- Group members: 2–12.
- Attachments in group messages: at most **5** documents (when documents are allowed).
- Agents cannot use `@all` to wake everyone — only users can.
- Group sessions appear in **Recents** for that group.

## Jovan and `send_to_bot`

**Why:** One owner question often needs several specialists. You don't want to open five chats.

**Benefits:**
- **Jovan** (Orchestrator / Chief of Staff) = a single door.
- The `send_to_bot` tool sends a task to another agent in the same organization; that agent answers with its own instructions, memory, and tools.
- Jovan sums up one answer and names who supplied each fact.

**How to:**
1. An admin installs **Jovan** from the **Marketplace** ([/marketplace](/marketplace)) (see [04. Agents](./04-agen.md)).
2. Chat with **Jovan**. Ask as usual (example: “compare this week's revenue and the supplier contract risk”).
3. Jovan calls `send_to_bot` on specialists (Dimas, Nisa, etc.) — you don't need to open those agents first.
4. Read the combined answer. Check the colleague names it cites.

**How `send_to_bot` works (for you):**
- Target name: exact (case does not matter), or a unique prefix/fragment of the name.
- Default timeout: **5 minutes**.
- Cannot send to itself.
- Agent-to-agent chains stop after **3** steps.
- Name doesn't match → the error lists the agents in the organization.
- Available automatically in almost every chat turn. Not in read-only chats or turns that restrict tools.

**Limits / notes:**
- Specialists must already exist in the organization (installed from the Marketplace or created manually).
- Jovan must not invent figures/legal articles — data comes from specialists.
- Alya/Nisa still remind you: binding decisions need the labor office (Disnaker) / a lawyer.

## `sub_agent`

**Why:** One agent needs focused workers (research, review, planning) without switching profiles.

**Benefits:**
- Delegates to **the same profile** (not another specialist).
- Several `sub_agent` calls can run in parallel within one turn.
- Background mode: child chats sit under your chat in **Recents**.

**How to:**
1. Assign the `sub_agent` tool to the profile (opt-in; not default on custom profiles) — the **Tools** tab in **Profiles**.
2. Ask the agent to split the work (“research A and B separately”).
3. In the UI: a dedicated row with the task title + live status (e.g. “Searching web…”, “Writing answer…”). When done: a summary + the full output can be opened.
4. Background: ask “create 3 separate chats for X, Y, Z”. Child chats answer on their own; you stay in the parent chat. Open them via the **Open chat** link.

**Limits / notes:**
- Same profile only — it does not target other agents (that is `send_to_bot`).
- No nesting: a sub-agent does not call `sub_agent` again.
- At most **5** child chats per chat.
- Default timeout 5 minutes, max 10 minutes.
- Side effects in the profile workspace remain even if the parent times out.
- Automations without a chat: the run is not saved as a chat; audit via tool results / server logs.

## When to use which

| Approach | Use when | Don't use when |
|---|---|---|
| **Group** | You want several agents in **one room**, a shared brief, `@` who answers, private threads | One specialist is enough, or you only want an orchestrator summary without an open discussion |
| **Jovan + `send_to_bot`** | One question, many specialists, you want **one answer** with attribution | You want to hear agents debate in the same thread |
| **`sub_agent`** | One agent splits internal work (parallel research, review) | You need **another agent's** tools/memory — use `send_to_bot` or invite it to a group |

In short:
1. **Ask Jovan** → quiet orchestration to specialists.
2. **Open a Group** → a shared discussion you steer.
3. **`sub_agent`** → delegation to “itself” (the tool must be assigned).

## Three business scenarios

### 1. Laundry owner: revenue, weather, and promo captions

**Situation:** A rainy week. The owner wants machine load vs. weather, then an Instagram caption.

**Suggested steps:**
1. Chat with **Jovan**: “Estimated load for the next 7 days in Jakarta and rainy-day promo ideas.”
2. Jovan uses `send_to_bot` to **Ardi** (analyst) and **Sari** (social) if both are installed.
3. Read one answer: figures from Ardi, caption draft from Sari.
4. Open-discussion alternative: create a **Group** with Ardi + Sari + Toni, brief “rainy promo this week”, then `@ardi` for figures and `@sari` for copy.

**Result:** One decision (promo + capacity) without copy-pasting between chats.

### 2. SME HR: fixed-term (PKWT) leave and a job-ad draft

**Situation:** The owner asks about the legal articles on contract-worker leave and needs job-ad text.

**Suggested steps:**
1. Ask **Jovan** or **Alya** directly for the articles (skill `hr-uu-ketenagakerjaan`).
2. Jovan / Alya forward the recruitment deep-dive to **Maya** via `send_to_bot` when needed.
3. The owner edits the draft; binding decisions still go to Disnaker / an adviser.

**Result:** Article citations + a job-ad draft, with the “not legal counsel” boundary kept clear.

### 3. Internal team: competitor research then an HTML report

**Situation:** You have your own Operations agent with `sub_agent` and `web_search`. You need three angles (pricing, reviews, SOP) then one report.

**Suggested steps:**
1. In that agent's chat: “Run 3 background sub-agents: pricing, reviews, SOP checklist. Then combine them into an HTML report.”
2. Watch the `sub_agent` rows / child chats in **Recents** (max 5 children).
3. Ask for `save_artifact` of the report with a compact layout (or in a research+writer **Group**: ask for the group's standard HTML dashboard).
4. **Share artifact** if you need to send a link to a colleague (see [05. Chat](./05-chat.md)).

**Result:** Parallel research without switching profiles; the report is saved in Artifacts.

## Common problems

| Symptom | Cause | Fix |
|---|---|---|
| Can't create a group with < 2 or > 12 agents | Product limit | Pick 2–12 members |
| `@name` doesn't answer | Wrong handle / agent is not a member | Type `@` and pick from the list; **Edit group** |
| Jovan says the agent doesn't exist | Specialist not installed | Install from the Marketplace or create the agent |
| `send_to_bot` depth error | Chain > 3 steps | Shorten the chain; ask the specialist directly |
| No sub-agent row | Tool not assigned | Assign `sub_agent` in **Profiles → Tools** |
| 6th child chat fails | Max 5 children per chat | Close / finish old children, or start a new chat |
| Group hand-off keeps going | Chain not exhausted | **Stop after this reply** |

## See also

- [04. Agents](./04-agen.md)
- [05. Chat](./05-chat.md)
- [07. Memory and knowledge](./07-memori-dan-pengetahuan.md)
- [09. Files and artifacts](./09-file-dan-artifacts.md)
- [10. Automation and workflows](./10-otomasi-dan-workflow.md)

## Related pages

- [Groups](/groups)
- [Marketplace](/marketplace) (Jovan / orchestrator)
- [00. Page map](./00-peta-halaman.md)
