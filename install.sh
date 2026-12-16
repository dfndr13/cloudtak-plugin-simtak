#!/usr/bin/env bash
# Installs SimTAK into a CloudTAK checkout, or takes it out again. It only adds its own
# files and never changes one of CloudTAK's, so CloudTAK updates are not blocked.
#
#   ./install.sh ~/CloudTAK             install or update
#   ./install.sh ~/CloudTAK --remove    take it out
#
# Afterwards rebuild CloudTAK as usual: docker compose build api && docker compose up -d api
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
target=${1:-}; mode=${2:-}
die() { echo "SimTAK: $*" >&2; exit 1; }
[ -n "$target" ] && [ -f "$target/api/package.json" ] && [ -f "$target/app/plugin.ts" ] || die "usage: ./install.sh <CloudTAK folder> [--remove]"
case "$mode" in ''|--remove|--untested) ;; *) die "unknown option $mode" ;; esac

# CloudTAK leaves plugin folders out of its Docker build but lets single plugin files
# through, so the plugin is one small file that loads the folder beside it.
entry="$target/app/plugins/simtak.ts" web="$target/app/simtak" route="$target/api/stateless/routes/plugin-simtak.ts" lib="$target/api/stateless/lib/simtak"

if [ "$mode" = --remove ]; then
    rm -rf "$web" "$lib"; rm -f "$route" "$entry"
    echo "SimTAK removed. Rebuild CloudTAK to finish."
    exit 0
fi

field() { sed -n "s/.*\"$2\": *\"\([0-9.]*\)\".*/\1/p" "$1" | head -1; }
have=$(field "$target/api/package.json" version)
min=$(field "$here/package.json" minVersion); max=$(field "$here/package.json" maxTested)
[ -n "$have" ] || die "cannot read the CloudTAK version"
in_range() { [ "$(printf '%s\n' "$min" "$have" "$max" | sort -V | sed -n 2p)" = "$have" ]; }
if ! in_range; then
    [ "$mode" = --untested ] || die "tested with CloudTAK $min to $max, this is $have. Nothing was changed. (Test builds only: add --untested)"
    echo "SimTAK: CloudTAK $have is outside the tested range $min to $max" >&2
fi
[ -d "$target/api/stateless/routes" ] || die "this CloudTAK has no api/stateless/routes. Nothing was changed."

rm -rf "$web" "$lib"
mkdir -p "$web" "$lib"
cp -r "$here/plugin/." "$web/"
echo "export { default } from '../simtak/index.ts';" > "$entry"
cp "$here/server/plugin-simtak.ts" "$route"
cp "$here/server/exercises.ts" "$here/server/bundle.ts" "$here/server/airports.ts" "$here/server/tiles.ts" "$here/server/staging.ts" "$here/server/timeline.ts" "$lib/"
echo "SimTAK $(cat "$here/VERSION") installed in CloudTAK $have. Rebuild CloudTAK to finish."
