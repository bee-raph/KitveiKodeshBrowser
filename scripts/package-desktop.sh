#!/usr/bin/env bash
# Run on macOS. The Windows build is a portable Electron bundle.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p release
export COPYFILE_DISABLE=1
npm --prefix MikraotGedolot test
npm --prefix MikraotGedolot run package:mac
npm --prefix MikraotGedolot run package:windows
npm --prefix ShassBrowser run package:mac:universal
npm --prefix ShassBrowser run package:windows

tmp=$(mktemp -d release/build.XXXXXX)
ditto -c -k --keepParent --norsrc MikraotGedolot/dist/MikraotGedolot-darwin-universal/MikraotGedolot.app "$tmp/MikraotGedolot-macOS-universal.zip"
(cd MikraotGedolot/dist && zip -q -r "../../$tmp/MikraotGedolot-Windows-x64.zip" MikraotGedolot-win32-x64 -x '*/.DS_Store')
cp ShassBrowser/dist/ShassBrowser-Electron-universal.zip "$tmp/ShassBrowser-macOS-universal.zip"
cp ShassBrowser/dist/ShassBrowser-Electron-win32-x64.zip "$tmp/ShassBrowser-Windows-x64.zip"
(
  cd "$tmp"
  for file in *.zip; do unzip -tq "$file"; done
  shasum -a 256 *.zip > SHA256SUMS.txt
  mv *.zip SHA256SUMS.txt ..
)
rmdir "$tmp"
