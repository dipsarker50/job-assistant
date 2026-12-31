#!/bin/sh
# Starts the portal as on the server, behind nginx and without test parts, and checks it.
# Uses the images that scripts/test.sh has built.
set -eu
cd "$(dirname "$0")/.."
work="$(mktemp -d)"
project=job-portal-server-check
name=jobassistant.dipsarker.dev
export COMPOSE_PROJECT_NAME=$project
unset COMPOSE_FILE
./scripts/setup.sh "$work/base" 3110 >/dev/null
grep -vE '^(COMPOSE_FILE|APP_ORIGIN|SMTP_|MAIL_)' "$work/base" > "$work/env"
cat >> "$work/env" <<EOF
APP_ORIGIN=https://$name
PULL_POLICY=never
TRUSTED_PROXIES='172.16.0.0/12 192.168.0.0/16 10.0.0.0/8'
SMTP_HOST=127.0.0.1
SMTP_PORT=1
SMTP_USER=nobody@example.com
SMTP_PASSWORD=none
EOF
compose() { docker compose -f compose.yaml --env-file "$work/env" "$@"; }
cleanup() {
  docker rm -f $project-nginx >/dev/null 2>&1 || true
  compose down -v --remove-orphans >/dev/null 2>&1 || true
  for part in backend frontend latex; do docker rmi "$project-$part" >/dev/null 2>&1 || true; done
  rm -r "$work"
}
trap cleanup EXIT
failed=0
check() { if [ "$2" = "$3" ]; then echo "ok   $1"; else echo "FAIL $1: expected $3, got $2"; failed=1; fi; }

for part in backend frontend latex; do docker tag "job-portal-test-$part" "$project-$part"; done
compose up -d --no-build --wait --quiet-pull >/dev/null 2>&1 || { compose logs --tail 30; exit 1; }

check "only the real parts run" "$(compose ps --services | sort | tr '\n' ' ')" "backend caddy frontend latex postgres worker "
for part in backend frontend latex; do
  found="$(docker run --rm --network none --entrypoint sh "$project-$part" -c \
    'find / \( -path /proc -o -path /sys -o -name node_modules \) -prune -o \( -name "*.spec.*" -o -name "*.test.ts" -o -name "fake-services*" \) -print 2>/dev/null' | wc -l | tr -d ' ')"
  check "no test files in the $part image" "$found" 0
done
refused="$(compose run --rm --no-deps -e SMTP_USER= backend 2>&1 || true)"
check "does not start without a real email account" "$(echo "$refused" | grep -c 'SMTP_USER: is needed')" 1
refused="$(compose run --rm --no-deps -e AI_TEST_URL=http://fake:1 backend 2>&1 || true)"
check "does not start with a test address" "$(echo "$refused" | grep -c 'AI_TEST_URL: is only for tests')" 1

mkdir -p "$work/live/$name"
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj "/CN=$name" \
  -keyout "$work/live/$name/privkey.pem" -out "$work/live/$name/fullchain.pem" 2>/dev/null
sed 's/127\.0\.0\.1:3010/host.docker.internal:3110/' server/nginx.conf > "$work/nginx.conf"
docker run -d --name $project-nginx -p 127.0.0.1:3180:80 -p 127.0.0.1:3143:443 \
  -v "$work/nginx.conf:/etc/nginx/conf.d/default.conf:ro" -v "$work/live:/etc/letsencrypt/live:ro" \
  nginx:1.24-alpine >/dev/null
sleep 2
site="https://$name:3143"
visit() { curl -sk -m 20 --resolve "$name:3143:127.0.0.1" -H "Host: $name" -H "Origin: https://$name" "$@"; }
status() { visit -o /dev/null -w '%{http_code}' "$@"; }
check "http leads to https" "$(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' -H "Host: $name" http://127.0.0.1:3180/login)" "301 https://$name/login"
check "landing page opens" "$(status "$site/")" 200
check "browsers stay on https" "$(visit -D - -o /dev/null "$site/" | grep -ci '^strict-transport-security')" 1

json='content-type: application/json'
account='{"name":"Check","email":"check@example.com","password":"server-check-pass-1"}'
check "sign-up works" "$(status -H "$json" -d "$account" "$site/api/auth/sign-up/email")" 200
compose exec -T postgres psql -q -U portal_owner -d portal -c 'update "user" set "emailVerified" = true'
visit -c "$work/cookies" -D "$work/headers" -o /dev/null -H "$json" -d "$account" "$site/api/auth/sign-in/email"
check "the login cookie is only for https" "$(grep -i '^set-cookie: __Secure-' "$work/headers" | grep -ci 'secure.*httponly\|httponly.*secure')" 1
cookie="$(grep -i '^set-cookie:' "$work/headers" | sed -E 's/^[^:]*: ([^;]*);.*/\1/' | paste -sd ';' -)"
check "a new logged-in person sees the setup guide" "$(visit -H "Cookie: $cookie" "$site/start" | grep -c 'Set up your account' | sed 's/^[1-9].*/yes/')" yes

try='{"email":"nobody@example.com","password":"wrong-password-1"}'
attempts() { # $1: address for each attempt, "changing" for a new one every time; rest: where
  from="$1"; shift
  for i in 1 2 3 4 5 6 7 8 9 10 11 12; do
    [ "$from" = changing ] && address="203.0.113.$i" || address="$from"
    last="$("$@" -H "$json" -H "X-Forwarded-For: $address" -d "$try")"
  done
  echo "$last"
}
direct() { curl -s -o /dev/null -w '%{http_code}' -H "Origin: https://$name" "$@" http://127.0.0.1:3110/api/auth/sign-in/email; }
through_nginx() { status "$@" "$site/api/auth/sign-in/email"; }
check "different visitors do not share a login limit" "$(attempts changing direct)" 401
check "one visitor reaches the login limit" "$(attempts 198.51.100.7 direct)" 429
check "a faked address does not avoid the limit" "$(attempts changing through_nginx)" 429
exit $failed
