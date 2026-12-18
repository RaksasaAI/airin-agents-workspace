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

## Testing and capture

- [BrowserOS end-to-end test guide](browseros-end-to-end-test-guide.md)
- [How to capture docs screenshots](how-to-capture-docs-screenshot.md)

## History

- [Changelog](../CHANGELOG.md)
- Older plans, sprint backlogs and Laundry Innovation Summit records were
  removed on 2026-12-18; they remain in git history and on branch `main-old`.
