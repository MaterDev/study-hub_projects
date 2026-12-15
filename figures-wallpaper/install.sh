#!/bin/bash
# Build the wallpaper player and make it the one that runs at login.
#   ./install.sh
#   ./install.sh /path/to/clip.mp4
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$ROOT/video"
if [[ "${1:-}" != "" ]]; then
  cp "$1" "$ROOT/video/loop.mp4.incoming"
  mv -f "$ROOT/video/loop.mp4.incoming" "$ROOT/video/loop.mp4"
elif [[ ! -f "$ROOT/video/loop.mp4" ]]; then
  PREV="$HOME/Library/Application Support/FiguresWallpaper/loop.mp4"
  if [[ -f "$PREV" ]]; then
    cp "$PREV" "$ROOT/video/loop.mp4"
  fi
fi
swiftc -O -o "$ROOT/FiguresWallpaper" "$ROOT/FiguresWallpaper.swift"
PLIST="$HOME/Library/LaunchAgents/local.figures-wallpaper.plist"
cat > "$PLIST" << EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>Label</key>
	<string>local.figures-wallpaper</string>
	<key>ProgramArguments</key>
	<array>
		<string>$ROOT/FiguresWallpaper</string>
	</array>
	<key>RunAtLoad</key>
	<true/>
	<key>KeepAlive</key>
	<true/>
	<key>StandardOutPath</key>
	<string>$ROOT/player.log</string>
	<key>StandardErrorPath</key>
	<string>$ROOT/player.log</string>
</dict>
</plist>
EOF
: > "$ROOT/player.log"
UIDN="$(id -u)"
launchctl bootout "gui/$UIDN/local.figures-wallpaper" 2>/dev/null || true
sleep 0.4
if ! launchctl bootstrap "gui/$UIDN" "$PLIST"; then
  sleep 0.6
  launchctl bootstrap "gui/$UIDN" "$PLIST"
fi
echo "installed $ROOT"
