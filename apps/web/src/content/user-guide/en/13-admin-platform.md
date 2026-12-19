# 13. Platform admin

> AI providers, workers, backups, audit, waitlist, and install operations.

**Who can:** **Platform admins** for almost everything in this chapter. Organization admins for org usage, per-profile channel workers, and some exports.

## AI providers

**Why:** without a provider, agents cannot answer.

1. Open **Settings → Agent tools → AI Providers** (or System / Providers in Advanced).
2. Add a provider (OpenAI-compatible, Anthropic, etc.).
3. Save the API key (encrypted with `AIRIN_SECRETS_KEY`).
4. Choose the default model; set vision / transcription / image / web search / browser routing when there are separate cards.
5. Device OAuth (xAI, ChatGPT) follows the on-screen flow.

Test with a short chat. If it fails: check the key, base URL, and the model per agent.

## Usage and quotas

- Org admin: the **Usage** / LLM usage page — usage charts.
- Org quotas (if configured) cap shared usage.

## Workers

Channels and automations run as workers (PM2).

1. Open **Status** / **Workers**.
2. **Start** / **Stop** / **Restart**; view logs.
3. Channel workers usually need a **profileId**; automation is often platform admin.

Without the worker **Start**ed, WhatsApp/Telegram do not receive messages.

## Status, version, upgrade

- **Health:** `/health`, `/up`, `/readyz`.
- In the UI: system status, version number.
- The new-release check in Settings is only active when `AIRIN_UPDATE_CHECK_URL` is set and `AIRIN_DISABLE_UPDATE_CHECK` is not `true`. Staging and production (Kubernetes) turn it off: releases ship by merging to a branch.
- Read the CHANGELOG before moving up a minor/pre-1.0 version.

## Backup and export/import

| Type | Who | Notes |
|---|---|---|
| Encrypted scheduled backup | Platform | Needs `AIRIN_BACKUP_DIR` |
| Download a backup from the dashboard | Platform | UI button: **Download backup** (not "Export ZIP") |
| Import / restore | Platform / setup | Setup: **Upload backup ZIP** → **Restore ZIP**; after setup use the Data portability panel |
| Org / user export | Admin / user | Follow the UI wizard; large archives up to ~3.5 GiB (+ env override) |
| Setup import ZIP | Setup wizard | ≤ 100 MiB default |

Test a restore in a non-production environment before relying on it.

See also the *Backup and restore* docs.

## Audit

There is no **Audit** page in the sidebar yet. Platform admins read audit events through the API (`/v1/platform/audit-events`, ≤ **200** rows per query) or operational tools. Record sensitive actions (disabling users, restores, waitlist summit).

## MFA policy and disabling users

- Require MFA install-wide when needed.
- **Disable user** — the user cannot sign in to the install.
- Rotate the CLI **local auth token** from the platform panel.

## Landing waitlist

1. Visitors fill in the form at `/` → `POST /v1/public/waitlist`.
2. A platform admin opens the waitlist (admin endpoint / platform page).
3. A separate summit page can write waitlist laundry audit events.

There is no automatic signup from the waitlist.

## Released plugins

Platform admins install plugins from local npm / official releases. Org admins enable them for their organization. Plugins = trusted code (not sandboxed).

## Deploy in brief

| Item | Typical value |
|---|---|
| Image | One Docker container (API + web + workers) |
| Dashboard port | **4310** |
| Data | `/airin/data` (`AIRIN_CONFIG_DIR`) |
| Secrets | `AIRIN_SECRETS_KEY` in an env file (strict permissions) |
| Production example | https://useairin.id (nginx + Let's Encrypt) |

Lean: keep core RSS ≤ **512 MB**; heavy features go through plugins/skills/custom connectors.

Deeper guides: the *Docker*, *Deployment hardening*, *Secret managers*, *Supported deployments* docs.

## Common problems

| Symptom | Cause | Fix |
|---|---|---|
| Channel silent | Worker stopped | Start it in Workers |
| Key "lost" after moving servers | Different secrets key | Use the same `AIRIN_SECRETS_KEY` or re-enter the key |
| Upgrade does not show | `AIRIN_UPDATE_CHECK_URL` empty or update check disabled | Check env / changelog manually |
| Disk full during build | Docker image/cache | Prune the builder; watch `df` |

## See also

- [03. Organizations and users](./03-organisasi-dan-pengguna.md)
- [11. Integrations and tools](./11-integrasi-dan-tools.md)
- [12. Channels](./12-channel.md)
- [14. Limits, FAQ, and glossary](./14-batas-faq-dan-istilah.md)

## Related pages

- [AI Providers](/settings/providers)
- [Usage](/settings/usage)
- [Workers](/workers)
- [Skills](/settings/skills)
- [Custom connectors](/settings/mcp)
- [Connectors](/connectors)
- [Plugins](/settings/plugins)
- [Plugins](/settings/plugins)
- [Preferences](/settings/preferences) (backup / instance)
- [00. Page map](./00-peta-halaman.md)
