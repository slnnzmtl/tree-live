set -eo pipefail
node atlas.cjs
clang++ -O2 -std=c++17 -framework OpenGL check.cpp -o check
./check 640 | ffmpeg -v error -y -f rawvideo -s 640x360 -pix_fmt rgba -i - -vf 'vflip,scale=416:234,tile=3x4' -frames:v 1 -q:v 1 contact.jpg
