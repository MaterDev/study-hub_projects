# Figures wallpaper

A live desktop wallpaper for macOS: plays a looping clip behind the desktop icons on every screen, fades into a still where the motion settles, holds it, then starts again. Personal project, kept in this repo so it stays in one place with the other Study Hub work.

The full retrospective and project review live in Study Hub under **Review → Project studies → Figures Wallpaper** (`hub/sections/project-studies/`, module `figures-wallpaper`).

## Use

- `./install.sh` builds the player and sets it to start at login (launch agent `local.figures-wallpaper`).
- `./make-smooth.sh <clip.mp4>` is the normal way to add a video. It makes a version per screen refresh rate with RIFE (`video/loop@120.mp4`, `video/loop@75.mp4`) and installs them with the original as `video/loop.mp4`. The player reloads on its own.
- `./use-video.sh <clip.mp4>` puts a clip on as-is, with no smoothing.
- `video/still.jpg` is the still. The player finds the frame that matches it and fades there.

## Why it works this way

- Playback uses AVPlayer and AVPlayerLayer, the same pipeline as QuickTime. The Metal renderer in `archive/` measured perfect timing but looked no better.
- 24fps judders on this Mac's screens: the 75Hz panels can't divide 24, and the built-in ProMotion screen paces low frame rates unevenly on macOS 27. A version at each screen's own rate fixes both without touching display settings.
- AI clips twitch after they settle, so the fade goes at the first frame where the scene reaches the still's pose, not the closest frame.

## Not in git

Videos, the RIFE download (`tools/rife-download/`, fetch it again from https://github.com/nihui/rife-ncnn-vulkan/releases) and the built player. `tools/probe.swift` records the screens to check on-screen timing.
