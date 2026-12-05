#!/bin/sh
# Usage: sh infra/docker/backup.sh [--local] [--env-file PATH] OUTPUT.dump
# No cloud or provider call; never overwrites an existing archive.
set -eu
umask 077
GIGA_ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)
case "${1:-}" in --help|-h) echo 'Usage: backup.sh [--local] [--env-file PATH] OUTPUT.dump'; exit 0;; esac
# Resolve caller-relative archive/env paths before changing directory.
GIGA_CALLER=$PWD
. "$GIGA_ROOT/infra/docker/postgres/compose-command.sh"
giga_backup_arguments "$@"
case "$GIGA_ARCHIVE" in /*) ;; *) GIGA_ARCHIVE=$GIGA_CALLER/$GIGA_ARCHIVE;; esac
case "$GIGA_ENV_FILE" in /*) ;; *) GIGA_ENV_FILE=$GIGA_CALLER/$GIGA_ENV_FILE;; esac
cd "$GIGA_ROOT"
set -C
# Keep the dump under a private temporary name until pg_dump succeeds.
[ ! -e "$GIGA_ARCHIVE" ] && [ ! -L "$GIGA_ARCHIVE" ] || { echo 'Backup output already exists.' >&2; exit 1; }
status="$GIGA_ARCHIVE.status"
archive_temp=
status_temp=
cleanup() {
  [ -z "$archive_temp" ] || rm -f -- "$archive_temp"
  [ -z "$status_temp" ] || rm -f -- "$status_temp"
}
trap cleanup EXIT
trap 'exit 1' HUP INT TERM
printf 'pending\n' > "$status"
record_status() {
  status_temp=$(mktemp -- "$status.XXXXXX")
  printf '%s\n' "$1" >| "$status_temp"
  mv -fT -- "$status_temp" "$status"
  status_temp=
}
# The hard link publishes the completed dump atomically and fails if a file,
# link, or directory appeared at the final path during the dump.
if archive_temp=$(mktemp -- "$GIGA_ARCHIVE.partial.XXXXXX") &&
  giga_compose exec -T postgres sh -ceu '
  export PGPASSWORD="$DB_PASSWORD_ADMIN"
  exec pg_dump --host=127.0.0.1 --username=giga_admin --dbname=giga --no-password --format=custom --compress=6
' >| "$archive_temp" && [ -s "$archive_temp" ] && ln -T -- "$archive_temp" "$GIGA_ARCHIVE"; then
  record_status complete
  echo "PostgreSQL custom archive written: $GIGA_ARCHIVE"
  echo 'Archive includes private data; keep it outside Git and protect it as a secret.'
else
  record_status failed
  echo 'Backup failed before publication. Check PostgreSQL, archive storage, and the output path.' >&2
  exit 1
fi
