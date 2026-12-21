# Airin Deployment

This guide is for anyone who runs Airin: a developer on a laptop, or an
operator who puts it on a server. Every option runs the **same single
container** (API, web dashboard, automation and channel workers) built from the
root [`Dockerfile`](../Dockerfile), or the same source with Bun and PM2. Only
the place it runs changes. Configuration: [CONFIGURATION.md](CONFIGURATION.md).

This page points at the files that implement each option.

Contents:

1. [Choosing a deployment](#choosing-a-deployment)
2. [Requirements](#requirements)
3. [Local (developer machine)](#local-developer-machine)
4. [Server with Docker Compose](#server-with-docker-compose)
5. [Upgrades](#upgrades)
6. [Backups](#backups)
7. [Reverse proxy, AIRIN_WEB_PUBLIC_URL and AIRIN_TRUST_PROXY](#reverse-proxy-airin_web_public_url-and-airin_trust_proxy)
8. [Bare host with PM2](#bare-host-with-pm2)
9. [Which files are used where](#which-files-are-used-where)

## Choosing a deployment

| Option | Good for | Command |
| --- | --- | --- |
| **Bun dev servers** | Code changes, hot reload | `make dev` (web on :3003) or `make dev-server` (API on :4310) |
| **Local container** | Testing the image built from this checkout | `make container` (`deployment/local-up.sh up`) |
| **Local Compose** | Testing the Compose file and backups | `make up` (`deployment/compose.sh local up -d --build`) |
| **Server Compose** | One host outside Kubernetes, daily backups | `deployment/compose.sh server up -d --build` |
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

`deployment/compose.sh local` builds image `airin:local` from the root
`Dockerfile` and creates `airin-secrets.env` with a new key when it is missing.

## Server with Docker Compose

The root [`docker-compose.yaml`](../docker-compose.yaml) builds the image from
this checkout and runs it. This repository publishes no image; staging and
production run on [Kubernetes](../deployment/k8s/README.md).

```bash
git clone git@github.com:RaksasaAI/airin-agents-workspace.git && cd airin-agents-workspace
(umask 077; printf 'AIRIN_SECRETS_KEY=%s\n' "$(openssl rand -base64 32)" > airin-secrets.env)
deployment/compose.sh server up -d --build
```

`deployment/compose.sh server` refuses to start without `airin-secrets.env`;
`deployment/compose.sh local` (what `make up` runs) creates it with a new key.

What the file sets up:

| Item | Value |
| --- | --- |
| Image | `airin:${AIRIN_IMAGE_TAG:-local}`, built from the root `Dockerfile` |
| Container settings | `airin-secrets.env` (env_file) plus `AIRIN_CONFIG_DIR=/airin/data`, `AIRIN_BACKUP_DIR=/airin/backups` |
| Database | Embedded PGlite in `airin-data` (`/airin/data/sqlite/airin.pgdata`), unless `DATABASE_URL` in `airin-secrets.env` names a Postgres server |
| Volumes | `airin-data` (data root), `airin-backups` (daily encrypted exports); `airin-postgres` only with the `postgres` profile |
| Port | `4310:4310`; bind it to `127.0.0.1` or firewall it when a proxy is in front |
| Health | `GET /health` (image `HEALTHCHECK`), `/healthz` liveness, `/readyz` readiness |

Root `.env` only fills `${...}` in the Compose file (`AIRIN_IMAGE_TAG`,
`COMPOSE_PROFILES`). Put server settings such as `DATABASE_URL`,
`AIRIN_WEB_PUBLIC_URL`, `AIRIN_TRUST_PROXY` or the first-boot seed in
`airin-secrets.env` or in the `environment:` list.

### Database

The default is embedded PGlite: Postgres in the server process, with its data
in the `airin-data` volume. An `airin.sqlite` of an earlier release in the same
folder is imported once on the first start; plugin, agent `sqlite` tool,
Google Meet and agent group files are imported on first use. You do not need a
database server. See [CONFIGURATION.md](CONFIGURATION.md#database-database_url).

To test against a real Postgres server, use the optional `postgres` service
(`postgres:16-alpine`, volume `airin-postgres`, port `127.0.0.1:55432`, a
development password). It is off by default.

1. Add `COMPOSE_PROFILES=postgres` to the root `.env`.
2. Add `DATABASE_URL=postgres://airin:airin-dev@postgres:5432/airin` to
   `airin-secrets.env`. Add `LEGACY_SQLITE_PATH=/airin/data/sqlite/airin.sqlite`
   to import the data of an earlier release once (only into an empty
   database; a marker row stops a second import).
3. Run `make up` (or `deployment/compose.sh local up -d --build`).

`make postgres-up` starts only the Postgres service, for example for tests from
the checkout:

```bash
make postgres-up
AIRIN_TEST_POSTGRES_URL=postgres://airin:airin-dev@127.0.0.1:55432/airin make test
```

Change the password with `AIRIN_DEV_POSTGRES_PASSWORD` in `.env` before the
first start. Do not use this service in production: use a managed or
separately run Postgres 14+ server, as in Kubernetes. Its database user needs
`CREATEROLE`: plugin and agent SQL sandboxes are `airin_sbx_*` schemas with
their own roles.

## Upgrades

Check that a backup exists, update the checkout, rebuild and restart:

```bash
docker compose exec airin ls -l /airin/backups
git pull
deployment/compose.sh server up -d --build
```

To roll back, check out the previous commit and run the same command.
Migrations only move forward: if the newer version already started, also
restore the backup taken before the upgrade.

## Backups

- **Scheduled:** with `AIRIN_BACKUP_DIR` set (Compose sets `/airin/backups`),
  the server writes `airin-<time>.zip.enc` once a day and keeps the newest 7.
  Files are encrypted with `AIRIN_SECRETS_KEY`. The directory must be outside
  the data root or the server refuses to start.
- **On demand:** Settings → Workspace → Preferences → **Export ZIP** (platform
  admins). Import accepts the ZIP or the `.enc` file.
- **Content:** a backup holds a dump of the database (JSON lines) and the
  files of the data root, not a database file.
- **Volumes:** back up `airin-data` and `airin-backups` with your host tooling,
  and keep `AIRIN_SECRETS_KEY` in a separate place. After a key rotation
  (`AIRIN_SECRETS_KEY_NEXT`) older backups need the old key.

## Reverse proxy, AIRIN_WEB_PUBLIC_URL and AIRIN_TRUST_PROXY

Terminate TLS at a proxy (Caddy, Nginx or the Kubernetes ingress) and keep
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
| [`docker-compose.yaml`](../docker-compose.yaml) | `deployment/compose.sh` (builds this checkout) |
| [`deployment/compose.sh`](../deployment/compose.sh) | `make up/down/ps/logs`; `local` or `server` |
| [`deployment/local-up.sh`](../deployment/local-up.sh) | `make container/container-down/smoke`; wraps `scripts/docker-*.sh` |
| [`ecosystem.config.cjs.example`](../ecosystem.config.cjs.example) | PM2 |
| [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) | Every check: lint, duplication, Knip, unit tests, dependency audit, Makefile/Compose/Kubernetes conventions, and the image build when a file it is built from changes |
| [`deployment/k8s/`](../deployment/k8s) | Kubernetes manifests (`stg/`, `prd/`), `render.sh`, `make k8s-check` |
| [`.github/actions/deploy`](../.github/actions/deploy/action.yml) | Builds into the internal registry and rolls out `deployment/k8s/<env>`; used by `deploy-staging.yml` (push to `staging`) and `deploy-production.yml` (push to `main`), both gated by repository variables |
