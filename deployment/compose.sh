#!/usr/bin/env bash
# One entry point for Docker Compose, for every environment:
#   deployment/compose.sh local up -d --build    # laptop: creates a key if missing
#   deployment/compose.sh server up -d --build   # server: refuses without a key
#   deployment/compose.sh server config          # print the resolved file
#
# Both use the root docker-compose.yaml, which builds the image from this
# checkout. The two names differ only in how they treat airin-secrets.env.
#
# Files read from the repository root:
#   .env               compose variables (AIRIN_IMAGE_TAG); optional.
#   airin-secrets.env  env_file passed into the container (AIRIN_SECRETS_KEY).
#                      `local` creates it with a new random key when missing;
#                      `server` refuses to start without it.
#
# Database: embedded PGlite in the data volume by default. To test against a
# Postgres server, set COMPOSE_PROFILES=postgres in .env (or the shell), add
# DATABASE_URL=postgres://airin:airin-dev@postgres:5432/airin to
# airin-secrets.env, and run `up` again. `make postgres-up` starts only the
# postgres service (127.0.0.1:55432).
# Everything after the environment name goes to `docker compose` unchanged.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SECRETS_FILE="${ROOT}/airin-secrets.env"

if [[ $# -lt 1 ]]; then
  echo "Usage: deployment/compose.sh <local|server> <docker compose arguments>" >&2
  exit 1
fi

env_name="$1"
shift

files=(-f "${ROOT}/docker-compose.yaml")
case "${env_name}" in
  local)
    if [[ ! -f "${SECRETS_FILE}" ]]; then
      (umask 077; printf 'AIRIN_SECRETS_KEY=%s\n' "$(openssl rand -base64 32)" > "${SECRETS_FILE}")
      echo "Created ${SECRETS_FILE} with a new AIRIN_SECRETS_KEY. Keep a copy: backups do not include it." >&2
    fi
    ;;
  server)
    if [[ ! -f "${SECRETS_FILE}" ]]; then
      echo "Missing ${SECRETS_FILE}. Create it once and keep a copy of the key:" >&2
      echo "  (umask 077; printf 'AIRIN_SECRETS_KEY=%s\\n' \"\$(openssl rand -base64 32)\" > airin-secrets.env)" >&2
      exit 1
    fi
    ;;
  *)
    echo "Unknown environment '${env_name}' (use local or server)" >&2
    exit 1
    ;;
esac

exec docker compose --project-directory "${ROOT}" "${files[@]}" "$@"
