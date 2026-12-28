#!/bin/sh
# Stops before a build could fill Docker's disk, which other projects share.
set -eu
needed_mb="${1:-1200}"
free_mb="$(docker run --rm --network none node:24-alpine df -Pm / | awk 'NR==2 {print $4}')"
if [ "$free_mb" -lt "$needed_mb" ]; then
  echo "Docker has only ${free_mb} MB free; ${needed_mb} MB is needed." >&2
  echo "Raise the limit in Docker Desktop: Settings > Resources > Disk usage limit." >&2
  exit 1
fi
echo "Docker has ${free_mb} MB free"
