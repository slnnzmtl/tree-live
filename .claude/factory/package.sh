#!/usr/bin/env bash
# Build, zip and check what a release offers: the Mac app and the HTML version.
# Usage: package.sh <version>     (from a clean worktree of what will be released)
# Leaves both, the app itself and commit.txt in output/release-<version>/ of the main checkout.
set -euo pipefail

VERSION="${1:?usage: package.sh <version>}"
fail() { echo "Not packaged: $*" >&2; exit 1; }
TREE="$(git rev-parse --show-toplevel)"
ROOT="$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")"
[[ "$TREE" != "$ROOT" ]] || fail "run this from a worktree, so that it packages a commit and not the user's folder."
cd "$TREE"
[[ -z "$(git status --porcelain)" ]] || fail "there are uncommitted changes."
[[ "$(plutil -extract CFBundleShortVersionString raw Sources/Info.plist)" == "$VERSION" ]] || fail "Sources/Info.plist is not at $VERSION."
[[ -f "$(git rev-parse --path-format=absolute --git-common-dir)/factory-tests/$(git rev-parse HEAD)" ]] || fail "check.mjs has not passed on this commit."
OUT="$ROOT/output/release-$VERSION"
[[ ! -e "$OUT" ]] || fail "$OUT already exists; look at it, and move it away if it is outdated."

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
SKIP_CHECK=1 bash Sources/package.sh "$WORK/built"  # this commit has passed them, see above
for PAGE in Tree-Live.html Palm-Live.html; do cmp "$WORK/built/$PAGE" "$PAGE" || fail "$PAGE is out of date."; done
ARCH="$(lipo -archs "$WORK/built/TreeLive.app/Contents/MacOS/TreeLive")"
ZIP="TreeLive-$VERSION-mac-${ARCH// /-}.zip"
ditto -c -k --sequesterRsrc --keepParent "$WORK/built/TreeLive.app" "$WORK/built/$ZIP"

# Check what people will download, not what was zipped.
ditto -x -k "$WORK/built/$ZIP" "$WORK/unzipped"
codesign --verify --deep --strict "$WORK/unzipped/TreeLive.app"
"$WORK/unzipped/TreeLive.app/Contents/MacOS/TreeLive" --check

git rev-parse HEAD > "$WORK/built/commit.txt"
mkdir -p "$(dirname "$OUT")"
mv "$WORK/built" "$OUT"
echo "Folder:  $OUT"
(cd "$OUT" && shasum -a 256 "$ZIP" Tree-Live.html Palm-Live.html)
echo "Commit:  $(cat "$OUT/commit.txt")"
