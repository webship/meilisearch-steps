#!/usr/bin/env bash
# The demo of this pack's own suite: the search engine's official image of a line, by its digest, capped at 512 MB, run
# by the image's own init, in development mode (its dashboard served; a public site runs in production mode), telemetry
# off, and its master key from the environment, never from a command line. It refuses to start without one.
#   MEILISEARCH_MASTER_KEY=… bash .github/scripts/build-demo.sh <line>     (1.59.0 or 1.55.1)
set -uo pipefail
LINE="${1:-1.59.0}"
case "${LINE}" in
  1.59.0) IMAGE='docker.io/getmeili/meilisearch@sha256:159db8c7967f7443f7f4b73fe0382e31cbdc27727641d9867d246c71685ad0e5' ; PORT=8750 ;;
  1.55.1) IMAGE='docker.io/getmeili/meilisearch@sha256:88f2a08eb9532cc54a60d8fd014a23bf5cfda33d0c01ecbbaca9b4b463e17466' ; PORT=8751 ;;
  *) echo "No line ${LINE}: the demo has 1.59.0 and 1.55.1." ; exit 1 ;;
esac
if [ "${#MEILISEARCH_MASTER_KEY}" -lt 16 ] ; then
  echo "Set MEILISEARCH_MASTER_KEY in the environment (16 characters or more): the demo never runs without a master key." ; exit 1
fi
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
TAG="${LINE//./-}" ; NAME="meilisearch-steps-${TAG}" ; DIR="${ROOT}/demo-app/${TAG}"
docker rm -f "${NAME}" > /dev/null 2>&1 ; docker volume rm "${NAME}-data" > /dev/null 2>&1
rm -rf "${DIR}" ; mkdir -p "${DIR}" ; chmod 700 "${DIR}"
( umask 077 ; printf 'MEILI_MASTER_KEY=%s\nMEILI_ENV=development\nMEILI_NO_ANALYTICS=true\n' "${MEILISEARCH_MASTER_KEY}" > "${DIR}/env" )
docker pull -q "${IMAGE}" > /dev/null || exit 1
docker run -d --name "${NAME}" --memory 512m --memory-swap 512m -p "127.0.0.1:${PORT}:7700" --env-file "${DIR}/env" \
  -v "${NAME}-data:/meili_data" "${IMAGE}" > /dev/null || exit 1
for i in $(seq 1 60) ; do
  if [ "$(curl -fs "http://127.0.0.1:${PORT}/health" 2> /dev/null)" = '{"status":"available"}' ] ; then
    echo "The demo of Meilisearch ${LINE} is up at http://127.0.0.1:${PORT}." ; exit 0
  fi
  sleep 1
done
echo "The demo of Meilisearch ${LINE} did not answer." ; docker logs --tail 40 "${NAME}" ; exit 1
