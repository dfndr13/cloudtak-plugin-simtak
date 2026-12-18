#!/usr/bin/env bash
# Installs SimTAK into a CloudTAK checkout, or takes it out again. It only adds its own
# files and never changes one of CloudTAK's, so CloudTAK updates are not blocked.
#
#   ./install.sh ~/CloudTAK             install or update
#   ./install.sh --remove ~/CloudTAK    take it out
#
# Afterwards rebuild CloudTAK as usual: docker compose build api && docker compose up -d api
# --no-build and --no-pull are accepted and change nothing: this never builds or pulls.
set -euo pipefail

MIN_CLOUDTAK="14.17.0"   # oldest CloudTAK this works with; keep equal to package.json and README.md

here=$(cd "$(dirname "$0")" && pwd)
die() { echo "ERROR: SimTAK: $*" >&2; exit 1; }

# The option may come before or after the folder (TAK Portal puts it first)
target='' mode=install
for arg in "$@"; do
    case "$arg" in
        --remove) mode=remove ;;
        --no-build|--no-pull) ;;
        --*) die "unknown option $arg. Nothing was changed." ;;
        *) [ -z "$target" ] || die "more than one folder given. Nothing was changed."; target=$arg ;;
    esac
done
[ -n "$target" ] && [ -f "$target/api/package.json" ] && [ -f "$target/app/plugin.ts" ] || die "usage: ./install.sh [--remove] <CloudTAK folder>. Nothing was changed."

# CloudTAK leaves plugin folders out of its Docker build but lets single plugin files
# through, so the plugin is one small file that loads the folder beside it. The "about"
# folder holds only a package.json: TAK Portal reads the installed version from it.
entry="$target/app/plugins/simtak.ts" about="$target/app/plugins/simtak" web="$target/app/simtak" route="$target/api/stateless/routes/plugin-simtak.ts" lib="$target/api/stateless/lib/simtak"

if [ "$mode" = remove ]; then
    rm -rf "$web" "$lib" "$about"; rm -f "$route" "$entry"
    echo "SimTAK removed. Rebuild CloudTAK to finish."
    exit 0
fi

have=$(sed -n 's/^[[:space:]]*"version": *"\([0-9][0-9.]*\).*/\1/p' "$target/api/package.json" | sed -n 1p)
[ -n "$have" ] || die "cannot read the CloudTAK version. Nothing was changed."
[ "$(printf '%s\n' "$MIN_CLOUDTAK" "$have" | sort -V | sed -n 1p)" = "$MIN_CLOUDTAK" ] || die "needs CloudTAK v$MIN_CLOUDTAK or newer, this is v$have. Nothing was changed."
[ -d "$target/api/stateless/routes" ] || die "this CloudTAK has no api/stateless/routes. Nothing was changed."

rm -rf "$web" "$lib" "$about"
mkdir -p "$web" "$lib" "$about"
cp -r "$here/plugin/." "$web/"
cp "$here/plugin/package.json" "$about/"
echo "export { default } from '../simtak/index.ts';" > "$entry"
cp "$here/server/plugin-simtak.ts" "$route"
for f in "$here"/server/*.ts; do [ "$(basename "$f")" = plugin-simtak.ts ] || cp "$f" "$lib/"; done
echo "SimTAK $(cat "$here/VERSION") installed in CloudTAK $have. Rebuild CloudTAK to finish."
