#!/usr/bin/env bash
# One entry point for Docker Compose, for every environment:
#   deployment/compose.sh local up -d --build    # image built from this checkout
#   deployment/compose.sh server up -d           # published image (AIRIN_VERSION)
#   deployment/compose.sh server config          # print the resolved file
#
# Both use the root docker-compose.yaml. It stays at the repository root:
# operators download it from there, and the in-app updater mounts the compose
# directory (.:/compose) and reads /compose/.env. `local` adds
# deployment/docker-compose/local.yml, which builds the image from source.
#
# Files read from the repository root:
#   .env               compose variables (AIRIN_VERSION, COMPOSE_PROFILES);
#                      optional. Template: .env.example.
#   airin-secrets.env  env_file passed into the container (AIRIN_SECRETS_KEY).
#                      `local` creates it with a new random key when missing;
#                      `server` refuses to start without it.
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
    files+=(-f "${ROOT}/deployment/docker-compose/local.yml")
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
