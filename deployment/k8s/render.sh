#!/usr/bin/env bash
# Renders the Kubernetes manifests of one environment into a directory.
#   deployment/k8s/render.sh <stg|prd> <output dir>
#
# Values: deployment/k8s/<env>/k8s.env, overridden by variables already set in
# the environment (the deploy workflow sets IMAGE_TAG). Only the names listed
# in k8s.env plus IMAGE_TAG are substituted, so the Vault templates
# ({{ $k }}) stay untouched. Stops when a value is empty: nothing is guessed.
set -euo pipefail

ENV_NAME="${1:-}"
OUT="${2:-}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SRC="${ROOT}/deployment/k8s/${ENV_NAME}"
if [[ -z "${ENV_NAME}" || -z "${OUT}" || ! -f "${SRC}/k8s.env" ]]; then
  echo "Usage: deployment/k8s/render.sh <stg|prd> <output dir>" >&2
  exit 1
fi

names=(IMAGE_TAG)
while IFS= read -r line; do
  case "${line}" in '' | '#'*) continue ;; esac
  key="${line%%=*}"
  names+=("${key}")
  # A value already in the environment (workflow, shell) wins over the file.
  if [[ -z "${!key:-}" ]]; then
    export "${key}=${line#*=}"
  else
    export "${key?}"
  fi
done < "${SRC}/k8s.env"

missing=()
for key in "${names[@]}"; do
  [[ -n "${!key:-}" ]] || missing+=("${key}")
done
if [[ ${#missing[@]} -gt 0 ]]; then
  echo "Empty values for ${ENV_NAME} (set them in deployment/k8s/${ENV_NAME}/k8s.env or the environment):" >&2
  printf '  %s\n' "${missing[@]}" >&2
  exit 1
fi

# shellcheck disable=SC2016 # literal ${NAME} list for envsubst
shell_format="$(printf '${%s} ' "${names[@]}")"
mkdir -p "${OUT}"
for file in "${SRC}"/*.yaml; do
  rel="${file#"${SRC}"/}"
  envsubst "${shell_format}" < "${file}" > "${OUT}/${rel}"
  if unresolved="$(grep -vE '^[[:space:]]*#' "${OUT}/${rel}" | grep -oE '\$\{[A-Za-z_][A-Za-z0-9_]*\}' | sort -u)" && [[ -n "${unresolved}" ]]; then
    printf 'Unresolved placeholders in %s:\n%s\n' "${rel}" "${unresolved}" >&2
    exit 1
  fi
done

echo "Rendered ${ENV_NAME} manifests into ${OUT}"
