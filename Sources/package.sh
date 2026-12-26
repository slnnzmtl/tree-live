set -eo pipefail
cd "$(dirname "$0")"
DEST="${1:-../../outputs}"
mkdir -p "$DEST"
node build.cjs "$DEST"
bash compile.sh
APP="$DEST/TreeLive.app"
mkdir -p "$APP/Contents/"{MacOS,Resources}
cp Info.plist "$APP/Contents/"
cp TreeLive "$APP/Contents/MacOS/"
cp tree.glsl "$DEST/Tree-Live.html" "$APP/Contents/Resources/"
plutil -lint "$APP/Contents/Info.plist"
codesign --force --sign - "$APP"
codesign --verify --deep --strict "$APP"
"$APP/Contents/MacOS/TreeLive" --check
