#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
cache=.desktop-cache
mkdir -p "$cache"
stage=$(mktemp -d "$cache/icon.XXXXXX")
iconset="$stage/ShassBrowser.iconset"
mkdir "$iconset"
for size in 16 32 128 256 512; do
  rsvg-convert -w "$size" desktop/icon.svg -o "$iconset/icon_${size}x${size}.png"
  rsvg-convert -w "$((2*size))" desktop/icon.svg -o "$iconset/icon_${size}x${size}@2x.png"
done
iconutil -c icns "$iconset" -o "$cache/ShassBrowser.icns"
