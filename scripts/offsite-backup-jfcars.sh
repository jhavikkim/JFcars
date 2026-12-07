#!/usr/bin/env bash
set -euo pipefail
umask 077

: "${JFCARS_BACKUP_REMOTE:?Set an rclone destination such as jfcars-r2:private-bucket/production}"
: "${JFCARS_BACKUP_AGE_RECIPIENT:?Set the age public recipient}"
[[ "$JFCARS_BACKUP_REMOTE" == *:?* ]] || { echo 'Use an offsite rclone remote.' >&2; exit 2; }
for tool in age rclone flock; do command -v "$tool" >/dev/null; done

cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
staging=${JFCARS_BACKUP_STAGING:-/var/backups/jfcars}
install -d -m 0700 -- "$staging"
exec 9>"$staging/.lock"
flock -n 9 || { echo 'Another JFcars backup or restore drill is running.' >&2; exit 1; }

work=$(mktemp -d "$staging/.backup.XXXXXX")
trap 'rm -rf -- "$work"' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
name="jfcars-$(date -u +%Y%m%dT%H%M%SZ).tar.gz"
archive="$work/$name"

bash scripts/backup-jfcars.sh "$archive"
age --recipient "$JFCARS_BACKUP_AGE_RECIPIENT" --output "$archive.age" "$archive"
rm -f -- "$archive"
remote_object="${JFCARS_BACKUP_REMOTE%/}/$name.age"
rclone copyto --immutable "$archive.age" "$remote_object"
# Compare against the remote bytes after transfer, independently of ETags.
rclone cat "$remote_object" | cmp -s "$archive.age" -
echo "Verified encrypted offsite backup $name.age"
