# Airin on Kubernetes

Staging (`stg/`) and production (`prd/`) manifests, deployed by GitHub Actions
(`.github/workflows/deploy-staging.yml` on push to `staging`,
`deploy-production.yml` on push to `main`; both run the steps in
`.github/actions/deploy`). Same layout
as airin-core-agents, cut down to what this repository runs. Docker Compose
(`make up`, [docs/DEPLOYMENT.md](../../docs/DEPLOYMENT.md)) stays for local
work. No GHCR image is published from this repository: production is deployed with
the workflows below.

```
deployment/k8s/
  render.sh          fills ${VAR} in the manifests from <env>/k8s.env (+ IMAGE_TAG)
  check.env          placeholder values for CI / `make k8s-check` only
  stg/, prd/
    k8s.env          non-secret deploy settings of the environment
    deployment.yaml  the airin container (API, web dashboard, channel workers)
    service.yaml     ClusterIP service
    ingress.yaml     public host -> the service
    pvc.yaml         data and backup volumes
```

`render.sh` substitutes only the names listed in `k8s.env` plus `IMAGE_TAG`, so
the Vault template is left alone. It refuses to render while any value is
empty.

## Topology

```
Ingress (INGRESS_CLASS, INGRESS_HOST, TLS at the ingress controller)
  -> airin-agents-workspace Service :SERVICE_PORT -> pod :AIRIN_PORT (4310)
       DATABASE_URL    Secret airin-postgres  Postgres server (not in this repository)
       /airin/data     PVC airin-agents-workspace-data     uploads, WhatsApp sessions, tools, old SQLite files
       /airin/backups  PVC airin-agents-workspace-backups  daily encrypted export
```

Differences from airin-core-agents, and why:

- **One replica, `Recreate`, no HPA.** The database is a Postgres server, but
  uploads, WhatsApp sessions and tools are files on a ReadWriteOnce volume, and
  the channel workers (WhatsApp, Telegram, ...) run in the same process. Two
  pods would not share the files, and two workers would connect the same
  channel twice. A rollout stops the old pod before the new one starts: expect
  a short outage.
- **No nginx, no migration Job.** The server serves the dashboard itself and
  applies database migrations at start.
- **No in-app updater.** `AIRIN_DISABLE_UPDATE_CHECK=true`: releases ship
  through the deploy workflow, not the Docker-socket updater of Compose.
- **`AIRIN_WEB_PUBLIC_URL` and `AIRIN_TRUST_PROXY`** come from the manifest
  (`https://<INGRESS_HOST>`, and `AIRIN_TRUST_PROXY` in `k8s.env`). With
  `true`, the rate limit keys on the last `X-Forwarded-For` hop, which is
  right when the ingress controller is the only proxy. Set it to `false` if a
  load balancer that appends `X-Forwarded-For` sits in front of it. Pods in
  the namespace reach port 4310 without the ingress; restrict that with a
  NetworkPolicy if other workloads share the namespace.

## Before the first deploy (infra team)

### 1. Settings in `<env>/k8s.env`

Empty values must be filled in (the deploy lists any that are missing):

| Setting                               | What                                                                 |
| ------------------------------------- | -------------------------------------------------------------------- |
| `K8S_NAMESPACE`                       | Namespace of the environment                                         |
| `VAULT_ROLE`, `VAULT_SERVICE_ACCOUNT` | Vault Kubernetes-auth role and the service account bound to it       |
| `VAULT_SECRET_PATH`                   | KV v2 path of the application secret, e.g. `secret/data/<team>/airin-agents-workspace` |
| `INGRESS_HOST`                        | Public host name                                                     |

Pre-filled from the airin-core-agents setup, change if different:
`REGISTRY_HOST`, `REGISTRY_USER`, `IMAGE_PULL_SECRET`, `INGRESS_CLASS`,
`DATA_STORAGE_CLASS`, `BACKUP_STORAGE_CLASS`, `KUBECTL_VERSION`, resources and
timeouts. `INSTALL_CODING_AGENTS` and `INSTALL_CHROMIUM` are image build
arguments (see `Dockerfile`).

### 2. Vault secret (`VAULT_SECRET_PATH`)

One key per variable of [`.env.example`](../../.env.example), same names; the
container receives every key as an environment variable. Key names must be
valid shell names. Required:

- `AIRIN_SECRETS_KEY`: encrypts the stored provider keys and tokens. Keep a
  copy outside the cluster; backups do not include it, and without it the
  encrypted values in the database cannot be read.

Optional, as in Compose: provider keys (`OPENAI_API_KEY`, ...), the first-boot
seed (`AIRIN_SEED_ADMIN_EMAIL`, `AIRIN_SEED_ADMIN_NAME`,
`AIRIN_SEED_ADMIN_PASSWORD` together or none), `AIRIN_METRICS`.

`NODE_ENV`, `AIRIN_HOST`, `AIRIN_PORT`, `AIRIN_CONFIG_DIR`, `DATABASE_URL`,
`SANDBOX_DATABASE_URL`, `LEGACY_SQLITE_PATH`, `AIRIN_BACKUP_DIR`, `AIRIN_WEB_PUBLIC_URL` and
`AIRIN_TRUST_PROXY` are set by the manifest and ignored in Vault.
`DATABASE_POOL_MAX` (connections per pod, default 10) may be set in Vault.

### 3. Postgres database and Secret `airin-postgres`

The manifest reads `DATABASE_URL` from the key `DATABASE_URL` of the
Kubernetes Secret `airin-postgres`. The pod does not start while the Secret is
missing. The deploy workflow does not create it.

Requirements:

- Postgres 14 or later (the backup export uses tid range scans).
- One database and one login role that owns it.
- The role has `CREATEROLE`: each plugin sandbox is a schema `airin_sbx_*` with
  its own role. It does not need `SUPERUSER` or `CREATEDB`.
- Room for `DATABASE_POOL_MAX` connections (default 10) per pod.
- Recommended: a second database for the SQL sandboxes, `SANDBOX_DATABASE_URL`
  in the same Secret (optional key). Sandbox roles run plugin and agent SQL;
  advisory locks are per database, so in the main database a sandbox could
  hold the server's migration and sign-in locks. In its own database it
  cannot. Set it before the first start (moving existing sandboxes needs an
  export and restore, see [CONFIGURATION.md](../../docs/CONFIGURATION.md#database-database_url)).

Create the role and the databases (example names; use your own password):

```sql
CREATE ROLE airin LOGIN CREATEROLE PASSWORD '<password>';
CREATE DATABASE airin OWNER airin;
-- Recommended: SQL sandboxes in their own database.
CREATE DATABASE airin_sandboxes OWNER airin;
REVOKE CONNECT ON DATABASE airin FROM PUBLIC;
```

Create the Secret in the namespace. Do not commit it:

```sh
kubectl -n <namespace> create secret generic airin-postgres \
  --from-literal=DATABASE_URL='postgres://airin:<password>@<host>:5432/airin' \
  --from-literal=SANDBOX_DATABASE_URL='postgres://airin:<password>@<host>:5432/airin_sandboxes'
```

URL-encode special characters in the password. Add `?sslmode=require` when the
server requires TLS. To change the URL later, replace the Secret and restart
the pod (`kubectl rollout restart deployment/airin-agents-workspace -n <namespace>`).

### 4. Cluster

- The Vault agent injector is installed and `VAULT_ROLE` allows
  `VAULT_SERVICE_ACCOUNT` in `K8S_NAMESPACE` to read `VAULT_SECRET_PATH`.
- `IMAGE_PULL_SECRET` and `airin-postgres` exist in the namespace.
- The pod can reach the Postgres server (NetworkPolicy, firewall).
- The runner's identity may manage Deployments, Services, Ingresses and PVCs,
  and read Pods and their logs, in the namespace.

### 5. GitHub

| Kind                | Name                                            | Value                                                                    |
| ------------------- | ----------------------------------------------- | ------------------------------------------------------------------------ |
| Repository variable | `DEPLOY_RUNNER`                                 | Label of the self-hosted deploy runner (Docker, network to the registry and cluster). Empty = no deploy |
| Repository variable | `AUTO_DEPLOY_STAGING`, `AUTO_DEPLOY_PRODUCTION` | `true` deploys on every push to `staging` / `main`; otherwise only "Run workflow" deploys |
| Secret              | `REGISTRY_PASSWORD`                             | Registry password for `REGISTRY_USER` at `REGISTRY_HOST`                  |
| Environments        | `staging`, `production`                         | Add protection rules (reviewers) to `production` if wanted               |

There is no `staging` branch yet: create it from `main` before the first
staging deploy, or start "Deploy staging" by hand on any branch.

## Renaming from `new-airin` to `airin-agents-workspace`

The repository and every Kubernetes object were renamed from `new-airin` to
`airin-agents-workspace`: the Deployment, Service, Ingress, both PVCs
(`airin-agents-workspace-data`, `airin-agents-workspace-backups`) and the
`app.kubernetes.io/name` label. Kubernetes cannot rename an object, and a
Deployment's selector cannot change, so applying the new manifests over an
existing `new-airin` install creates new objects beside the old ones. A new
PVC starts empty. Do these steps once per namespace (staging first) before
the first deploy of this release:

1. Stop the old app so nothing writes to the old volume:
   `kubectl -n <namespace> scale deployment/new-airin --replicas=0`.
2. Snapshot `new-airin-data` and `new-airin-backups` (rollback).
3. Create the new PVCs from `pvc.yaml` (rendered with `render.sh`), then copy
   the data with a one-off pod that mounts the old and the new claim, e.g.
   `cp -a /old/. /new/` for `-data` and again for `-backups`. Restoring the
   snapshot into the new claim name works too, where the storage class allows.
4. If the app secret moves in Vault, copy it to the new path (for example
   `secret/data/<team>/airin-agents-workspace`) and set `VAULT_SECRET_PATH` and
   `IMAGE_NAME` in that environment's `k8s.env`. Keeping the old Vault path and
   image name also works: only the Kubernetes object names must change.
5. Delete the old objects so the new Ingress can take the host and only one
   pod runs the channel workers:
   `kubectl -n <namespace> delete deployment/new-airin service/new-airin ingress/new-airin`.
   Keep the old PVCs until the new install is verified, then delete them.
6. Deploy this release, check `/readyz`, sign in and open a few sessions.

Other pods that called `http://new-airin` must now call
`http://airin-agents-workspace`.

## Moving an existing install

Copy the data first, then start the pod: stop the old instance, restore its
`/airin/data` into `airin-agents-workspace-data` (or import an encrypted export from
Settings), and put the same `AIRIN_SECRETS_KEY` in Vault. An old
`sqlite/airin.sqlite` in that data is imported into Postgres on first start
(next section).

## Moving from SQLite to Postgres (staging, then production)

Earlier releases kept the database in `/airin/data/sqlite/airin.sqlite` on the
data volume. The manifest sets `LEGACY_SQLITE_PATH` to that file. On start, the
server copies it into Postgres once, but only when the Postgres database has
no users and no earlier import. A marker row (table `legacy_sqlite_imports`)
stops a second import. The SQLite file is not changed or deleted.

The other SQLite files on the volume move on first use, each once, and are
then renamed to `<file>.migrated`: plugin data and the agent `sqlite` tool
data go to `airin_sbx_*` sandbox schemas (this is why the role needs
`CREATEROLE`), Google Meet (`meetings.sqlite`) and agent groups
(`agent-groups.sqlite`) go to their tables. The knowledge base index is
rebuilt from the files. Nothing stays in SQLite.

Do these steps on staging first. Do them on production only after staging
works.

1. Take a snapshot or copy of the `airin-agents-workspace-data` volume (and of
   `airin-agents-workspace-backups`). This is your rollback.
2. Create the role and the database (section 3). Keep the database empty.
3. Create the Secret `airin-postgres` (section 3).
4. Deploy this release (deploy workflow, as usual).
5. Read the logs. The import writes lines that start with `[legacy-import]`:
   one line per table with its row count, then any skipped or detached rows.

   ```sh
   kubectl -n <namespace> logs deployment/airin-agents-workspace | grep '\[legacy-import\]'
   ```

6. Verify: sign in, open some chats, agents, channels and settings, and check
   that `/readyz` answers. Open each enabled plugin, a Google Meet note and an
   agent group once so their files are imported (look for `.migrated` files
   on the volume). Compare some row counts with the old file if you want.
7. Later (for example with the next release), remove `LEGACY_SQLITE_PATH`
   from `deployment.yaml`. This is not urgent: the marker row already
   prevents a second import. Keep the SQLite file until you no longer need it
   for a rollback.

If the import fails, the pod logs the error. Fix the cause, empty the
database (drop it and create it again), and restart the pod. To retry by hand
from a checkout, set `DATABASE_URL` to the server and run
`make db-import-sqlite SQLITE=<copy of airin.sqlite>`; `FORCE=1` replaces data
that is already there.

To go back to the earlier release, deploy it and restore the volume snapshot
of step 1: the earlier release reads only the SQLite files (the `.migrated`
renames happen only on the live volume, not in the snapshot).

Backups made by this release (`AIRIN_BACKUP_DIR`, Settings export) hold a
Postgres dump, not `airin.sqlite`; the earlier release cannot restore them.

## Check without a cluster

```sh
make k8s-check K8S_ENV=stg   # or prd: renders into .k8s-rendered/
```

## Rollback

Re-run the deploy workflow of an earlier commit ("Re-run all jobs"), or
`kubectl rollout undo deployment/airin-agents-workspace -n <namespace>`. Database
migrations are not rolled back: restore a backup if a release changed the
schema. Backups (Settings > export) hold the database as JSON lines in the
ZIP, not a database file. A Postgres-level backup (`pg_dump`, or the snapshots
of a managed service) is also a good idea.
