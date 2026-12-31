#!/bin/sh
# Creates .env with random secrets. Never replaces an existing one.
# Usage: setup.sh [env file] [web port] [mail port]
set -eu
file="${1:-$(dirname "$0")/../.env}"
web_port="${2:-3000}"
mail_port="${3:-8025}"
if [ -e "$file" ]; then echo "$file already exists, nothing changed"; exit 0; fi
umask 077
cat > "$file" <<EOF
# Adds the test mailbox. Not on the server.
COMPOSE_FILE=compose.yaml:compose.local.yaml
APP_ORIGIN=http://localhost:$web_port
WEB_PORT=$web_port
MAIL_PORT=$mail_port
OWNER_DB_PASSWORD=$(openssl rand -hex 24)
AUTH_DB_PASSWORD=$(openssl rand -hex 24)
APP_DB_PASSWORD=$(openssl rand -hex 24)
BETTER_AUTH_SECRET=$(openssl rand -hex 32)
CREDENTIALS_KEY=$(openssl rand -base64 32)

# Real emails. Fill in both lines, then run: docker compose up -d --wait
# Gmail needs an app password: https://myaccount.google.com/apppasswords
# Empty: emails go to the test mailbox at http://localhost:8025
SMTP_USER=''
SMTP_PASSWORD=''
# Only for other providers than Gmail:
# SMTP_HOST=
# SMTP_PORT=465
# MAIL_FROM=

# "Connect with us" on the landing page. Everyone can see these. Empty ones are not shown.
# Links must start with https://
CONTACT_EMAIL=''
CONTACT_GITHUB=''
CONTACT_LINKEDIN=''
CONTACT_FACEBOOK=''
EOF
echo "Created $file"
