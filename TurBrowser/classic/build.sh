#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
test -f .cache/scans/v11.pdf || python3 scans.py
python3 classic/ocr.py
python3 classic/central.py
python3 classic/volume.py
python3 classic/map.py
python3 classic/report.py
node verify.mjs
