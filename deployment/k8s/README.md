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
  -> new-airin Service :SERVICE_PORT -> pod :AIRIN_PORT (4310)
       /airin/data     PVC new-airin-data     SQLite, uploads, WhatsApp sessions, tools
       /airin/backups  PVC new-airin-backups  daily encrypted export
```

Differences from airin-core-agents, and why:

- **One replica, `Recreate`, no HPA.** The database is SQLite on a
  ReadWriteOnce volume and the channel workers (WhatsApp, Telegram, ...) run in
  the same process. Two pods would share neither. A rollout stops the old pod
  before the new one starts: expect a short outage.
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
| `VAULT_SECRET_PATH`                   | KV v2 path of the application secret, e.g. `secret/data/<team>/new-airin` |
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
`AIRIN_BACKUP_DIR`, `AIRIN_WEB_PUBLIC_URL` and `AIRIN_TRUST_PROXY` are set by
the manifest and ignored in Vault.

### 3. Cluster

- The Vault agent injector is installed and `VAULT_ROLE` allows
  `VAULT_SERVICE_ACCOUNT` in `K8S_NAMESPACE` to read `VAULT_SECRET_PATH`.
- `IMAGE_PULL_SECRET` exists in the namespace.
- The runner's identity may manage Deployments, Services, Ingresses and PVCs,
  and read Pods and their logs, in the namespace.

### 4. GitHub

| Kind                | Name                                            | Value                                                                    |
| ------------------- | ----------------------------------------------- | ------------------------------------------------------------------------ |
| Repository variable | `DEPLOY_RUNNER`                                 | Label of the self-hosted deploy runner (Docker, network to the registry and cluster). Empty = no deploy |
| Repository variable | `AUTO_DEPLOY_STAGING`, `AUTO_DEPLOY_PRODUCTION` | `true` deploys on every push to `staging` / `main`; otherwise only "Run workflow" deploys |
| Secret              | `REGISTRY_PASSWORD`                             | Registry password for `REGISTRY_USER` at `REGISTRY_HOST`                  |
| Environments        | `staging`, `production`                         | Add protection rules (reviewers) to `production` if wanted               |

There is no `staging` branch yet: create it from `main` before the first
staging deploy, or start "Deploy staging" by hand on any branch.

## Moving an existing install

Copy the data first, then start the pod: stop the old instance, restore its
`/airin/data` into `new-airin-data` (or import an encrypted export from
Settings), and put the same `AIRIN_SECRETS_KEY` in Vault.

## Check without a cluster

```sh
make k8s-check K8S_ENV=stg   # or prd: renders into .k8s-rendered/
```

## Rollback

Re-run the deploy workflow of an earlier commit ("Re-run all jobs"), or
`kubectl rollout undo deployment/new-airin -n <namespace>`. Database
migrations are not rolled back: restore a backup if a release changed the
schema.
