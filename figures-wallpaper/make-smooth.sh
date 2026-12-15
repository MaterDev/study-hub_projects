#!/bin/bash
# Make refresh-matched versions of a clip and put them on the wallpaper.
#   ./make-smooth.sh /path/to/clip.mp4            # 120 and 75 (this Mac's screens)
#   ./make-smooth.sh /path/to/clip.mp4 120 75 60  # choose the refresh rates
#
# Why: 24fps judders on these screens. The 75Hz panels can't divide 24 evenly,
# and the built-in ProMotion screen paces low frame rates unevenly on macOS 27.
# RIFE (AI frame interpolation, runs locally on the GPU) makes a version with
# exactly one frame per refresh for each rate: video/loop@120.mp4, loop@75.mp4.
# The original is kept as video/loop.mp4 (still matching runs against it).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
SRC="${1:?usage: make-smooth.sh /path/to/clip.mp4 [hz ...]}"
shift
RATES=("$@")
[[ ${#RATES[@]} -eq 0 ]] && RATES=(120 75)
RIFE_DIR="$ROOT/tools/rife-download/rife-ncnn-vulkan-20221029-macos"
RIFE="$RIFE_DIR/rife-ncnn-vulkan"
MODEL="$RIFE_DIR/rife-v4.6"
[[ -x "$RIFE" ]] || { echo "RIFE not found at $RIFE"; exit 1; }

WORK="$(mktemp -d "${TMPDIR:-/tmp}/figures-smooth.XXXXXX")"
trap 'rm -rf "$WORK"' EXIT
mkdir -p "$WORK/in" "$ROOT/video"

DURATION="$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$SRC")"
echo "splitting $(basename "$SRC") (${DURATION}s) into frames"
ffmpeg -v error -i "$SRC" "$WORK/in/%08d.png"

for HZ in "${RATES[@]}"; do
  COUNT="$(python3 -c "print(round($DURATION * $HZ))")"
  echo "RIFE: ${COUNT} frames at ${HZ}fps"
  rm -rf "$WORK/out" && mkdir -p "$WORK/out"
  "$RIFE" -i "$WORK/in" -o "$WORK/out" -m "$MODEL" -n "$COUNT" -f %08d.png > /dev/null 2>&1
  ffmpeg -v error -y -framerate "$HZ" -i "$WORK/out/%08d.png" \
    -c:v libx264 -preset slow -crf 15 -pix_fmt yuv420p \
    -color_primaries bt709 -color_trc iec61966-2-1 -colorspace bt709 \
    -movflags +faststart "$WORK/loop@$HZ.mp4"
done

# Install: versions first, then the original (the player reloads on the last change).
for HZ in "${RATES[@]}"; do
  mv -f "$WORK/loop@$HZ.mp4" "$ROOT/video/loop@$HZ.mp4"
done
cp "$SRC" "$ROOT/video/loop.mp4.incoming"
mv -f "$ROOT/video/loop.mp4.incoming" "$ROOT/video/loop.mp4"
echo "wallpaper now plays $(basename "$SRC") at ${RATES[*]}fps to match each screen"
