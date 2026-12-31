#!/bin/sh
# Runs on the server. Saves a private copy of the database and keeps 14 days.
set -eu
umask 077
folder="${BACKUP_DIR:-$HOME/backups/job-assistant}"
mkdir -p "$folder"
file="$folder/$(date -u +%Y-%m-%dT%H%M%SZ).dump"
trap 'rm -f "$file.part"' EXIT
sudo -n docker exec job-portal-postgres-1 pg_dump -U portal_owner -d portal -Fc > "$file.part"
# A copy that cannot be read is no backup.
sudo -n docker exec -i job-portal-postgres-1 pg_restore --list < "$file.part" > /dev/null
mv "$file.part" "$file"
find "$folder" -name '*.dump' -mtime +14 -delete
echo "Saved $file"
