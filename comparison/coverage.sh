#!/bin/bash
# Compare every amud with the mapped local PDFs without starting the reader.
set -euo pipefail
cd "$(dirname "$0")/.."
dir=comparison/results/raw/coverage
mkdir -p "$dir"
node comparison/source-refs.mjs > "$dir/source-refs.json"
export AUDIT_WORKERS=${AUDIT_WORKERS:-4}
pids=()
for ((i=0; i<AUDIT_WORKERS; i++)); do
  AUDIT_SHARD=$i node scripts/measure-columns.mjs --audit > "$dir/rows-$i.jsonl" &
  pids+=("$!")
done
for pid in "${pids[@]}"; do wait "$pid"; done
for ((i=0; i<AUDIT_WORKERS; i++)); do cat "$dir/rows-$i.jsonl"; done > "$dir/rows.jsonl"
"${PYTHON:-python3}" comparison/scan-density.py < "$dir/rows.jsonl" > "$dir/ink.jsonl"
"${PYTHON:-python3}" comparison/check-coverage.py
"${PYTHON:-python3}" comparison/check-blocks.py
