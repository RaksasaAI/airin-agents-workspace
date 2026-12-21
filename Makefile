# Shortcuts for local work. Every target runs a command that exists in this
# repository (package.json scripts, deployment/*.sh, scripts/*.sh); read the
# recipe to see it. Deployment: docs/DEPLOYMENT.md. Configuration: .env.example
# and docs/CONFIGURATION.md.
BUN ?= bun
# local: build the image from this checkout; server: the published image.
COMPOSE_ENV ?= local
COMPOSE := deployment/compose.sh $(COMPOSE_ENV)
SHELL_SCRIPTS := deployment/compose.sh deployment/local-up.sh deployment/k8s/render.sh
# k8s-check: which environment of deployment/k8s to render, and where.
K8S_ENV ?= stg
K8S_OUT ?= .k8s-rendered/$(K8S_ENV)
# db-import-sqlite: the SQLite file to copy into the database DATABASE_URL names.
# FORCE=1 replaces data that is already there. (Not PATH: that is the shell's.)
SQLITE ?=

.PHONY: help install dev dev-server up down restart ps logs container container-down smoke postgres-up postgres-down db-import-sqlite test lint format-check typecheck compose-check k8s-check shellcheck build check ci

help: ## List the targets
	@grep -E '^[a-z0-9-]+:.*## ' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  %-16s %s\n", $$1, $$2}'

install: ## Install dependencies from bun.lock
	$(BUN) install --frozen-lockfile

dev: ## Web dashboard on :3003 (starts the server when none is running)
	$(BUN) run dev

dev-server: ## API server alone on :4310
	$(BUN) run dev:server

up: ## Start the Compose stack (builds this checkout; COMPOSE_ENV=server refuses to start without airin-secrets.env)
	$(COMPOSE) up -d $(if $(filter local,$(COMPOSE_ENV)),--build)

down: ## Stop the Compose stack (volumes are kept)
	$(COMPOSE) down

restart: down up ## Restart the Compose stack

ps: ## Show Compose containers
	$(COMPOSE) ps

logs: ## Follow Compose logs
	$(COMPOSE) logs -f $(SERVICE)

container: ## Build and run one container from source on :4310 (deployment/local-up.sh up)
	deployment/local-up.sh up

container-down: ## Stop that container; the airin-data volume is kept
	deployment/local-up.sh down

smoke: ## Check document conversion inside the built image (IMAGE=airin)
	deployment/local-up.sh smoke $(IMAGE)

postgres-up: ## Start only the optional Postgres server of the Compose file (127.0.0.1:55432, dev password)
	$(COMPOSE) --profile postgres up -d --wait postgres

postgres-down: ## Stop that Postgres server; its airin-postgres volume is kept
	$(COMPOSE) --profile postgres stop postgres

db-import-sqlite: ## Copy an old SQLite file into the database of DATABASE_URL (SQLITE=path, FORCE=1 replaces data)
	@test -n "$(SQLITE)" || { echo "Usage: make db-import-sqlite SQLITE=path/to/airin.sqlite [FORCE=1]" >&2; exit 2; }
	$(BUN) run db:import-sqlite "$(SQLITE)" $(if $(FORCE),--force)

test: ## All unit tests: server and packages, then apps/web (needs FFmpeg for media tests)
	$(BUN) run test

lint: ## Lint as the CI lint job does (oxlint)
	$(BUN) run check:ci

format-check: ## Check formatting of the whole repository (biome); `bun run fix` fixes it
	$(BUN) x biome format .

typecheck: ## Type check apps/web (the step its build runs first), then the non-UI code (root tsconfig.json)
	cd apps/web && $(BUN) x tsc --noEmit -p tsconfig.json
	# The root has no TypeScript of its own; reuse apps/web's compiler.
	cd apps/web && $(BUN) x tsc --noEmit -p ../../tsconfig.json

compose-check: ## Validate docker-compose.yaml, with and without the postgres profile (no secrets read)
	docker compose -f docker-compose.yaml config --quiet --no-env-resolution
	docker compose -f docker-compose.yaml --profile postgres config --quiet --no-env-resolution

k8s-check: ## Render deployment/k8s/<K8S_ENV> (stg or prd) with the placeholders of check.env (no cluster, no secrets)
	set -a && . deployment/k8s/check.env && set +a && deployment/k8s/render.sh $(K8S_ENV) $(K8S_OUT)

shellcheck: ## Lint the deployment shell scripts (skipped when shellcheck is not installed)
	@if command -v shellcheck >/dev/null 2>&1; then shellcheck $(SHELL_SCRIPTS); \
	else echo "shellcheck not installed: skipped (CI runs it)"; fi

build: ## Build what the Docker image builds (same list as Dockerfile)
	$(BUN) run --filter @airin/web build
	$(BUN) run --filter @airin/server build
	$(BUN) run --filter @airin/automation build
	$(BUN) run --filter @airin/telegram build
	$(BUN) run --filter @airin/whatsapp build
	$(BUN) run --filter @airin/discord build
	$(BUN) run --filter @airin/slack build
	$(BUN) run --filter @airin/teams build

check: lint typecheck compose-check k8s-check shellcheck ## Quick checks: lint, types, compose files, k8s manifests, shell scripts

ci: check build test ## Everything CI gates: quick checks, image build list, unit tests
