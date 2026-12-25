#!/bin/sh
# Baut die Liefer-ZIP ohne Oberordner: ./packen.sh <name>.zip [Vergleichsordner]
# Mit Vergleichsordner (entpackter letzter Stand) kommen nur neue und geänderte Dateien hinein.
set -e
cd "$(dirname "$0")"
rm -f "$1"
find . -type f ! -path './.git/*' ! -path '*/target/*' ! -path '*/node_modules/*' ! -path '*/__pycache__/*' ! -name '*.zip' | sort | while read -r f; do
  if [ -z "$2" ] || ! cmp -s "$f" "$2/$f"; then echo "${f#./}"; fi
done | zip -q -X "$1" -@
unzip -l "$1"
