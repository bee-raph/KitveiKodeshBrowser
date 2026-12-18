#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p .desktop-cache
if [[ ! -s .desktop-cache/index.bson ]]; then
  tar -xOf .sefaria/dump_small.tar.gz ./dump/sefaria/index.bson >.desktop-cache/index.bson.tmp
  mv .desktop-cache/index.bson.tmp .desktop-cache/index.bson
fi
if [[ ! -s .desktop-cache/sefaria-index.json ]]; then
  curl -fsSL https://www.sefaria.org/api/index/ -o .desktop-cache/sefaria-index.json
fi
python3 scripts/margin_scans.py
python3 scripts/scan_markers.py
python3 scripts/margin_texts.py
python3 scripts/margin_export.py
