# Airin Deployment

This guide is for anyone who runs Airin: a developer on a laptop, or an
operator who puts it on a server. Every option runs the **same single
container** (API, web dashboard, automation and channel workers) built from the
root [`Dockerfile`](../Dockerfile), or the same source with Bun and PM2. Only
the place it runs changes. Configuration: [CONFIGURATION.md](CONFIGURATION.md).

User-facing detail: [Docker](website/content/docs/docker.mdx),
[Deployment hardening](website/content/docs/deployment-hardening.mdx),
[Backup and restore](website/content/docs/backup-restore.mdx). This page is the
repository-side summary and points at the files that implement it.

Contents:

1. [Choosing a deployment](#choosing-a-deployment)
2. [Requirements](#requirements)
3. [Local (developer machine)](#local-developer-machine)
4. [Server with Docker Compose](#server-with-docker-compose)
5. [Upgrades and the updater](#upgrades-and-the-updater)
6. [Backups](#backups)
7. [Reverse proxy, AIRIN_WEB_PUBLIC_URL and AIRIN_TRUST_PROXY](#reverse-proxy-airin_web_public_url-and-airin_trust_proxy)
8. [Bare host with PM2](#bare-host-with-pm2)
9. [Which files are used where](#which-files-are-used-where)

## Choosing a deployment

| Option | Good for | Command |
| --- | --- | --- |
| **Bun dev servers** | Code changes, hot reload | `make dev` (web on :3003) or `make dev-server` (API on :4310) |
| **Local container** | Testing the image built from this checkout | `make container` (`deployment/local-up.sh up`) |
| **Local Compose** | Testing the Compose file, backups and the updater with a source build | `make up` (`deployment/compose.sh local up -d --build`) |
| **Server Compose** | Production on one host, pinned release, daily backups | `deployment/compose.sh server up -d`, or plain `docker compose up -d` beside the downloaded file |
| **PM2** | A host without Docker | [Bare host with PM2](#bare-host-with-pm2) |
| **Kubernetes** | Staging and production on the RKE2 cluster, deployed from GitHub Actions | [deployment/k8s/README.md](../deployment/k8s/README.md) |

## Requirements

- One container, about 200 MB of RAM idle; it starts and serves on 1 vCPU and
  1 GB. Channel workers (Telegram, WhatsApp, Discord, Slack, Teams) run as
  extra processes in the same container: size for them separately. The core
  ceiling for an install is 512 MB (see [AGENTS.md](../AGENTS.md#strategy)).
- Docker Engine with the Compose v2 plugin for the container options. Bun 1.4+
  for the Bun options (the image pins Bun 1.4.4); PM2 also needs Node.js 22.12+.
- Port 4310 (API and dashboard). Keep it private on a server and publish only
  the HTTPS proxy.
- A master key, `AIRIN_SECRETS_KEY` (`openssl rand -base64 32`). Back it up
  apart from the data: backups do not include it.

## Local (developer machine)

```bash
make install            # bun install --frozen-lockfile
make dev                # web dashboard, http://localhost:3003
```

Build and run the image from this checkout, with data in the `airin-data`
volume:

```bash
make container          # deployment/local-up.sh up -> scripts/docker-build-run.sh
make smoke              # document conversion inside the image (scripts/docker-smoke-anydoc.sh)
make container-down     # stop and remove the container; keep the volume
deployment/local-up.sh destroy --yes   # scripts/docker-destroy.sh: deletes the data
```

`scripts/docker-build-run.sh` builds with `docker buildx` for `linux/amd64`,
creates `~/.airin/docker-secrets.env` with a new key on first use, starts the
container on `AIRIN_HOST_PORT` (default 4310) and waits for it to answer.
`AIRIN_CONTAINER_NAME`, `AIRIN_IMAGE_NAME`, `AIRIN_HOST_PORT`,
`AIRIN_DATA_VOLUME` and `AIRIN_SECRETS_ENV_FILE` change the defaults. The
destroy script also removes every container that publishes port 4310.

To try the Compose setup with a source build instead:

```bash
make up                 # deployment/compose.sh local up -d --build
make logs               # SERVICE=airin to pick one
make down               # volumes are kept
```

`deployment/compose.sh local` adds
[`deployment/docker-compose/local.yml`](../deployment/docker-compose/local.yml)
(image `airin:local`, built from the root `Dockerfile`) and creates
`airin-secrets.env` with a new key when it is missing.

## Server with Docker Compose

> **Upstream image.** `docker-compose.yaml` pulls `ghcr.io/ahmadrosid/airin`,
> the upstream project's image, so it runs upstream code, not this repository.
> This repository publishes no image: production runs on
> [Kubernetes](../deployment/k8s/README.md). To run this repository's code with
> Compose, use `make up` (`COMPOSE_ENV=local`, builds from the checkout).

The root [`docker-compose.yaml`](../docker-compose.yaml) is the server file.
It stays at the repository root because operators download it from there and
the updater service mounts the Compose directory (`.:/compose`) and reads
`/compose/.env`.

```bash
curl -O https://raw.githubusercontent.com/ahmadrosid/airin/main/docker-compose.yaml
umask 077
printf 'AIRIN_SECRETS_KEY=%s\n' "$(openssl rand -base64 32)" > airin-secrets.env
echo AIRIN_VERSION=0.4.74 > .env          # pin a release; see GitHub releases
docker compose up -d
```

From a checkout, `deployment/compose.sh server up -d` does the same and refuses
to start without `airin-secrets.env`.

What the file sets up:

| Item | Value |
| --- | --- |
| Image | `ghcr.io/ahmadrosid/airin:${AIRIN_VERSION:-latest}`; `-full` tags keep the Codex, Claude Code and OpenCode binaries |
| Container settings | `airin-secrets.env` (env_file) plus `AIRIN_CONFIG_DIR=/airin/data`, `AIRIN_BACKUP_DIR=/airin/backups`, `AIRIN_UPDATER_DIR=/airin/updates` |
| Volumes | `airin-data` (data root), `airin-backups` (daily encrypted exports), `airin-updates` (update requests) |
| Port | `4310:4310`; bind it to `127.0.0.1` or firewall it when a proxy is in front |
| Health | `GET /health` (image `HEALTHCHECK`), `/healthz` liveness, `/readyz` readiness |

Root `.env` only fills `${...}` in the Compose file (`AIRIN_VERSION`,
`COMPOSE_PROFILES`). Put server settings such as `AIRIN_WEB_PUBLIC_URL`,
`AIRIN_TRUST_PROXY` or the first-boot seed in `airin-secrets.env` or in the
`environment:` list.

## Upgrades and the updater

Manual upgrade: check that a backup exists, change the version, pull, restart.

```bash
docker compose exec airin ls -l /airin/backups
sed -i 's/^AIRIN_VERSION=.*/AIRIN_VERSION=<new version>/' .env
docker compose pull && docker compose up -d
```

To roll back, set the previous version and run `docker compose up -d`.
Migrations only move forward: if the newer version already started, also
restore the backup taken before the upgrade.

**Update button.** `echo COMPOSE_PROFILES=updater >> .env` and
`docker compose up -d` start the `updater` service. It runs
[`scripts/airin-updater.sh`](../scripts/airin-updater.sh), copied out of the
current Airin image, so it updates with Airin. Airin writes `upgrade X` or
`rollback X` to the `airin-updates` volume; the updater archives the data
volume to `airin-backups` (`pre-upgrade-<version>-<time>.tar.gz`, newest three
kept), edits `AIRIN_VERSION` in `/compose/.env`, starts the new version, and
restores the archive when `/health` does not report that version or a table
lost rows. The updater holds the Docker socket, which is root on the host: it
opens no port and only acts on the `airin` service. Leave the profile off to
upgrade by hand.

## Backups

- **Scheduled:** with `AIRIN_BACKUP_DIR` set (Compose sets `/airin/backups`),
  the server writes `airin-<time>.zip.enc` once a day and keeps the newest 7.
  Files are encrypted with `AIRIN_SECRETS_KEY`. The directory must be outside
  the data root or the server refuses to start.
- **On demand:** Settings → Workspace → Preferences → **Export ZIP** (platform
  admins). Import accepts the ZIP or the `.enc` file.
- **Before an update:** the updater archives the whole data volume.
- **Volumes:** back up `airin-data` and `airin-backups` with your host tooling,
  and keep `AIRIN_SECRETS_KEY` in a separate place. After a key rotation
  (`AIRIN_SECRETS_KEY_NEXT`) older backups need the old key.

## Reverse proxy, AIRIN_WEB_PUBLIC_URL and AIRIN_TRUST_PROXY

Terminate TLS at a proxy (Caddy and Nginx examples:
[Deployment hardening](website/content/docs/deployment-hardening.mdx)) and keep
port 4310 private.

| Setting | When | Effect |
| --- | --- | --- |
| `AIRIN_WEB_PUBLIC_URL=https://airin.example.com` | Users open Airin on any address other than `localhost` | Exact origin for OAuth callbacks, share links, passkey sign-in and first-run setup |
| `AIRIN_TRUST_PROXY=true` | The app port is private and **exactly one** proxy is in front | Rate limit keys on the last `X-Forwarded-For` hop; `X-Forwarded-Host`/`-Proto` name the origin when no public URL is set |
| `X-Forwarded-Proto: https` from the proxy | TLS ends at the proxy | Session cookies are issued as host-bound `__Host-` cookies |
| `AIRIN_METRICS=true` | Prometheus scrapes Airin | `/metrics` has no login: restrict it at the proxy |

Without `AIRIN_TRUST_PROXY` and without `AIRIN_WEB_PUBLIC_URL`, a proxied
install refuses caller-named origins with `400`: OAuth connects and passkey
sign-in fail closed by design. Never set `AIRIN_TRUST_PROXY=true` when clients
can reach port 4310 directly: they could then choose their own rate-limit
identity.

## Bare host with PM2

```bash
npm install --global pm2
bun install && bun run build
cp ecosystem.config.cjs.example ecosystem.config.cjs   # set cwd, script, AIRIN_SECRETS_KEY, AIRIN_WEB_PUBLIC_URL
pm2 start ecosystem.config.cjs && pm2 startup && pm2 save
```

The server listens on `127.0.0.1:4310`; put the HTTPS proxy in front. After an
update, `bun run build` again and `pm2 restart airin`. The data root is
`~/.airin` of the PM2 user unless `AIRIN_CONFIG_DIR` is set.

## Which files are used where

| File | Used by |
| --- | --- |
| [`Dockerfile`](../Dockerfile) | Every image: the k8s deploy (internal registry), `scripts/docker-build-run.sh`, `deployment/compose.sh local`, CI |
| [`.docker/runtime-deps/`](../.docker/runtime-deps) | Runtime dependencies of the image, from their own lockfile |
| [`docker-compose.yaml`](../docker-compose.yaml) | Servers (downloaded as is) and `deployment/compose.sh` |
| [`deployment/docker-compose/local.yml`](../deployment/docker-compose/local.yml) | `deployment/compose.sh local`: build from source |
| [`deployment/compose.sh`](../deployment/compose.sh) | `make up/down/ps/logs`; `local` or `server` |
| [`deployment/local-up.sh`](../deployment/local-up.sh) | `make container/container-down/smoke`; wraps `scripts/docker-*.sh` |
| [`scripts/airin-updater.sh`](../scripts/airin-updater.sh) | The Compose `updater` service (shipped inside the image) |
| [`ecosystem.config.cjs.example`](../ecosystem.config.cjs.example) | PM2 |
| [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) | Every check: lint, duplication, Knip, unit tests, dependency audit, Makefile/Compose/Kubernetes conventions, and the image build when a file it is built from changes |
| [`deployment/k8s/`](../deployment/k8s) | Kubernetes manifests (`stg/`, `prd/`), `render.sh`, `make k8s-check` |
| [`.github/actions/deploy`](../.github/actions/deploy/action.yml) | Builds into the internal registry and rolls out `deployment/k8s/<env>`; used by `deploy-staging.yml` (push to `staging`) and `deploy-production.yml` (push to `main`), both gated by repository variables |
