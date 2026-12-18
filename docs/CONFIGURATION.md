# Configuration

Airin keeps most settings in its data root and in the dashboard (Settings).
Environment variables set the listener, the data root, the master key, the
public URL and operator limits; an environment value also overrides a saved
Settings key. The full list, grouped by area with defaults, is
[`.env.example`](../.env.example).

## Where values come from

| Context | Source |
| --- | --- |
| `bun run dev:server`, `bun run dev:web`, `bun run start` from the repository root | Real environment, then root `.env` (Bun loads it automatically). Start with `cp .env.example .env`. |
| Docker Compose | `airin-secrets.env` (`env_file`) and the `environment:` list in `docker-compose.yaml`. Root `.env` only fills `${...}` in the Compose file (`AIRIN_VERSION`, `COMPOSE_PROFILES`) and is not passed into the container. |
| `docker run` / `scripts/docker-build-run.sh` | `--env-file` (the script uses `~/.airin/docker-secrets.env`) and `-e`. The image sets `AIRIN_HOST=0.0.0.0`, `AIRIN_PORT=4310`, `AIRIN_CONFIG_DIR=/airin/data`, `DATABASE_URL=file:/airin/data/sqlite/airin.sqlite`. |
| PM2 | The `env` block of `ecosystem.config.cjs`. |
| Kubernetes | Secret-backed environment variables, or `NAME_FILE` mounts. |
| `bun test` | Bun also loads root `.env` for tests. Keep values that change behaviour (provider keys, `AIRIN_CONFIG_DIR`) out of it when you run the suite. |

Rules:

- Environment changes need a restart. Settings changes apply to new work
  without one.
- When an environment variable holds a key, Settings shows its source and
  blocks edits until you remove the override.
- Provider keys, `COMPOSIO_API_KEY`, bot tokens and `AIRIN_EMAIL_PASSWORD` also
  accept `NAME_FILE=/path`: the value is read from that file.
- Some variables behave differently when empty and when unset (for example
  `AIRIN_PORT`). That is why every line in `.env.example` is commented out:
  uncomment only what you change.

## Required values

Local development needs none. A server install needs:

| Variable | Why |
| --- | --- |
| `AIRIN_SECRETS_KEY` | Encrypts saved provider, tool, Composio and email secrets in SQLite and the scheduled backups. `openssl rand -base64 32`. Back it up apart from the data. Startup stops if `config.ini` still holds secrets and the key is missing or wrong. |
| `AIRIN_WEB_PUBLIC_URL` | Exact external origin when users open Airin on anything other than `localhost`. Without it (or `AIRIN_TRUST_PROXY=true` behind one trusted proxy), OAuth connects, share links and passkey sign-in fail with `400`. See [DEPLOYMENT.md](DEPLOYMENT.md#reverse-proxy-airin_web_public_url-and-airin_trust_proxy). |

Rotate the master key: stop every Airin process, back up, start once with the
old `AIRIN_SECRETS_KEY` and a new `AIRIN_SECRETS_KEY_NEXT`. The process
re-encrypts the saved values and exits; then start with the new key.

## Data root (`~/.airin`, `AIRIN_CONFIG_DIR`)

All state lives under one directory: `~/.airin` by default,
`AIRIN_CONFIG_DIR` when set, `/airin/data` in the Docker image (the
`airin-data` volume). `AIRIN_CONFIG_DIR` must be an absolute path: Airin
refuses relative paths because they depend on the working directory and can
break profile isolation.

It holds, among other things:

| Path | Content |
| --- | --- |
| `config.ini` | Instance settings written by the setup wizard and Settings (provider choice, URLs, flags). Saved secrets no longer stay here: with `AIRIN_SECRETS_KEY` set they move into SQLite, encrypted, on startup. |
| `sqlite/airin.sqlite` | Default database for the Docker image (`DATABASE_URL`). Outside Docker the default is `file:data/sqlite/airin.sqlite`, relative to the data root. |
| `local-auth-token` | Local auth token (see below). |
| Channel and plugin folders | Per-org Telegram, Discord, Slack configuration (`config.ini` each), plugin data and workspaces. |

Keep backups (`AIRIN_BACKUP_DIR`) outside the data root; the server refuses to
start otherwise. Export ZIPs are a copy of the data root and are sensitive.

## Local auth token

Platform workers, the CLI and local bridges call the server with a local auth token. On first use
the server writes a random `tc_local_...` token to
`<data root>/local-auth-token`, and keeps its SHA-256 hash to check requests.

- Rotate it with `bun run cli -- rotate-token`. Workers reload it from disk on
  the next request; restart a worker that stays disconnected.
- `AIRIN_LOCAL_AUTH_TOKEN` fixes the token from the environment instead. The
  file is then not used, and rotation on disk is refused.

## Adding a variable

1. Read it where it is used (`process.env.NAME`, or `readEnvValue(env, "NAME")`
   from `@airin/core` when it should also accept `NAME_FILE`).
2. Add it to [`.env.example`](../.env.example) in its group, commented out, with
   a one-line comment and the default.
3. If a container needs it by default, add it to the `environment:` list in
   `docker-compose.yaml` (commented when optional) and to the docs site
   ([`website/content/docs/docker.mdx`](website/content/docs/docker.mdx)).
