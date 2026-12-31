#!/bin/sh
# Lets the portal send real emails, for example through your Gmail account.
# It sends a test email first and changes nothing if that fails.
# Usage: setup-email.sh [env file]
set -eu
cd "$(dirname "$0")/.."
file="${1:-$PWD/.env}"
[ -f "$file" ] || { echo "Run scripts/setup.sh first"; exit 1; }
compose() { docker compose --env-file "$file" "$@"; }
[ -n "$(compose ps -q --status running backend)" ] || { echo "Start the portal first: docker compose up -d --wait"; exit 1; }

ask() {
  printf '%s' "$1" >&2
  read -r answer
  printf '%s' "${answer:-$2}"
}
echo "For Gmail, create an app password first: https://myaccount.google.com/apppasswords"
echo "Your normal Google password does not work here."
echo
SMTP_HOST="$(ask 'Mail server [smtp.gmail.com]: ' smtp.gmail.com)"
SMTP_PORT="$(ask 'Port [465]: ' 465)"
SMTP_USER="$(ask 'Your email address: ' '')"
printf 'App password (nothing appears while you paste): '
trap 'stty echo 2>/dev/null || true' EXIT
trap 'exit 1' INT TERM
stty -echo 2>/dev/null || true
read -r SMTP_PASSWORD
stty echo 2>/dev/null || true
echo
# Google shows the password in groups of four letters.
if [ "$SMTP_HOST" = smtp.gmail.com ]; then SMTP_PASSWORD="$(printf '%s' "$SMTP_PASSWORD" | tr -d '[:space:]')"; fi

case "$SMTP_USER" in *[!A-Za-z0-9@._%+-]* | *@*@* | @* | *@) bad=1 ;; *@*) bad= ;; *) bad=1 ;; esac
[ -z "$bad" ] || { echo "This is not an email address. Nothing was changed."; exit 1; }
case "$SMTP_HOST" in '' | *[!A-Za-z0-9.-]*) echo "This is not a mail server. Nothing was changed."; exit 1 ;; esac
case "$SMTP_PORT" in '' | *[!0-9]*) echo "The port must be a number. Nothing was changed."; exit 1 ;; esac
case "$SMTP_PASSWORD" in
  '') echo "The password is empty. Nothing was changed."; exit 1 ;;
  *\'*) echo "The password must not contain the character '. Nothing was changed."; exit 1 ;;
esac
MAIL_FROM="Job Assistant <$SMTP_USER>"
export SMTP_HOST SMTP_PORT SMTP_USER SMTP_PASSWORD MAIL_FROM

echo "Sending a test email to $SMTP_USER ..."
# Only the names are given here, so the password never appears in the list of running programs.
if ! compose exec -T -e SMTP_HOST -e SMTP_PORT -e SMTP_USER -e SMTP_PASSWORD -e MAIL_FROM backend node --input-type=module <<'JS'
import { createTransport } from "nodemailer";
const { SMTP_HOST: host, SMTP_PORT: port, SMTP_USER: user, SMTP_PASSWORD: pass, MAIL_FROM: from } = process.env;
const secure = Number(port) === 465;
const mail = createTransport({ host, port: Number(port), secure, requireTLS: !secure, auth: { user, pass }, connectionTimeout: 15_000 });
try {
  await mail.sendMail({ from, to: user, subject: "Job Assistant can send you emails", text: "This is a test. New jobs from your daily searches will arrive here." });
} catch (error) {
  const reasons = { EAUTH: "The mail server did not accept the address or the password.", EDNS: "The mail server was not found. Check its name and your internet connection." };
  console.error(reasons[error.code] ?? `The mail server could not be used (${error.code ?? "unknown problem"}). Check the name, the port and your internet connection.`);
  process.exit(1);
}
JS
then
  echo "Nothing was changed."
  exit 1
fi

umask 077
new="$(mktemp "$file.XXXXXX")"
grep -vE '^(SMTP_HOST|SMTP_PORT|SMTP_USER|SMTP_PASSWORD|MAIL_FROM)=' "$file" > "$new"
# Single quotes: Docker then takes every character as it is.
cat >> "$new" <<EOF
SMTP_HOST=$SMTP_HOST
SMTP_PORT=$SMTP_PORT
SMTP_USER=$SMTP_USER
SMTP_PASSWORD='$SMTP_PASSWORD'
MAIL_FROM='$MAIL_FROM'
EOF
mv "$new" "$file"
unset SMTP_HOST SMTP_PORT SMTP_USER SMTP_PASSWORD MAIL_FROM
compose up -d --no-deps --wait backend worker
echo
echo "Done. Look for the test email in your inbox, and in Spam too."
