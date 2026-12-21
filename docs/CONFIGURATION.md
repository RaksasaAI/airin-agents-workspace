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
| `docker run` / `scripts/docker-build-run.sh` | `--env-file` (the script uses `~/.airin/docker-secrets.env`) and `-e`. The image sets `AIRIN_HOST=0.0.0.0`, `AIRIN_PORT=4310`, `AIRIN_CONFIG_DIR=/airin/data`, `DATABASE_URL=file:/airin/data/sqlite/airin.sqlite` (embedded PGlite, see [Database](#database-database_url)). |
| PM2 | The `env` block of `ecosystem.config.cjs`. |
| Kubernetes | Vault-injected environment variables; `DATABASE_URL` comes from the Secret `airin-postgres` ([deployment/k8s/README.md](../deployment/k8s/README.md)). |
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
| `AIRIN_SECRETS_KEY` | Encrypts saved provider, tool, Composio and email secrets in the database and the scheduled backups. `openssl rand -base64 32`. Back it up apart from the data. Startup stops if `config.ini` still holds secrets and the key is missing or wrong. |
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
| `config.ini` | Instance settings written by the setup wizard and Settings (provider choice, URLs, flags). Saved secrets no longer stay here: with `AIRIN_SECRETS_KEY` set they move into the database, encrypted, on startup. |
| `sqlite/airin.pgdata/` | Embedded PGlite database when `DATABASE_URL` is a `file:` URL (the default). |
| `sqlite/airin.sqlite` | Database of earlier releases. Imported once into Postgres, then not used. Keep it until you no longer need it for a rollback. |
| `local-auth-token` | Local auth token (see below). |
| Channel and plugin folders | Per-org Telegram, Discord, Slack configuration (`config.ini` each), plugin files and workspaces. With embedded PGlite, plugin data and the agent `sqlite` tool data are PGlite data directories here (`orgs/<org>/plugins/<plugin>/db/pglite/`, `orgs/<org>/workflow-data.pglite/`). |

Keep backups (`AIRIN_BACKUP_DIR`) outside the data root; the server refuses to
start otherwise. Export ZIPs hold a dump of the database (`airin-db/`: JSON
lines per table of `public` and of every `airin_sbx_*` sandbox schema) and the
files of the data root, and are sensitive. The live database's own files
(`airin.pgdata/`, the old `airin.sqlite`) are not in the ZIP. A restore
replaces the rows in one transaction; ZIPs of earlier releases (with
`airin.sqlite` inside) still restore through the SQLite import.

## Database (`DATABASE_URL`)

The database is Postgres. `DATABASE_URL` selects where it runs:

| Value | Database |
| --- | --- |
| Unset, or `file:<dir>/airin.sqlite` | Embedded PGlite (Postgres compiled to WebAssembly, in the server process). Data directory `<dir>/airin.pgdata`. Default `file:data/sqlite/airin.sqlite`, relative to the data root; the Docker image uses `file:/airin/data/sqlite/airin.sqlite`. |
| `postgres://USER:PASSWORD@HOST:5432/DB` | A Postgres server, version 14 or later. Kubernetes uses this. |
| `:memory:` | In-memory PGlite, for tests. Nothing is saved. |

| Variable | Use |
| --- | --- |
| `DATABASE_POOL_MAX` | Connections to a Postgres server per process. Default `10`. |
| `LEGACY_SQLITE_PATH` | With a `postgres://` URL: an old `airin.sqlite` to import once, on the first start against an empty database (see below). |
| `SANDBOX_DATABASE_URL` | With a `postgres://` URL: a second database in the same cluster for the SQL sandboxes (see below). Recommended in production. Unset: sandboxes live in the main database. |
| `AIRIN_TEST_POSTGRES_URL` | Tests only: a server for the tests that need one. The user needs `CREATEDB`. |

The Postgres user needs `CREATEROLE` (and `CREATE` on the database): every
SQL sandbox (plugin data, the agent `sqlite` tool) is a schema `airin_sbx_*`
with its own login role, created on first use. It does not need `SUPERUSER`
or `CREATEDB`. The server applies migrations at start.

Sandbox roles run SQL written by plugins and the agent. Advisory locks are
per database, so a sandbox role in the main database could take and hold the
server's own locks (the migration lock, the sign-in and admin locks) and stall
startup or sign-ins. `SANDBOX_DATABASE_URL` moves every `airin_sbx_*` schema,
its role and the `sql_sandboxes` bookkeeping into a separate database, where
those locks do not exist:

- Same cluster and same user as `DATABASE_URL` (it needs `CREATEROLE` and
  `CREATE` on that database too), a different database name. The server
  refuses the main database.
- Create it empty (`CREATE DATABASE airin_sandboxes OWNER airin;`). The server
  creates its bookkeeping table on start.
- Optionally `REVOKE CONNECT ON DATABASE airin FROM PUBLIC;` so sandbox roles
  cannot log in to the main database at all.
- Set it before the first start. Sandboxes already in the main database are
  not moved: export a backup, set the variable, and restore it (a restore
  writes the sandbox schemas into the sandbox database).
- Backups read the main database and the sandbox database in two snapshots;
  a restore replaces both, the sandbox database's transaction committing
  right after the main one.

Import of an old SQLite database (earlier releases):

- With a `file:` URL, an `airin.sqlite` beside the `airin.pgdata` directory is
  imported on the first start.
- With a `postgres://` URL, the file in `LEGACY_SQLITE_PATH` is imported on
  start.
- The import runs only into an empty database: no users and no earlier
  import. A marker row (table `legacy_sqlite_imports`) stops a second import.
  The SQLite file is not changed.
- By hand: `bun run db:import-sqlite <path> [--force]` (or
  `make db-import-sqlite SQLITE=<path>`) imports into the database of
  `DATABASE_URL`. `--force` (`FORCE=1`) replaces the data that is there.

All data is in Postgres now. The other SQLite files of earlier releases are
imported on first use, each once, and then renamed to `<file>.migrated`:

| Old file | Goes to |
| --- | --- |
| `orgs/<org>/plugins/<plugin>/db/*.sqlite` (plugin data) | The plugin's `airin_sbx_*` sandbox |
| `orgs/<org>/workflow-data.sqlite` (agent `sqlite` tool) | The org's `airin_sbx_*` sandbox |
| `orgs/<org>/meet/meetings.sqlite` (Google Meet) | Tables `google_meet_*` |
| `orgs/<org>/agent-groups.sqlite` (agent groups) | Tables `agent_group*` |
| `.kb-search.sqlite` (knowledge base index) | Not copied: deleted, and table `kb_search_docs` is rebuilt from the files |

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
   `docker-compose.yaml` (commented when optional), and to
   `deployment/k8s/<env>/deployment.yaml` when Kubernetes needs it.
