#!/bin/bash
# Generate private scan artifacts and a compact public plan from local PDFs.
set -euo pipefail
cd "$(dirname "$0")/.."
dir=comparison/results/raw/full
mkdir -p "$dir"
root=${1:?Supply the local PDF volume folder}
workers=5
pids=()
for ((i=0;i<workers;i++)); do
  AUDIT_SHARD=$i AUDIT_WORKERS=$workers node comparison/baseline.mjs > "$dir/b$i.jsonl" &
  pids+=("$!")
done
for pid in "${pids[@]}"; do wait "$pid"; done
"${PYTHON:-python3}" utils/full_text.py "$root"
node comparison/compile-plans.mjs
