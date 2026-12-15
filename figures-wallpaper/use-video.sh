#!/bin/bash
# Point the running wallpaper at a new file. The file is copied, not re-encoded.
#   ./use-video.sh /path/to/clip.mp4
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
SRC="${1:?usage: use-video.sh /path/to/video.mp4}"
mkdir -p "$ROOT/video"
# Versions made by make-smooth.sh belong to the previous clip.
rm -f "$ROOT"/video/loop@*.mp4
cp "$SRC" "$ROOT/video/loop.mp4.incoming"
mv -f "$ROOT/video/loop.mp4.incoming" "$ROOT/video/loop.mp4"
echo "wallpaper video is now $(basename "$SRC")"
