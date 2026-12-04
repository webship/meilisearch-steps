#!/usr/bin/env bash
# Remove the demo of a line (its container, its data, its files):   bash .github/scripts/remove-demo.sh <line> [--image]
set -uo pipefail
LINE="${1:-1.59.0}"
case "${LINE}" in 1.59.0|1.55.1) ;; *) echo "No line ${LINE}: the demo has 1.59.0 and 1.55.1." ; exit 1 ;; esac
ROOT="$(cd "$(dirname "$0")/../.." && pwd)" ; TAG="${LINE//./-}" ; NAME="meilisearch-steps-${TAG}"
IMAGE="$(docker inspect -f '{{.Config.Image}}' "${NAME}" 2> /dev/null)"
docker rm -f "${NAME}" > /dev/null 2>&1 ; docker volume rm "${NAME}-data" > /dev/null 2>&1
rm -rf "${ROOT}/demo-app/${TAG}"
[ "${2:-}" = --image ] && [ -n "${IMAGE}" ] && docker rmi "${IMAGE}" > /dev/null 2>&1
echo "The demo of Meilisearch ${LINE} is removed."
