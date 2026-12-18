# Documentation

Start with the [README](../README.md) for the overview, then [FEATURES.md](FEATURES.md) for what each feature does.

## Learn the product

- [Features](FEATURES.md): every feature, who can use it, its limits and where the code is
- [User guide, Bahasa Indonesia](panduan-pengguna/README.md): step-by-step guide for end users, also shown in the app at `/guide`
- [Glossary](../GLOSSARY.md): session, chat, turn, branch, child chat, cognito chat
- [Product overview (HTML)](airin-product-overview.html)
- Product baseline (Indonesian): [current-state BRD](current-state-brd-prd.md), with the [product model](current-state-brd-prd-model.md), [feature catalog](current-state-brd-prd-catalog.md) and [limits and gaps](current-state-brd-prd-gaps.md)

## Run and operate

- [Configuration](CONFIGURATION.md): environment variables, the data root, `config.ini`, saved secrets and the local auth token
- [Deployment](DEPLOYMENT.md): local, Docker Compose, updater, backups, reverse proxy and PM2
- [Kubernetes](../deployment/k8s/README.md): staging and production, deployed by GitHub Actions
- [`.env.example`](../.env.example): every variable the server and workers read
- [`Makefile`](../Makefile): `make help` lists the developer and check commands

## How it works

- [Architecture](../ARCHITECTURE.md): system design, HTTP order, multi-tenancy, agent runtime, sessions
- [Plugin authoring](plugins.md)
- Code maps (for people and coding agents): [`AGENTS.md`](../AGENTS.md), [`apps/server`](../apps/server/AGENTS.md), [`packages/core`](../packages/core/AGENTS.md), [`apps/cli`](../apps/cli/AGENTS.md)

## Security

- [Security policy](../SECURITY.md) and [threat model](../THREAT_MODEL.md)
- [Security review fixes, December 2026](SECURITY-REVIEW.md): findings, fixes, behavior changes and deferred items

## Testing

- `make test` runs every unit test against a temporary data root; see the [README](../README.md#quality-gates)
- [BrowserOS end-to-end test guide](browseros-end-to-end-test-guide.md)
- [How to capture docs screenshots](how-to-capture-docs-screenshot.md)

## Upstream reference

[`website/content/docs/`](website/content/docs/) holds the MDX user docs inherited from the upstream project ([ahmadrosid/airin](https://github.com/ahmadrosid/airin)). They are not published from this repository. Most pages still describe the product correctly (tools, MCP, channels, Docker, backups), but links to the upstream docs site, releases and Airin Cloud refer to the upstream project.

## History

- [Changelog](../CHANGELOG.md)
- Older plans, sprint backlogs and Laundry Innovation Summit records were removed on 2026-12-18. They remain in git history and on branch `main-old`.
