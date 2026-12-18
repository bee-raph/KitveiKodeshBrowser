#!/bin/sh
# Private, offline staging database. Only the two collections used by the reader.
set -eu
cd "$(dirname "$0")/.."
mkdir -p .sefaria
archive=.sefaria/dump_small.tar.gz
generation=1797558557113787
expected=92af77ae570516b792d5e8c511eec488
if [ ! -f "$archive" ] || [ "$(wc -c < "$archive")" -lt 3001965580 ]; then
  curl --fail --show-error --location --retry 6 -C - "https://storage.googleapis.com/sefaria-mongo-backup/dump_small.tar.gz?generation=$generation" -o "$archive"
fi
if command -v md5 >/dev/null; then digest=$(md5 -q "$archive")
else digest=$(md5sum "$archive" | cut -d ' ' -f1)
fi
[ "$digest" = "$expected" ] || { echo 'Unexpected archive checksum' >&2; exit 1; }
container=shass-sefaria-mongo
if docker container inspect "$container" >/dev/null 2>&1; then
  [ "$(docker inspect -f '{{.HostConfig.NetworkMode}}' "$container")" = none ] || exit 1
  docker start "$container" >/dev/null
else
  docker run -d --name "$container" --network none -v shass-sefaria-data:/data/db \
    -v "$PWD/.sefaria:/import:ro" mongo:8.0 --bind_ip 127.0.0.1 --wiredTigerCacheSizeGB 1
fi
docker exec "$container" mongosh --quiet --eval 'db.runCommand({ping:1})'
# This snapshot can be reused without restoring over an existing database.
counts=$(docker exec "$container" mongosh sefaria --quiet --eval 'print(db.texts.estimatedDocumentCount(),db.links.estimatedDocumentCount())')
if [ "$counts" = "11788 5207093" ]; then
  echo 'Snapshot already restored'
  exit 0
fi
[ "$counts" = "0 0" ] || { echo 'Existing database differs from snapshot. Refusing to overwrite it.' >&2; exit 1; }
tar -xzf "$archive" -C .sefaria ./dump/sefaria/texts.bson ./dump/sefaria/links.bson
docker exec "$container" mongorestore --stopOnError --noIndexRestore --nsInclude=sefaria.texts --nsInclude=sefaria.links /import/dump
