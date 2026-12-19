# 14. Limits, FAQ, and glossary

> Limit numbers, what is not supported, common questions from business owners, and a glossary.

**Who can:** all readers.

## System limits (the ones you hit most)

| Area | Limit |
|---|---|
| Chat attachment | 5 MB |
| Knowledge base ZIP | 20 MB |
| Active profile MEMORY.md | 4096 bytes |
| Org memory inject / live file | ~2048 bytes / 8192 bytes |
| `sub_agent` | Max 5 children; not nested |
| `send_to_bot` | Depth 3; default timeout 5 minutes |
| Data View per tab | ~400,000 characters; read max 200 rows/call |
| Documents per group message | 5 |
| Group members | 2–12 agents |
| WhatsApp artifact | 16 MiB |
| Telegram file | ~5 MB |
| Plugin upload | 20 MB compressed / 100 MB uncompressed / 2000 files |
| Rate limit | 600/minute; auth 10/minute |
| Audit list | ≤ 200 |
| Setup import ZIP | 100 MiB |
| Core RSS (strategy) | ≤ 512 MB |

## Not supported (on purpose / not yet)

- The **viewer** role (removed)
- Signup / payment from the landing page (waitlist only)
- Nested teams; moving an existing org under a parent
- Nested `sub_agent`
- Sending files over Microsoft Teams
- Slack pairing in a channel (DM pairing only)
- The email tool on Telegram / Discord / WhatsApp
- `skill_manage` inside automations
- OCR for scanned PDFs
- Sandboxed plugins (plugins = trusted)
- Resuming the "last chat" across browsers/devices (`localStorage` only)
- Publishing Default Bot / Airin as a shared agent

## FAQ (≥ 20)

**1. What is the difference between Simple and Advanced?**  
Simple is for business owners (team, groups, marketplace). Advanced is for admins (Plugins \| Skills \| Connectors hub, tools, providers).

**2. Why is the chat empty every time I open Airin?**  
In Simple mode the last chat *in that browser* should open. If storage was cleared or you use another browser, start again or pick from history. Use **New chat** only when you actually want an empty one.

**3. Can admins read my chats?**  
Web chat history is private per owner. Platform admins can open it via a deep link for support. Channel chats follow the channel's participants.

**4. How does the agent know my business data?**  
Fill in **Org memory** (pinned), upload a **Knowledge base**, and/or connect **Data View** to a Google Sheet. Without that, agents tend to make things up.

**5. Why does the agent make up financial numbers?**  
The sheet is not in Data View yet, the tab `gid` is wrong, or the orchestrator did not call the specialist. Ask Jovan to use `send_to_bot` and make sure Dimas/Ardi have the sheet tools.

**6. The sheet is shared "anyone with the link" but it errors?**  
Usually the **tab gid is wrong**, not the sharing. Open the right tab, copy the URL from the address bar, and Add it again.

**7. Why does Data View reject the Transactions tab?**  
It is too large (> ~400,000 characters). Create a monthly summary tab for the agent.

**8. What is Jovan?**  
The Marketplace orchestrator. You ask through one door; it pulls in specialists via `send_to_bot`.

**9. When should I use a Group vs Jovan?**  
Jovan: one concise answer from many specialists. Group: you want to see the discussion between agents.

**10. How do I delete a chat?**  
Menu on the chat / agent → delete chat. Deleting an **agent** deletes its memory and all its chats (cannot be undone).

**11. Why is WhatsApp not replying?**  
The worker is stopped, pairing is not finished, or a group message has no mention/reply. Check **Workers** and the profile's channel page.

**12. Can one WhatsApp number serve two agents?**  
No. One bot/number per profile.

**13. Wrong reply language?**  
Change **Language** in Settings. Marketplace agents default to Indonesian; ask explicitly if you want another language.

**14. What is Cognito?**  
A temporary chat: not saved, does not write memory.

**15. How do I save a nice-looking report?**  
Ask for a dashboard/HTML; the agent uses the artifact-design template (summary → KPI → chart → table). Open it in Artifacts.

**16. Who presses Sync in Data View?**  
A human. Agents edit the local copy; Sync writes to Google Sheets.

**17. Can members invite people?**  
No. Only org admins.

**18. What is the difference between org memory and an agent's MEMORY?**  
Org = facts shared by all agents (admin). Agent MEMORY = notes specific to that agent.

**19. Are "self-learning" skills safe?**  
It depends on the org preset: off / ask / auto. For business use be careful; start with **ask**.

**20. Where can I see who signed up for the waitlist?**  
Platform admins — the admin waitlist (not in the member sidebar).

**21. Teams cannot send files?**  
Correct, that is a current limit of the Teams channel.

**22. How do I back up before an upgrade?**  
Export / scheduled backup; keep `AIRIN_SECRETS_KEY`. See [13](./13-admin-platform.md).

**23. Can the HR agent answer questions about labor law articles?**  
Install Alya + the `hr-uu-ketenagakerjaan` skill. Still have a human review legal decisions.

**24. Last chat missing on my phone?**  
It is stored per browser. On a new device, open it from history or continue manually.

## Quick troubleshooting

| Symptom | Check |
|---|---|
| No reply at all | Provider, API key, health |
| Channel silent | Workers Start, pairing |
| Tool error "not assigned" | Assign the tool/skill on the profile |
| 403 / CSRF | Sign in again; do not block cookies |
| Upload fails | Size vs the limits table above |

## Glossary

| Term | Meaning |
|---|---|
| **Organization** | Tenant boundary: members, agents, data |
| **Team** | An org under a parent (one level) |
| **Profile / Agent** | A bot with a soul, tools, skills |
| **Soul** | SOUL, STYLE, INSTRUCTIONS, MEMORY |
| **Session** | A saved conversation person ↔ profile |
| **Chat** | A session ready to accept turns |
| **Turn** | One user message + the agent's full reply (including tools) |
| **Branch** | A copy of a session up to one message, for another path |
| **Child chat** | A session from `sub_agent` |
| **Cognito** | Ephemeral chat (not to DB / memory) |
| **Artifact** | A file produced by an agent in the workspace / Artifacts |
| **Skill** | A work recipe (SKILL.md) that can be loaded |
| **Tool** | A function the agent calls (read file, sheet, …) |
| **Connectors** | Hub for SaaS apps (Composio) + Airin Library + custom connectors |
| **Custom connector** | An external tool server; uses the MCP protocol under the hood |
| **Airin Library** | Built-in data connectors (internal: Tapinall) |
| **Plugin** | An org capability package (Data View, Meet, …) in the Plugins tab |
| **Composio** | OAuth hub to SaaS apps (the Apps block in Connectors) |
| **Data View** | Local copy of a Google Sheet + Sync |
| **A2A / `send_to_bot`** | An agent sends a task to another agent |
| **Orchestrator** | An agent (Jovan) that delegates to specialists |
| **Simple / Advanced** | Owner vs admin UI mode |
| **Brief** | Shared instructions in an agent group |
| **Knowledge base** | Documents for agent search |
| **Org memory** | Shared organization facts |
| **Marketplace** ([/marketplace](/marketplace)) | Catalog of ready-to-install agents |
| **Pairing** | Connecting a messaging account to a profile |
| **Worker** | A channel bridge / automation process |

## See also

- [README](./README.md) — table of contents
- [`../airin-product-overview.html`](../airin-product-overview.html) — visual BRD/PRD summary
- [`../current-state-brd-prd-gaps.md`](../current-state-brd-prd-gaps.md) — product gaps

## Related pages

- [Guide index](/guide)
- [00. Page map](./00-peta-halaman.md)
- Ask **Airin** in [chat](/chat)
