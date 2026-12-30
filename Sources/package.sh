# Checks the project, then builds the page and the Mac app.
# Usage: package.sh [out-dir]     SKIP_CHECK=1 leaves the checks out
set -eo pipefail
cd "$(dirname "$0")"
DEST="${1:-../../outputs}"
[[ "${SKIP_CHECK:-}" == 1 ]] || bash check.sh || { echo "Not packaged: the checks failed. SKIP_CHECK=1 packages without them." >&2; exit 1; }
mkdir -p "$DEST"
node build.cjs "$DEST"
node sample.cjs "$DEST/Tripfoundation.treelive"
bash compile.sh
APP="$DEST/TreeLive.app"
mkdir -p "$APP/Contents/"{MacOS,Resources}
cp Info.plist "$APP/Contents/"
cp TreeLive "$APP/Contents/MacOS/"
cp tree.glsl optical.glsl creature.glsl creature-parts.glsl palm/palm.glsl palm/gate.glsl "$DEST/Tree-Live.html" "$APP/Contents/Resources/"
plutil -lint "$APP/Contents/Info.plist"
codesign --force --sign - "$APP"
codesign --verify --deep --strict "$APP"
"$APP/Contents/MacOS/TreeLive" --check
