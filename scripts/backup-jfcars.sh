#!/usr/bin/env bash
set -euo pipefail

# A short service pause keeps D1 and R2 consistent.
if [[ $# != 1 || "$1" != /* ]]; then
  echo "Usage: bash scripts/backup-jfcars.sh /absolute/path/to/new-backup.tar.gz" >&2
  exit 2
fi
archive="$1"
[[ ! -e "$archive" ]] || { echo "Backup already exists." >&2; exit 2; }
umask 077
[[ "$(docker compose ps --status running --services web)" == 'web' ]] ||
  { echo "Start JFcars before taking a backup." >&2; exit 2; }

docker compose stop web
temp_archive=''
cleanup() {
  if [[ -n "$temp_archive" ]]; then rm -f -- "$temp_archive"; fi
  docker compose start web
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
temp_archive=$(mktemp "${archive}.part.XXXXXX")
docker compose run --rm -T --no-deps --entrypoint tar web -C /app/.wrangler -czf - state > "$temp_archive"
tar -tzf "$temp_archive" >/dev/null
ln -- "$temp_archive" "$archive"
echo "Backup saved to $archive"
