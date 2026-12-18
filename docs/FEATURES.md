# Features

What Airin does, who can use each feature, its limits, and where the code is. Read this to learn the product before you change it. For step-by-step use, see the [user guide (Bahasa Indonesia)](panduan-pengguna/README.md); for the design, see [ARCHITECTURE.md](../ARCHITECTURE.md).

Paths are relative to the repository root. `routes/` means `apps/server/src/http/routes/`, `services/` means `apps/server/src/services/`.

Contents:

1. [Core concepts](#core-concepts)
2. [Accounts and security](#accounts-and-security)
3. [Organizations, teams and roles](#organizations-teams-and-roles)
4. [Agents](#agents)
5. [Chat](#chat)
6. [Multi-agent work](#multi-agent-work)
7. [Memory, knowledge and vault](#memory-knowledge-and-vault)
8. [Tools](#tools)
9. [Skills](#skills)
10. [Connectors: MCP, Composio, Airin Library](#connectors-mcp-composio-airin-library)
11. [Plugins](#plugins)
12. [Automations and workflows](#automations-and-workflows)
13. [Channels](#channels)
14. [AI providers and usage](#ai-providers-and-usage)
15. [Files, artifacts and design](#files-artifacts-and-design)
16. [Notifications](#notifications)
17. [Platform administration](#platform-administration)
18. [Public landing page and waitlist](#public-landing-page-and-waitlist)
19. [Clients](#clients)
20. [Removed on purpose](#removed-on-purpose)

## Core concepts

| Term | Meaning |
| --- | --- |
| **Organization (org)** | The isolation boundary. Agents, chats, tools, skills, MCP servers, automations, files and usage belong to one org. |
| **Agent (profile)** | An AI worker with a prompt, soul files, a model, tools, skills, connectors, knowledge and channels. The code calls it a profile. |
| **Airin** | The built-in orchestrator agent (formerly "Super Airin"). It can create agents, tools, groups and plugin drafts for the org. |
| **Session (chat)** | One conversation with an agent. A turn is one user message and the agent's full answer. |
| **Owner mode / Advanced mode** | Two dashboard layouts. Owner mode (the default for new users) shows a team of agents and hides technical options; Advanced mode shows everything. Stored per browser (`apps/web/src/lib/ui-mode.ts`). |

Exact definitions of session, chat, turn, branch, child chat and cognito chat: [GLOSSARY.md](../GLOSSARY.md).

## Accounts and security

| Feature | Notes | Code |
| --- | --- | --- |
| First-time setup wizard | Admin account or backup ZIP import, then org, provider (can be skipped) and user context | `/setup` in `apps/web/src/App.tsx`, `routes/setup-import.ts` |
| Email and password sign-in | HttpOnly session cookie and CSRF token | `routes/auth.ts`, `services/auth-service.ts` |
| TOTP MFA | Install-wide policy; enrollment forced when required. Failed codes lock the account for a while; the counter is atomic | `services/mfa-*.ts` |
| Passkeys | Sign-in and management in preferences | `routes/auth.ts` |
| Password reset | Request and complete by email link | `routes/auth.ts` |
| Email change | Takes effect only after the link sent to the new address is opened | `services/email-change.ts` |
| Browser sessions | List and revoke | Preferences page |
| Rate limits, audit log | Rate limiting runs before auth; platform audit events | `apps/server/src/http/app.ts`, `routes/audit-events.ts` |

Security fixes from the December 2026 review: [SECURITY-REVIEW.md](SECURITY-REVIEW.md).

## Organizations, teams and roles

| Feature | Notes | Code |
| --- | --- | --- |
| Many orgs per install | Every request carries `X-Org-Id` or uses the session's active org | `apps/server/src/http/org-middleware.ts` |
| Roles | Org `admin` and `member`; install-wide platform admin | `apps/server/src/http/org-guards.ts` |
| Invites | By email, or a manual token link when email fails | `routes/org-members.ts` |
| Parent org and teams | One level of teams under a parent org | `routes/teams.ts` |
| Shared resources | A parent shares knowledge, skills, agents, tools and models with teams; a team can create its own instance of a shared agent | `services/agent-service-publications*` |
| Archive org, disable user | Org archive by admins; disabling users is platform-wide | `routes/platform-orgs.ts` |
| Chat privacy | Only the owner reads a chat. Channel chats are shared by that channel's users. Platform admins can open a chat by deep link for support | `services/agent-service-sessions*` |

## Agents

| Feature | Notes | Code |
| --- | --- | --- |
| Create, clone, move, delete | Create in the UI: platform admin. Through Airin: any member (the agent is then private to them) | `routes/profiles.ts`, `services/profile-service.ts` |
| Soul files | `SOUL.md`, `STYLE.md`, `INSTRUCTIONS.md`, `MEMORY.md` in the agent's workspace on disk | `packages/core` |
| System prompt and history | Every change is recorded | `services/profile-change-history.ts` |
| Model settings | Default model, reasoning effort and thinking | Agent page |
| Avatars | Character picker | Agent page |
| Import and export | Agent packs (org admin or platform admin) | `services/profile-portability.ts` |
| Regression tests | Save a chat as a test case and re-run it after prompt changes | `routes/regression-case*.ts` |
| Marketplace | Ready-made agents with soul, memory and bundled skills. Members browse; installing is gated | `routes/agent-marketplace.ts` |
| Assignments | Tools, connectors, skills, Composio apps and channels per agent | Agent page, **Connectors** tab |

Prompt layers, in order: soul files, skills catalog, org `MEMORY.md`, chat and tool instructions, then per-turn context (todos, matched skills, Composio connections). A knowledge-base catalog can be added. Airin adds orchestrator rules.

## Chat

| Feature | Notes |
| --- | --- |
| Streaming | SSE; stop and regenerate |
| Deep links | `/chat/:profileId/:sessionId` |
| Resume last chat | In Owner mode `/chat` reopens the agent's last chat in this browser; **New chat** starts empty |
| Attachments | Images and documents, up to 5 MB each |
| Model picker | Full in Advanced mode, minimal in Owner mode |
| Tool calls and widgets | Tool call cards; inline HTML widgets in a sandboxed iframe |
| Todos and questionnaires | The agent plans with `todo_write`; `ask_user_question` shows a form |
| Branch | Continue from any message in a new chat |
| Cognito chat | Ephemeral: not in history or URL, no memory writes |
| Compaction | Manual, or automatic on overflow: prunes tool output, then summarises; keeps the last 2 turns |
| Side chat ("BTW") | Ask something without leaving the current chat |
| Artifact share | Public link `/s/:token` |
| Usage display | Token usage toggle; Owner mode shows the org plan usage band instead of per-call cost |
| Language | Indonesian by default, English available; agents reply in Indonesian unless asked otherwise |

Code: `apps/web/src/pages/chat`, `services/session-runtime.ts`, `services/turn-runner.ts`, `services/turn-kinds.ts`.

## Multi-agent work

| Feature | Notes | Code |
| --- | --- | --- |
| Agent groups | Several agents in one chat, per user. Threads under messages, group files and memory (up to 65,536 characters), up to 5 documents per message | `services/agent-group-*.ts`, `/groups` |
| `sub_agent` | The same agent runs a child chat; no nesting; up to 5 children; 5 to 10 minute timeout | `services/turn-kinds.ts` |
| `send_to_bot` | Hand a task to another agent in the org and wait for its answer. Depth up to 3, 5 minute default timeout | `apps/server/src/tools/send-to-bot-tool.ts` |
| HTML reports in groups | Agents load the `artifact-design` skill and save `artifacts/*.html` from a fixed template | `packages/core/src/skills/bundled/artifact-design` |

## Memory, knowledge and vault

| Feature | Notes | Code |
| --- | --- | --- |
| Agent memory | `MEMORY.md`, active file up to 4,096 bytes; older content moves to `memory-archive/YYYY-MM.md` | `packages/core` |
| Org memory | Org `MEMORY.md` with facts, search and pins, given to every agent. Agents propose facts; an admin reviews them | `services/org-memory-service.ts`, `routes/org-memory.ts` |
| Knowledge bases | Per agent and per org; upload files or a ZIP (up to 20 MB); searched with `knowledge_base_search` | Agent **Knowledge** tab |
| Company Vault | Org-wide store of company documents and facts | `services/org-vault-service.ts`, `/vault` |
| Supermemory | Optional external memory provider (plugin) | `packages/plugins/supermemory` |

## Tools

Built-in tools: `read_file`, `write_file`, `edit_file`, `delete_file`, `search_files`, `extract_document_text` (no OCR for scanned PDFs), `write_docx`, `sqlite`, `web_search`, `web_fetch`, `email`, `knowledge_base_search`, `list_artifacts`.

Server tools, added by turn kind and permissions:

| Tool | Notes |
| --- | --- |
| `bash` | On the host or a remote sandbox; `AIRIN_TENANT_BASH=0` refuses it for tenants |
| `browser_*` | Cloud browser (6 tools) |
| `save_artifact`, `generate_image` | Artifacts and image generation |
| `load_skill`, `skill_manage` | Skills (`skill_manage` only in interactive chats) |
| Automation tools | Create, list, run and delete automations |
| Session tools | List, read and close the agent's chats |
| `send_discord_artifact`, `send_whatsapp_artifact` | Send a file to the channel |
| Airin tools | Create and update agents, tools and groups; propose tools; submit plugin drafts |

Custom tools (org admin): JavaScript in `<data root>/orgs/{orgId}/tools/*.js`, or Python, with a playground and per-tool credentials. Code: `services/tool-resolver.ts`, `services/custom-tool-*.ts`, `routes/tools.ts`.

Coding agents: harness settings and ACP presets let an agent drive Codex, Claude Code, OpenCode, Pi or Cursor. Code: `services/coding-agent-*.ts`, `routes/coding-harnesses.ts`.

## Skills

A skill is a `SKILL.md` (instructions, optionally with a tool) that an agent loads when it matches the task.

| Feature | Notes |
| --- | --- |
| Skills hub | `/settings/skills`, grouped by source |
| Bundled | Always on: automation, skill management, profile memory, artifact and slide design, Composio, Airin guide, grounded research. Airin only: create plugin, profile, skill, coding agent |
| Opt-in | Agent browser, Google Meet, knowledge-base wiki, Indonesian labour law (`hr-uu-ketenagakerjaan`: UU 13/2003, UU 6/2023, PP 35/2021, PP 36/2021) |
| Laundry pack | 12 skills for laundry businesses (promotions, WhatsApp support, finance, operations, social media and more), installed only with the pack |
| Self-improving | Agents propose new skills or edits; a curator and a post-turn review suggest changes. Org setting: off, ask or auto |
| Marketplace | Install skills from the catalog |

Code: `packages/core/src/skills/bundled`, `services/skills-service.ts`, `services/skill-*.ts`.

## Connectors: MCP, Composio, Airin Library

The **Connectors** hub (`/connectors`) has three blocks:

| Block | Source | Notes |
| --- | --- | --- |
| Airin Library | Tapinall catalog | Research and data tools under the Airin name |
| Apps | Composio | More than 1,800 apps with logos; connect with OAuth per user and team |
| Custom connectors | MCP servers | HTTP (Streamable) and stdio; OAuth for HTTP servers; Exa and Firecrawl preinstalled |

MCP limits: 30 s to connect, up to 30 min per call, results cut at 1,000,000 characters. Org admins manage servers; agents get them in their **Connectors** tab. Code: `services/mcp-*.ts`, `services/composio-*.ts`, `services/tapinall-catalog.ts`.

## Plugins

Plugins add tools, pages, skills and background workers. Org admins enable, update and remove them at `/settings/plugins`; platform admins install new releases. Plugin code is trusted and not sandboxed; up to 8 workers per plugin.

| Plugin | What it does |
| --- | --- |
| Workflows | Step-by-step recipes with run history (different from automations) |
| Supermemory | External long-term memory |
| Google Meet | Joins and captures meetings, transcribes them, and imports recordings; has its own page and a browser extension |
| Data View | Copies a Google Sheet tab into Airin and syncs it. Public sheets work without Composio. Up to 400,000 characters per tab and 200 rows per read |

Authoring guide: [plugins.md](plugins.md). Code: `packages/plugins`, `services/plugin-*.ts`, `services/google-meet`.

## Automations and workflows

| Feature | Notes |
| --- | --- |
| Schedules | Cron or one-off (`runAt`); the automation worker polls about every 5 minutes |
| Webhooks | Each automation can have a public signed webhook URL with its own secret |
| Runs | Draft, run now, run history, mark as read |
| From chat | Agents create and manage automations with tools |
| Delivery | Results stay in the run history and can also go to email, Telegram or Discord |

Code: `services/automation/`, `routes/automations.ts`, `routes/automation-webhooks.ts`, `apps/platform/automation`.

## Channels

Each agent can be connected to messaging apps. A worker per channel runs in the container and forwards messages to the server.

| Channel | Pairing | Groups | Files | Notes |
| --- | --- | --- | --- | --- |
| Telegram | Yes (not in groups) | Mention, reply or slash command | Photos and documents up to 5 MB | Messages split at 4,096 characters; optional managed-bot pairing |
| WhatsApp | Yes | Mention, reply or `/command` | `send_whatsapp_artifact` up to 16 MiB | Baileys bridge; plain text formatting |
| Discord | Yes | Servers and threads | `send_discord_artifact` | Slash commands `/start` to `/resume` |
| Slack | DM only | Channel @mention | Reactions | Socket Mode |
| Teams | Yes | Channel @mention, no group chats | No file delivery | About 6,000 characters per message |

All channels share base commands (`!help`, `!new`, `!clear`, `!stop`, `!status`). The email tool is refused in channels because the sender has no Airin account. Code: `apps/platform/<channel>`, `services/agent-service-channels*`, `routes/workers.ts`.

## AI providers and usage

| Feature | Notes |
| --- | --- |
| Providers | Several at once per org: OpenAI and compatible APIs, Anthropic, Gemini, OpenRouter, Groq, DeepSeek, Ollama and others; keys encrypted with `AIRIN_SECRETS_KEY` |
| Device sign-in | ChatGPT and xAI accounts |
| Task routing | Separate models for vision, audio transcription, image generation, web search and the browser |
| Quotas and usage | Org LLM quota, plan usage band, per-model usage charts |
| Key rotation | Start once with `AIRIN_SECRETS_KEY_NEXT` to re-encrypt |

Code: `services/agent-service-provider*`, `services/provider-instance-*.ts`, `services/llm-usage-tracker.ts`, `services/org-usage-quota-service.ts`.

## Files, artifacts and design

| Feature | Notes |
| --- | --- |
| Files page | Admins see every file; members see their own. Folders, pins, rename, delete |
| Artifacts | Files an agent saves (HTML reports, documents, images); public share links |
| Design | Image and video generation workspace (`/design`, Higgsfield) |
| PDF artifacts | `save_artifact` with a `.pdf` path prints the HTML with headless Chrome |

Code: `services/attachment-service.ts`, `services/artifact-share-service.ts`, `services/design-service.ts`.

## Notifications

In-app feed, web push, and notification destinations (webhook or email). Inbound HMAC-signed notifications arrive at `/v1/notify/:id`. Code: `services/notification-*.ts`, `services/web-push*`.

## Platform administration

For platform admins (install-wide):

| Feature | Notes |
| --- | --- |
| Platform page | All orgs, users, the waitlist and audit events (`/platform`) |
| Workers | Start, stop, restart and read logs of channel and automation workers (`/workers`) |
| System status | Version, health, provider checks (`/status`) |
| Backups | Scheduled encrypted backups in `AIRIN_BACKUP_DIR` |
| Export and import | Whole install, one org, or one user (data subject export), up to about 3.5 GiB |
| Billing | Plans, subscriptions, invoices and payments (`routes/platform-billing.ts`) |
| Health and metrics | `/health`, `/up`, `/readyz`; Prometheus `/metrics` when `AIRIN_METRICS=true` |
| API docs | `/openapi.json` and Scalar at `/docs` |

## Public landing page and waitlist

| Feature | Notes |
| --- | --- |
| Landing page `/` | For visitors who are not signed in; Indonesian and English. Hero, agent roster, features, groups, comparison, pricing, industries (laundry, car wash, restaurant, retail) |
| Waitlist form | Business name and type, contact name, email, WhatsApp number. `POST /v1/public/waitlist` |
| Event waitlist | `/laundry-innovation-summit`, stored separately |
| Admin list | `GET /v1/platform/waitlist`, 50 per page |

Sign-up and payment from the landing page are out of scope. Code: `apps/web/src/pages/landing-*`, `routes/demo-waitlist.ts`.

## Clients

| Client | Notes |
| --- | --- |
| Web dashboard | The main client; installable as a PWA |
| CLI | `bun run cli`: chat, `/compact`, `/soul`, `/model`, token rotation (`apps/cli`) |
| Desktop | Electron app with a bundled server (`apps/desktop`). Paused: its release workflow is disabled |

## Removed on purpose

| Feature | Status |
| --- | --- |
| Org API keys (`nk_live` / `nk_test`) | Removed; routes return 404 |
| External app-user sessions | Removed; requests return 400 |
| `skill_manage` in automations | Refused; interactive chats only |
| Nested teams | Not supported (one level) |

Product baseline with gaps and decisions: [current-state-brd-prd.md](current-state-brd-prd.md).
