#!/bin/sh
# Starts a separate, temporary copy of the whole system, tests it, removes it.
# Your real data is never touched.
set -eu
cd "$(dirname "$0")/.."
work="$(mktemp -d)"
env_file="$work/env"
./scripts/setup.sh "$env_file" 3100 8125 >/dev/null
export COMPOSE_PROJECT_NAME=job-portal-test
compose() { docker compose -f compose.yaml -f compose.local.yaml -f test/compose.test.yaml --env-file "$env_file" "$@"; }
cleanup() { compose down -v --rmi local --remove-orphans >/dev/null 2>&1 || true; rm -r "$work"; }
trap cleanup EXIT
./scripts/check-space.sh
# One at a time: building together needs much more disk and memory.
compose build --quiet backend
compose build --quiet frontend
compose build --quiet latex
compose up -d --wait --quiet-pull || { compose logs --tail 40; exit 1; }
cd ../backend
export TEST_ORIGIN=http://localhost:3100 TEST_MAIL=http://localhost:8125 TEST_ENV_FILE="$env_file"
sleep 3
if [ "$(docker inspect -f '{{.RestartCount}}' job-portal-test-worker-1)" != 0 ]; then
  echo "The worker does not start:"; compose logs --tail 20 worker; exit 1
fi
# Alone, because it tests the login limits that signing up in other tests resets.
pnpm exec vitest run test/foundation.test.ts
# CV tests never use the worker, so they can run beside the jobs tests, which restart it.
pnpm exec vitest run test/cvs.test.ts test/cv-files.test.ts & cvs=$!
failed=0
pnpm exec vitest run test/jobs.test.ts || failed=1
wait "$cvs" || failed=1
pnpm exec vitest run test/cv-search.test.ts || failed=1
pnpm exec vitest run test/documents.test.ts || failed=1
pnpm exec vitest run test/schedules.test.ts || failed=1
# The same images as on the server: behind nginx, without test parts.
(cd ../deployment && ./test/server-check.sh) || failed=1
# Optional extra check against the same copy, such as a browser walkthrough.
if [ -n "${ALSO_RUN:-}" ]; then sh -c "$ALSO_RUN" || failed=1; fi
exit "$failed"
