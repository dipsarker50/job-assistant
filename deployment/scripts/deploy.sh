#!/bin/sh
# Builds the portal on this computer and puts it on the server.
# Sends finished images and a few settings files, never source code or tests.
# Usage: deploy.sh [--with-latex | --no-build]
set -eu
cd "$(dirname "$0")/.."
settings=.env.server
[ -f "$settings" ] || { echo "Create $settings first, see .env.server.example" >&2; exit 1; }
value() { sed -n "s/^$1=//p" "$settings" | sed -E "s/^'(.*)'\$/\1/; s/^\"(.*)\"\$/\1/"; }
for name in SERVER_SSH SERVER_KEY SERVER_DIR APP_ORIGIN SMTP_USER SMTP_PASSWORD; do
  [ -n "$(value $name)" ] || { echo "$name is empty in $settings" >&2; exit 1; }
done
dir="$(value SERVER_DIR)"
key="$(value SERVER_KEY)"
target="$(value SERVER_SSH)"
server() { ssh -i "$key" -o BatchMode=yes -o ConnectTimeout=15 -o StrictHostKeyChecking=accept-new "$target" "$@"; }

if [ "${1:-}" != --no-build ]; then
  ./scripts/check-space.sh
  # One at a time: building together needs much more disk and memory.
  for part in backend frontend; do docker compose build --quiet "$part"; done
  # Rarely changes and takes about 10 minutes, so only when asked for.
  if [ "${1:-}" = --with-latex ]; then docker compose build --quiet latex; fi
fi

server "umask 077; mkdir -p '$dir/sent'"
[ "$(server uname -m)" = "$(docker image inspect -f '{{.Architecture}}' job-portal-backend | sed 's/arm64/aarch64/; s/amd64/x86_64/')" ] ||
  { echo "The server has another processor type than the images." >&2; exit 1; }

for part in backend frontend latex; do
  id="$(docker image inspect -f '{{.Id}}' "job-portal-$part")"
  if [ "$(server "cat '$dir/sent/$part' 2>/dev/null || true")" = "$id" ]; then
    echo "$part: no change"
    continue
  fi
  echo "$part: sending"
  server "sudo -n docker tag job-portal-$part:latest job-portal-$part:previous 2>/dev/null || true"
  docker save "job-portal-$part:latest" | gzip -1 | server "gunzip | sudo -n docker load --quiet"
  server "echo '$id' > '$dir/sent/$part'"
done

COPYFILE_DISABLE=1 tar --no-xattrs -cf - compose.yaml caddy postgres server | server "tar -xf - -C '$dir'"
grep -vE '^SERVER_' "$settings" | server "umask 077; cat > '$dir/.env.new' && mv '$dir/.env.new' '$dir/.env'"

server "sh -s" <<REMOTE
set -eu
cd '$dir'
if sudo -n docker inspect job-portal-postgres-1 >/dev/null 2>&1; then ./server/backup.sh; fi
sudo -n docker compose up -d --no-build --wait --quiet-pull
sudo -n docker compose ps --format '{{.Name}} {{.Status}}'
REMOTE
echo "Ready: $(value APP_ORIGIN)"
