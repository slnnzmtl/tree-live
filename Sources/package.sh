# Checks the project, then builds the page and the Mac app.
# Usage: package.sh [out-dir]     SKIP_CHECK=1 leaves the checks out
# TEST_NAME="Tree Live Something" makes an app of that name beside the installed one: its own settings and Syphon name, and it does not open .treelive files from the Finder
set -eo pipefail
cd "$(dirname "$0")"
DEST="${1:-../../outputs}"
[[ "${SKIP_CHECK:-}" == 1 ]] || bash check.sh || { echo "Not packaged: the checks failed. SKIP_CHECK=1 packages without them." >&2; exit 1; }
mkdir -p "$DEST"
node build.cjs "$DEST"
node sample.cjs "$DEST/Tripfoundation.treelive"
bash compile.sh
APP="$DEST/${TEST_NAME:-TreeLive}.app"
mkdir -p "$APP/Contents/"{MacOS,Resources}
cp Info.plist "$APP/Contents/"
if [[ -n "${TEST_NAME:-}" ]]; then
  P="$APP/Contents/Info.plist"
  plutil -replace CFBundleName -string "$TEST_NAME" "$P"
  plutil -replace CFBundleDisplayName -string "$TEST_NAME" "$P"
  plutil -replace CFBundleIdentifier -string "com.raptom.tripfoundation.treelive.test.$(tr -cd 'A-Za-z0-9' <<< "$TEST_NAME")" "$P"
  plutil -remove CFBundleDocumentTypes "$P"
  plutil -remove UTExportedTypeDeclarations "$P"
fi
cp TreeLive "$APP/Contents/MacOS/"
cp tree.glsl optical.glsl creature.glsl creature-parts.glsl palm/palm.glsl palm/gate.glsl objects/effects.glsl objects/tales.glsl objects/kits.glsl objects/nye.glsl "$DEST/Tree-Live.html" "$APP/Contents/Resources/"
plutil -lint "$APP/Contents/Info.plist"
codesign --force --sign - "$APP"
codesign --verify --deep --strict "$APP"
"$APP/Contents/MacOS/TreeLive" --check
