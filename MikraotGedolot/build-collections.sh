#!/bin/sh
set -eu
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
node extract-collections.mjs "$scratch"
python3 build-collections.py "$scratch"
