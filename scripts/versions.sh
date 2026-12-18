#!/usr/bin/env bash
# The version and the minimum CloudTAK version are each written in several places, because
# TAK Portal, the installer and the server read different ones. Fail if they differ.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

first() { sed -n "s/$1/\1/p" "$2" | sed -n 1p; }
bad=0
same() {
    if [ -z "$2" ] || [ "$2" != "$4" ]; then
        echo "ERROR: $1 is '$2' in package.json but '$4' in $3" >&2
        bad=1
    fi
}

v="$(first '^  "version": "\(.*\)".*' package.json)"
same version "$v" VERSION "$(cat VERSION)"
same version "$v" plugin/package.json "$(first '^  "version": "\(.*\)".*' plugin/package.json)"
same version "$v" CHANGELOG.md "$(first '^## \([0-9.]*\).*' CHANGELOG.md)"
same version "$v" "server/bundle.ts (run: npm run build)" "$(first '^export const VERSION = "\([0-9.]*\)".*' server/bundle.ts)"

min="$(first '.*"minVersion": "\([0-9.]*\)".*' package.json)"
same "minimum CloudTAK" "$min" install.sh "$(first '^MIN_CLOUDTAK="\([0-9.]*\)".*' install.sh)"
same "minimum CloudTAK" "$min" README.md "$(first '^\*\*Minimum CloudTAK: v\([0-9.]*\)\*\*.*' README.md)"

[ "$bad" = 0 ] || exit 1
echo "SimTAK $v, CloudTAK v$min or newer"
