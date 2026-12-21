<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/airin-logo-white.svg" />
    <img alt="Airin logo" src="assets/airin-logo.svg" width="220" />
  </picture>
</p>

# Airin

Airin is a multi-tenant AI agent platform for teams. People chat with agents in a web dashboard; each agent has its own prompt files, tools, skills, memory, knowledge and messaging channels (Telegram, WhatsApp, Discord, Slack, Teams). One server hosts many organizations, with teams, invites, roles and isolated data.

Production runs at [useairin.id](https://useairin.id). This repository is a fork of the MIT-licensed [ahmadrosid/airin](https://github.com/ahmadrosid/airin), kept and extended by RaksasaAI: Indonesian-first UI, an Owner mode for non-technical users, an agent marketplace, the Accio connectors hub, a public landing page and waitlist, billing, and a Kubernetes deployment.

> Before any push or deployment, read [AGENTS.md](AGENTS.md) (repository rules) and [deployment/k8s/README.md](deployment/k8s/README.md) (how staging and production are deployed).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/screenshots/chat-dark.png" />
  <img alt="Airin dashboard: a chat with an agent, with the agent rail, navigation and recent chats on the left" src="assets/screenshots/chat-light.png" />
</picture>

## Product scope

A short list. [docs/FEATURES.md](docs/FEATURES.md) explains each feature, its limits and where it lives in the code.

- **Organizations and teams**: many orgs per install, parent orgs with one level of teams, admin/member roles, invites, shared agents, skills, knowledge, tools and models across teams.
- **Agents (profiles)**: a system prompt plus soul files (`SOUL`, `STYLE`, `INSTRUCTIONS`, `MEMORY`), default model and effort, avatars, prompt history, import/export packs, regression test cases, and a marketplace of ready-made agents.
- **Chat**: streaming replies, attachments, tool calls, inline HTML widgets and artifacts, todos, questionnaires, branches, ephemeral (cognito) chats, history compaction, and public share links for artifacts.
- **Owner mode and Advanced mode**: Owner mode is a simple team-of-agents view for business owners; Advanced mode shows every control.
- **Multi-agent work**: agent groups (several agents in one chat), `sub_agent` child chats, and `send_to_bot` to hand a task to another agent.
- **Memory and knowledge**: per-agent `MEMORY.md`, org memory with review of proposed facts, knowledge bases (upload, ZIP import, search) and a Company Vault.
- **Tools, skills and connectors**: built-in tools (files, web search and fetch, documents, SQLite, email, browser, image generation), custom JS/Python tools, `SKILL.md` skills with proposals and a curator, MCP servers (HTTP and stdio, OAuth), Composio apps and the Airin Library.
- **Plugins**: Workflows, Supermemory, Google Meet capture and transcripts, Data View (Google Sheets), and custom plugins with their own pages and workers.
- **Automations**: scheduled runs (cron or one-off) and signed webhooks.
- **Channels**: Telegram, WhatsApp (Baileys), Discord, Slack (Socket Mode) and Microsoft Teams, each with pairing and per-agent configuration.
- **Providers**: several LLM providers at once with encrypted keys, device OAuth (ChatGPT, xAI), separate models for vision, transcription, image generation, web search and the browser, and org LLM quotas.
- **Accounts and security**: email/password, TOTP MFA with lockout, passkeys, password reset, confirmed email changes, browser session list, CSRF, rate limits and an audit log.
- **Platform operations**: worker management, system status, encrypted scheduled backups, export/import (platform, org, user), metrics, OpenAPI docs, a public landing page with waitlist, and billing.

## Architecture

```mermaid
flowchart TB
  user["Browser: apps/web (React + Vite)"]
  cli["apps/cli (terminal)"]
  chans["Channel workers: Telegram, WhatsApp, Discord, Slack, Teams"]
  auto["Automation worker + plugin workers"]

  subgraph server ["apps/server (Bun + Hono, port 4310)"]
    http["HTTP: rate limit, auth, CSRF, org, routes"]
    agent["AgentService: prompt, tools, MCP, skills, memory"]
    workers["WorkerManagerService (PM2)"]
  end

  llm["LLM providers (BYOK) and Composio / MCP servers"]
  state["Postgres (embedded PGlite or a server); data root: config.ini, soul files, org MEMORY.md, uploads"]

  user -->|"HTTP + SSE"| http
  cli --> http
  chans --> http
  auto --> http
  http --> agent
  http --> workers
  workers --> chans
  workers --> auto
  agent --> llm
  agent --> state
```

How a message moves through the system:

1. A user writes in the web dashboard, the CLI or a channel (a Telegram, WhatsApp, Discord, Slack or Teams worker forwards it to the server).
2. The server checks the session, CSRF and rate limits, then resolves the active organization (`X-Org-Id` or the session's active org) and the user's role in it.
3. `AgentService` builds the turn: the agent's soul files, skills catalog, org memory, tools, MCP servers, Composio apps and plugins it may use.
4. The model runs on the provider configured for the org; tool calls run in a loop until the answer is complete.
5. The reply streams back over SSE (or to the channel) and is saved in the database with its usage and cost.

Everything runs in **one container**: the API, the built dashboard, the automation worker and the channel workers. Data is one directory (`~/.airin` locally, `/airin/data` in the image). Full design: [ARCHITECTURE.md](ARCHITECTURE.md); trust boundaries: [THREAT_MODEL.md](THREAT_MODEL.md); terms: [GLOSSARY.md](GLOSSARY.md).

Runtime stack:

| Layer | Technology |
| --- | --- |
| Runtime | Bun 1.4 (the image pins 1.4.4), TypeScript |
| Server | Hono, Server-Sent Events, OpenAPI (`/openapi.json`, Scalar at `/docs`) |
| Dashboard | React 19, Vite 8, Tailwind 4, TanStack Query, React Router |
| Database | Postgres: embedded PGlite by default (local, Docker), a Postgres 14+ server in Kubernetes; schema and migrations in `packages/db/sql/pg/` ([Configuration](docs/CONFIGURATION.md#database-database_url)) |
| Workers | PM2 inside the container (channels, automations, plugins) |
| AI | Org provider keys: OpenAI and OpenAI-compatible, Anthropic, Gemini, OpenRouter, Groq, DeepSeek, Ollama, ChatGPT and xAI device login; MCP; Composio |
| Deployment | Kubernetes (RKE2) via GitHub Actions for staging and production; Docker Compose and PM2 for local and self-hosted installs |

## Repository

```
apps/
  server/      HTTP API, auth, orgs, agent runtime, services, workers manager
  web/         Dashboard, landing page, user guide (React + Vite)
  cli/         Terminal client
  platform/    Workers: automation, telegram, whatsapp, discord, slack, teams
  desktop/     Electron app (paused: its release workflow is disabled)
packages/
  agent/       Prompt assembly, tool loop, compaction, chat session
  core/        Contracts, soul files, config, built-in tools, bundled skills
  db/          Postgres schema, adapters, migrations, SQLite import
  client/      Shared HTTP/SSE client (@airin/client)
  plugins/     Bundled plugins: workflows, Supermemory, Google Meet, Data View
  ui/          Shared UI components
deployment/
  k8s/         Kubernetes manifests (stg/, prd/) + render.sh, deployed by .github/workflows
  docker-compose/, compose.sh, local-up.sh   Local and single-host Docker
docs/          Guides, feature reference, user guide (Indonesian), product baseline
scripts/       Build, Docker and repository checks
```

## Getting started (local)

Requirements: [Bun](https://bun.sh) **1.4 or later** (`bun upgrade`; the plugin and Meet tests fail on 1.3), Git, and FFmpeg for the media tests. Docker is only needed for the container options.

```bash
git clone git@github.com:RaksasaAI/airin-agents-workspace.git && cd airin-agents-workspace
bun install
make dev            # dashboard on http://localhost:3003 (starts the API on :4310 if needed)
```

On first open the setup wizard asks for an admin account (or a backup ZIP to import), an organization and an AI provider key. Local development needs no environment variables; to set some, `cp .env.example .env` and uncomment only what you change. Settings are saved under `~/.airin` (or `AIRIN_CONFIG_DIR`). See [docs/CONFIGURATION.md](docs/CONFIGURATION.md).

Other ways to run it locally:

| Command | What it runs | Address |
| --- | --- | --- |
| `make dev` | Dashboard with hot reload (and the API) | http://localhost:3003 |
| `make dev-server` | API alone | http://localhost:4310 (API docs at `/docs`) |
| `make container` | The production image built from this checkout | http://localhost:4310 |
| `make up` / `make down` | Docker Compose (built from this checkout) with backups | http://localhost:4310 |

`make help` lists every target.

## Deployment

| Environment | How | Guide |
| --- | --- | --- |
| Staging | Push to `staging` → `.github/workflows/deploy-staging.yml` → `deployment/k8s/stg` | [Kubernetes](deployment/k8s/README.md) |
| Production | Push to `main` → `.github/workflows/deploy-production.yml` → `deployment/k8s/prd` | [Kubernetes](deployment/k8s/README.md) |
| One server | Docker Compose built from this checkout (`deployment/compose.sh server up -d --build`), with daily encrypted backups | [Deployment](docs/DEPLOYMENT.md#server-with-docker-compose) |
| Host without Docker | Bun + PM2 | [Deployment](docs/DEPLOYMENT.md#bare-host-with-pm2) |

Kubernetes runs **one replica** with the `Recreate` strategy, because uploads and channel sessions are files on a ReadWriteOnce volume and the channel workers run in the server process. The database is a Postgres server (`DATABASE_URL` from the Secret `airin-postgres`). Secrets come from Vault. A deploy runs only when the repository variable `DEPLOY_RUNNER` is set, and automatically on push only when `AUTO_DEPLOY_STAGING` / `AUTO_DEPLOY_PRODUCTION` is `true`; otherwise use **Run workflow**.

A server install needs `AIRIN_SECRETS_KEY` (encrypts saved secrets and backups; keep a copy apart from the data) and `AIRIN_WEB_PUBLIC_URL` (the public HTTPS origin).

## Quality gates

`make ci` runs what CI gates. Individually:

```bash
bun install --frozen-lockfile
make lint            # oxlint, as the CI lint job
make format-check    # biome; `bun run fix` fixes it
make typecheck       # apps/web
make test            # server and packages, then apps/web
make build           # what the Docker image builds
make compose-check   # Compose files
make k8s-check       # render deployment/k8s/<stg|prd> with placeholder values
```

The pre-commit hook formats staged files (Ultracite), blocks files over 5,000 tokens, and runs React Doctor on React changes. Tests run against a temporary data root (`scripts/test-preload.ts`), never against `~/.airin`. Most database tests use embedded PGlite. The tests that need a real Postgres server run when `AIRIN_TEST_POSTGRES_URL` is set (`make postgres-up`, then `AIRIN_TEST_POSTGRES_URL=postgres://airin:airin-dev@127.0.0.1:55432/airin make test`); CI sets it.

Branches and pull requests follow [AGENTS.md](AGENTS.md): branch from `main`, open a pull request, one approval required; `main` is protected.

## Dashboard routes

| Route | Purpose |
| --- | --- |
| `/` | Public landing page and waitlist (signed-in users go to `/chat`) |
| `/setup` | First-time setup wizard |
| `/login`, `/reset-password`, `/accept-invite`, `/confirm-email` | Account flows |
| `/chat`, `/chat/:profileId/:sessionId` | Chat with an agent |
| `/groups` | Agent groups (several agents in one chat) |
| `/profiles` | Agents: prompt, soul files, channels, connectors, skills, knowledge, tests |
| `/marketplace` | Install ready-made agents |
| `/connectors`, `/settings/mcp` | Connectors hub: Airin Library, Composio apps, custom MCP connectors |
| `/settings/skills`, `/settings/tools`, `/settings/plugins` | Skills, custom tools and plugins (hub tabs) |
| `/plugins/:pluginId`, `/google-meet` | Plugin pages and Google Meet |
| `/automations` | Automations and their runs (`/tasks` redirects here) |
| `/files`, `/vault` | Files and artifacts; Company Vault |
| `/design` | Design workspace |
| `/notifications` | Notifications |
| `/organization`, `/organization/teams/:teamId` | Members, invites, teams, shared resources |
| `/settings/*` | Preferences, providers, usage and workspace settings |
| `/guide` | User guide (Indonesian) inside the app |
| `/workers`, `/status`, `/system` | Workers, system status, platform soul and tools |
| `/platform` | Platform admin (all orgs, users, waitlist, audit) |
| `/s/:token` | Public shared artifact |

The API is under `/v1/*`; interactive docs are at `/docs` on the server.

## Data

The Postgres schema is in `packages/db/sql/pg/`. The main table groups:

- Accounts: `users`, `user_passkeys`, `user_mfa_backup_codes`, `user_mfa_failures`, `browser_sessions`, `password_reset_tokens`, `email_change_tokens`
- Organizations: `organizations`, `org_members`, `org_invites`, `org_shared_resources`, `shared_agent_instances`, `org_memory_proposals`
- Agents and chats: `profiles`, `profile_change_events`, `sessions`, `session_messages`, `attachments`, `artifacts`, `artifact_shares`, `regression_cases`
- Tools and skills: `tools`, `skills`, `skill_versions`, `skill_proposals`, `mcp_servers`, `composio_toolkits`, `plugin_releases`, `org_plugins`
- Automations and workflows: `automations`, `automation_runs`, `workflows`, `workflow_runs`
- Usage and billing: `llm_usage_stats`, `billing_subscriptions`, `billing_invoices`, `billing_payments`
- Platform: `audit_events`, `waitlist_entries`, `event_waitlist_entries`, `workspace_settings`, `managed_secrets`

Soul files, org `MEMORY.md`, custom tools, uploads and channel sessions are files in the data root. Migrations run on startup (`packages/db/src/migrate.ts`).

## Documentation

- [Features](docs/FEATURES.md): what each feature does, its limits and where its code is
- [Documentation index](docs/README.md)
- [Architecture](ARCHITECTURE.md), [Glossary](GLOSSARY.md), [Threat model](THREAT_MODEL.md)
- [Configuration](docs/CONFIGURATION.md) and [Deployment](docs/DEPLOYMENT.md)
- [Kubernetes](deployment/k8s/README.md)
- [Plugin authoring](docs/plugins.md)
- [User guide, Bahasa Indonesia](docs/panduan-pengguna/README.md) (also shown in the app)
- [Security review fixes, December 2026](docs/SECURITY-REVIEW.md)
- [Changelog](CHANGELOG.md)

## License

MIT. Original work © 2026 ahmadrosid ([LICENSE](LICENSE)).
