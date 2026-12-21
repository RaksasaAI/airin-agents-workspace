#!/usr/bin/env bash
# Build and run Airin from this checkout as one local container, with its data
# in a named Docker volume. Wraps the scripts in scripts/ so they stay the one
# implementation:
#   deployment/local-up.sh up [docker build args]  # scripts/docker-build-run.sh
#   deployment/local-up.sh down                    # stop and remove the container; keep data
#   deployment/local-up.sh logs                    # follow container logs
#   deployment/local-up.sh smoke [image]           # scripts/docker-smoke-anydoc.sh
#   deployment/local-up.sh destroy --yes           # scripts/docker-destroy.sh: DELETES DATA
#
# Settings (same names as scripts/docker-build-run.sh):
#   AIRIN_CONTAINER_NAME (airin)  AIRIN_IMAGE_NAME (airin)  AIRIN_HOST_PORT (4310)
#   AIRIN_DATA_VOLUME (airin-data)
#   AIRIN_SECRETS_ENV_FILE (~/.airin/docker-secrets.env, created when missing)
# The container keeps its database in embedded PGlite (Postgres in the process)
# on the data volume. For the Compose stack (with backups, and an optional
# Postgres server) use deployment/compose.sh instead.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CONTAINER_NAME="${AIRIN_CONTAINER_NAME:-airin}"

usage() {
  echo "usage: deployment/local-up.sh [up|down|logs|smoke|destroy --yes] [args]" >&2
}

command="${1:-up}"
if [[ $# -gt 0 ]]; then
  shift
fi

case "${command}" in
  up)
    exec "${ROOT}/scripts/docker-build-run.sh" "$@"
    ;;
  down)
    docker rm -f "${CONTAINER_NAME}" >/dev/null 2>&1 || true
    echo "Stopped ${CONTAINER_NAME}. The data volume is kept."
    ;;
  logs)
    exec docker logs -f "${CONTAINER_NAME}"
    ;;
  smoke)
    exec "${ROOT}/scripts/docker-smoke-anydoc.sh" "$@"
    ;;
  destroy)
    if [[ "${1:-}" != "--yes" ]]; then
      echo "destroy deletes the airin container, image and the airin-data and airin-config volumes," >&2
      echo "and removes every container that publishes port 4310. Run: deployment/local-up.sh destroy --yes" >&2
      exit 1
    fi
    exec "${ROOT}/scripts/docker-destroy.sh"
    ;;
  -h | --help | help)
    usage
    ;;
  *)
    usage
    exit 1
    ;;
esac
