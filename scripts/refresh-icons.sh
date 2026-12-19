#!/usr/bin/env bash
# Refresh the checked-in desktop icons from the two web icons on macOS.
set -euo pipefail
cd "$(dirname "$0")/.."
stage=$(mktemp -d)
for app in MikraotGedolot ShassBrowser; do
  src="$app/public/icon.svg"
  dest="$app/desktop"
  iconset="$stage/$app.iconset"
  mkdir -p "$iconset" "$dest"
  for size in 16 32 128 256 512; do
    rsvg-convert -w "$size" "$src" -o "$iconset/icon_${size}x${size}.png"
    rsvg-convert -w "$((2*size))" "$src" -o "$iconset/icon_${size}x${size}@2x.png"
  done
  iconutil -c icns "$iconset" -o "$dest/icon.icns"
  sizes=()
  for size in 16 20 24 32 40 48 64 96 128 256; do
    rsvg-convert -w "$size" "$src" -o "$stage/$size.png"
    sizes+=("$stage/$size.png")
  done
  magick "${sizes[@]}" "$dest/icon.ico"
done
