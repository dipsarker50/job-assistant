#!/bin/sh
# Starts a separate, temporary copy of the whole system, tests it, removes it.
# Your real data is never touched.
set -eu
cd "$(dirname "$0")/.."
work="$(mktemp -d)"
env_file="$work/env"
./scripts/setup.sh "$env_file" 3100 8125 >/dev/null
export COMPOSE_PROJECT_NAME=job-portal-test
compose() { docker compose -f compose.yaml -f test/compose.test.yaml --env-file "$env_file" "$@"; }
cleanup() { compose down -v --rmi local --remove-orphans >/dev/null 2>&1 || true; rm -r "$work"; }
trap cleanup EXIT
./scripts/check-space.sh
# One at a time: building together needs much more disk and memory.
compose build --quiet backend
compose build --quiet frontend
compose build --quiet latex
compose up -d --wait --quiet-pull || { compose logs --tail 40; exit 1; }
cd ../backend
TEST_ORIGIN=http://localhost:3100 TEST_MAIL=http://localhost:8125 TEST_ENV_FILE="$env_file" pnpm exec vitest run
