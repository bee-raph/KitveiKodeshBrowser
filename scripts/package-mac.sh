#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
arch=${1:-arm64}
case "$arch" in
  arm64|universal) ;;
  *) echo "Expected arm64 or universal" >&2; exit 2 ;;
esac
npm test
bash scripts/icon-mac.sh
if [[ ! -d desktop/electron/node_modules/@electron/packager ]]; then
  npm --prefix desktop/electron ci --ignore-scripts
fi
npm --prefix desktop/electron run build -- "darwin-$arch"
app=dist/ShassBrowser-darwin-$arch/ShassBrowser.app
ditto -c -k --keepParent --norsrc "$app" dist/ShassBrowser-Electron-$arch.zip
du -sh "$app" dist/ShassBrowser-Electron-$arch.zip
