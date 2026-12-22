#!/bin/sh
# Saves one database backup a day and keeps the newest ones.
set -u
umask 077

KEEP="${BACKUP_KEEP:-7}"

# Stop right away on `docker compose stop`.
trap 'exit 0' TERM INT

while true; do
  file="/backups/ctfops-$(date +%F).dump"

  if [ ! -e "$file" ]; then
    if pg_dump --format=custom --file="$file.partial" && mv "$file.partial" "$file"; then
      echo "Saved $file"
      ls -1r /backups/ctfops-*.dump | tail -n "+$((KEEP + 1))" | while read -r old; do
        rm -f "$old" && echo "Deleted $old"
      done
    else
      rm -f "$file.partial"
      echo "Backup failed, trying again in an hour" >&2
    fi
  fi

  sleep 3600 &
  wait $!
done
