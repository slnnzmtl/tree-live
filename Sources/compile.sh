set -eo pipefail
cd "$(dirname "$0")"
clang++ -std=c++17 -fobjc-arc -fblocks -O2 -mmacosx-version-min=13.0 -framework Cocoa -framework WebKit -framework OpenGL -framework AVFoundation -framework CoreMedia -framework Accelerate -framework QuartzCore -lz main.mm -o TreeLive
