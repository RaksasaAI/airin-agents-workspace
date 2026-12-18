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

.PHONY: help install dev dev-server up down restart ps logs container container-down smoke test lint format-check typecheck compose-check k8s-check shellcheck build check ci

help: ## List the targets
	@grep -E '^[a-z0-9-]+:.*## ' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  %-16s %s\n", $$1, $$2}'

install: ## Install dependencies from bun.lock (also installs docs/website)
	$(BUN) install --frozen-lockfile

dev: ## Web dashboard on :3003 (starts the server when none is running)
	$(BUN) run dev

dev-server: ## API server alone on :4310
	$(BUN) run dev:server

up: ## Start the Compose stack (COMPOSE_ENV=local builds from source; server pulls AIRIN_VERSION)
	$(COMPOSE) up -d $(if $(filter local,$(COMPOSE_ENV)),--build)

down: ## Stop the Compose stack (volumes are kept)
	$(COMPOSE) down

restart: down up ## Restart the Compose stack

ps: ## Show Compose containers
	$(COMPOSE) ps

logs: ## Follow Compose logs (SERVICE=updater to pick one)
	$(COMPOSE) logs -f $(SERVICE)

container: ## Build and run one container from source on :4310 (deployment/local-up.sh up)
	deployment/local-up.sh up

container-down: ## Stop that container; the airin-data volume is kept
	deployment/local-up.sh down

smoke: ## Check document conversion inside the built image (IMAGE=airin)
	deployment/local-up.sh smoke $(IMAGE)

test: ## All unit tests: server and packages, then apps/web (needs FFmpeg for media tests)
	$(BUN) run test

lint: ## Lint as the Quality workflow does (oxlint + ultracite on docs/website)
	$(BUN) run check:ci

format-check: ## Check formatting of the whole repository (biome); `bun run fix` fixes it
	$(BUN) x biome format .

typecheck: ## Type check apps/web (the step its build runs first)
	cd apps/web && $(BUN) x tsc --noEmit -p tsconfig.json

compose-check: ## Validate docker-compose.yaml and the local overlay (no secrets read)
	docker compose -f docker-compose.yaml -f deployment/docker-compose/local.yml config --quiet --no-env-resolution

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
