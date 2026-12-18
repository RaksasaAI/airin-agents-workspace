# Documentation

Repository documentation. User documentation is the docs site, built from
[`website/`](website/) and published at https://ahmadrosid.github.io/airin/.

## Run and operate

- [Configuration](CONFIGURATION.md): environment variables, the data root, `config.ini`, saved secrets and the local auth token
- [Deployment](DEPLOYMENT.md): local container, Docker Compose, updater, backups, reverse proxy and PM2
- [Security policy](../SECURITY.md) and [threat model](../THREAT_MODEL.md)
- [Security review fixes (2026-12)](SECURITY-REVIEW.md): findings, fixes, behavior changes and deferred items
- [`.env.example`](../.env.example): every variable the server and workers read
- [`Makefile`](../Makefile): `make help` lists the developer and check commands

## How it works

- [Architecture](../ARCHITECTURE.md): system design
- [Glossary](../GLOSSARY.md)
- [Plugin authoring](plugins.md)
- Code maps for agents: [`AGENTS.md`](../AGENTS.md), [`apps/server`](../apps/server/AGENTS.md), [`packages/core`](../packages/core/AGENTS.md), [`apps/cli`](../apps/cli/AGENTS.md), [`docs/website`](website/AGENTS.md)

## Product baseline

- [Current-state BRD / product baseline](current-state-brd-prd.md)
  - [Product model](current-state-brd-prd-model.md)
  - [Feature catalog](current-state-brd-prd-catalog.md)
  - [Limits and gaps](current-state-brd-prd-gaps.md)
- [Product overview (HTML)](airin-product-overview.html)
- [User guide, Bahasa Indonesia](panduan-pengguna/README.md)

## Plans and designs

Design records written before or during a change. They describe the
repository as it was then.

- [Move API keys and the email password out of `config.ini`](migrate-config-api-keys-to-env-plan.md)
- [Organization, teams and shared resources](organization-teams-shared-foundation-plan.md)
- [Platform admin agent search across organizations](platform-admin-cross-org-agent-search-plan.md)
- [Fix tool call flicker when opening chat history](fix-chat-history-tool-collapse-plan.md)
- [Code mode](plans/2026-10-07-feat-code-mode-plan.md)

## Testing and capture

- [BrowserOS end-to-end test guide](browseros-end-to-end-test-guide.md)
- [How to capture docs screenshots](how-to-capture-docs-screenshot.md)

## Laundry Innovation Summit and sprint records

Dated records. They are not updated.

- [Sprint backlog](sprint-backlog.md), [P0](sprint-backlog-p0.md), [P1](sprint-backlog-p1.md)
- [Demo environment status (P0-0)](demo-environment-p0-0.md)
- [Summit pack](laundry-innovation-summit-pack.md)
- [Demo script (Bahasa Indonesia)](laundry-innovation-summit-demo-script.md)

## History

- [Changelog](../CHANGELOG.md)
