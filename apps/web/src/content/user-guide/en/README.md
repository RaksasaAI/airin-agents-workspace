# Airin User Guide

> A complete guide for business owners, organization admins, and team members.
> Language: English. Product version: 0.4.74. Example production: [useairin.id](https://useairin.id)
> Last remapped: **20 Nov 2026** (Accio Plugins \| Skills \| Connectors hub; Airin Library).

**Quick start:** open the [Page map](/guide/00-peta-halaman) (where to click) · ask **Airin** in chat · or open [Settings](/settings/preferences).

## How to read

1. See the screenshots and links in [00. Page map](./00-peta-halaman.md).
2. Start with [01. Getting started](./01-mulai.md) if you are new.
3. Pick the chapter that matches your work (table below).
4. Technical terms are in [14. Limits, FAQ, and glossary](./14-batas-faq-dan-istilah.md).

Each chapter covers: **who can do it**, **how to use it** (UI steps + links), **limits**, **common problems**, and **see also**.

## Contents

| Chapter | Content | For |
|---|---|---|
| [00. Page map](./00-peta-halaman.md) | Hyperlinks + screenshots of key menus | Everyone |
| [01. Getting started](./01-mulai.md) | Login, setup, Simple/Advanced mode, navigation, language, notifications, landing | Everyone |
| [02. Account and security](./02-akun-dan-keamanan.md) | Password, MFA, passkey, browser sessions, logout | Everyone |
| [03. Organizations and users](./03-organisasi-dan-pengguna.md) | Invite members, roles, teams, shared resources | Admin |
| [04. Agents](./04-agen.md) | Marketplace, create agents, soul, tools, skills, clone/export | Admin / owner |
| [05. Chat](./05-chat.md) | Send messages, attachments, slash, history, New chat, Cognito | Everyone |
| [06. Agent teamwork](./06-kerja-tim-agen.md) | Groups, Jovan orchestrator, `send_to_bot`, scenarios | Everyone |
| [07. Memory and knowledge](./07-memori-dan-pengetahuan.md) | Agent memory, org memory, knowledge base | Admin / owner |
| [08. Skills](./08-skills.md) | Built-in skills, assign, create, self-improving | Admin |
| [09. Files and artifacts](./09-file-dan-artifacts.md) | Files, HTML reports, public share, PDF | Everyone |
| [10. Automation and workflows](./10-otomasi-dan-workflow.md) | Schedules, webhooks, Workflows plugin | Admin |
| [11. Integrations and tools](./11-integrasi-dan-tools.md) | Builtin tools, Connectors (Composio + Airin Library + custom), Data View, Meet | Admin |
| [12. Channels](./12-channel.md) | Telegram, WhatsApp, Discord, Slack, Teams, CLI, Desktop | Admin |
| [13. Platform admin](./13-admin-platform.md) | Providers, workers, backup, audit, deploy | Platform admin |
| [14. Limits, FAQ, and glossary](./14-batas-faq-dan-istilah.md) | Limits, FAQ, glossary | Everyone |

## Quick summary

**Airin** = an AI agent platform for business teams. One organization has many agents (profiles). Each agent has its own role, memory, tools, and skills.

| UI mode | For | What you see |
|---|---|---|
| **Simple** | Business owners (default) | [Your team](/chat) (including **Airin**), Groups, [Marketplace](/marketplace), [Guide](/guide), [Settings](/settings/preferences). The last chat opens automatically |
| **Advanced** | Admins / operators | [Profiles](/profiles), the [Plugins](/settings/plugins) \| [Skills](/settings/skills) \| [Connectors](/connectors) hub, [Tools](/settings/tools), [Usage](/settings/usage) |

| How agents work together | When |
|---|---|
| Ask **Airin** (platform helper) | Setup, settings, inviting members, creating agents, “where do I click?” — answers include hyperlinks |
| Ask **Jovan** (orchestrator) | One question, several specialists; Jovan uses `send_to_bot` |
| Open a **Group** | Shared discussion with 2–12 agents on the same brief |
| `sub_agent` | One agent delegates a task to “itself” (must be assigned) |

## Related documents

- HTML product overview: [`../airin-product-overview.html`](../airin-product-overview.html)
- BRD / baseline: [`../current-state-brd-prd.md`](../current-state-brd-prd.md)
- Technical docs (English): [`docs/README.md`](https://github.com/RaksasaAI/airin-agents-workspace/blob/main/docs/README.md)

## Notes

- Button labels are written in **bold** exactly as in the UI. The dashboard follows the language chosen in **Language** (ID/EN).
- The **viewer** role has been removed. Only **admin** and **member** remain.
- This guide is for users, not developers. Code paths and API tables are not included.
- **Cmd+K** / **Ctrl+K** (command palette) is only available in **Advanced** mode. In Simple, use the sidebar menu.
- Personal preferences: account menu → **Personalisation** / **About you** dialog, or [Preferences](/settings/preferences).
- Copy an agent: the **Duplicate** UI button, dialog **Clone profile?** → **Clone**.
- Groups: change members via **Edit group**; stop hand-offs with **Stop after this reply**.
- Dashboard backup: **Download backup** (not “Export ZIP”).
- **Composio** API key: platform admin. Each user connects their own SaaS accounts in [Connectors](/connectors).
- Audit: platform API only; there is no Audit menu in the sidebar yet.
