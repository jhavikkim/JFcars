#!/usr/bin/env bash
set -euo pipefail
umask 077

: "${JFCARS_BACKUP_REMOTE:?Set the offsite rclone destination}"
: "${JFCARS_BACKUP_AGE_IDENTITY:?Set the path to the age private identity}"
[[ "$JFCARS_BACKUP_REMOTE" == *:?* ]] || { echo 'Use an offsite rclone remote.' >&2; exit 2; }
[[ -r "$JFCARS_BACKUP_AGE_IDENTITY" ]] || { echo 'Restore identity is unreadable.' >&2; exit 2; }
for tool in age rclone flock docker; do command -v "$tool" >/dev/null; done

cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
staging=${JFCARS_BACKUP_STAGING:-/var/backups/jfcars}
install -d -m 0700 -- "$staging"
exec 9>"$staging/.lock"
flock -n 9 || { echo 'Another JFcars backup or restore drill is running.' >&2; exit 1; }

objects=$(rclone lsf --files-only "$JFCARS_BACKUP_REMOTE")
latest=$(printf '%s\n' "$objects" |
  { grep -E '^jfcars-[0-9]{8}T[0-9]{6}Z\.tar\.gz\.age$' || true; } | LC_ALL=C sort | tail -n 1)
[[ -n "$latest" ]] || { echo 'No encrypted JFcars backups found.' >&2; exit 1; }
work=$(mktemp -d "$staging/.restore.XXXXXX")
project="jfcars-restore-$(date -u +%Y%m%d%H%M%S)-$$"
override="$work/compose.yaml"
cat >"$override" <<'YAML'
services:
  web:
    image: jfcars-web
YAML
compose=(docker compose -p "$project" -f compose.yaml -f "$override")
cleanup() {
  local status=$?
  "${compose[@]}" down --volumes --remove-orphans >/dev/null || status=1
  rm -rf -- "$work"
  exit "$status"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

rclone copyto "${JFCARS_BACKUP_REMOTE%/}/$latest" "$work/backup.age"
age --decrypt --identity "$JFCARS_BACKUP_AGE_IDENTITY" --output "$work/backup.tar.gz" "$work/backup.age"
tar -tzf "$work/backup.tar.gz" >"$work/contents"
grep -Eq '^state/v3/d1/.+\.sqlite$' "$work/contents"

"${compose[@]}" run --rm -T --no-deps --no-build --pull never --entrypoint tar web \
  -C /app/.wrangler -xzf - <"$work/backup.tar.gz"
# Inspect the archive's database before the app can initialize or migrate it.
"${compose[@]}" run --rm -T --no-deps --no-build --pull never --entrypoint node web \
  --experimental-sqlite /app/scripts/verify-jfcars-restore.mjs database

# Compose run keeps service ports unpublished unless --service-ports is used.
container=$("${compose[@]}" run -d --no-deps --no-build --pull never \
  -e RESEND_API_KEY= -e JFCARS_ADMIN_EMAILS= -e JFCARS_PUBLIC_URL=http://127.0.0.1:3000 web)
for attempt in {1..30}; do
  if docker exec "$container" node -e 'fetch("http://127.0.0.1:3000/api/health", {signal: AbortSignal.timeout(2000)}).then(r => { if (!r.ok) process.exitCode = 1 }).catch(() => { process.exitCode = 1 })'; then
    docker exec "$container" node --experimental-sqlite /app/scripts/verify-jfcars-restore.mjs media
    echo "Restore drill passed using $latest"
    exit 0
  fi
  sleep 2
done
echo 'The isolated restore did not pass its HTTP health check.' >&2
exit 1
