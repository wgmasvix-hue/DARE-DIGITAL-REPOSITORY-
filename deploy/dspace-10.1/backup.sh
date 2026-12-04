#!/usr/bin/env bash
set -Eeuo pipefail
cd "$(dirname "$0")"
[[ -f .env ]] || { echo "Missing .env" >&2; exit 1; }
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
dest="${1:-./backups}"
mkdir -p "$dest"
chmod 700 "$dest"

# Database dump and assetstore are both essential. Solr can be rebuilt by reindexing.
docker compose exec -T dspacedb pg_dump -U dspace -d dspace --format=custom > "$dest/dspace-db-$stamp.dump"
docker compose exec -T dspace tar -C /dspace -czf - assetstore > "$dest/dspace-assetstore-$stamp.tar.gz"
chmod 600 "$dest"/*
sha256sum "$dest/dspace-db-$stamp.dump" "$dest/dspace-assetstore-$stamp.tar.gz" > "$dest/SHA256SUMS-$stamp"
echo "Backup written to $dest (copy it off-server and test restoration regularly)."
