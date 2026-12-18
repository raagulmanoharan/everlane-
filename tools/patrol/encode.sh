#!/bin/bash
# Run after the Blender plates complete. Short frame sheets keep stepping in
# sync with the main game clock during slow frames, pauses, and QA playback.
set -eu
src=artifacts/archive
dst=public/assets/patrol
mkdir -p "$dst"
if [ "$#" -eq 0 ]; then set -- 1 2 3 4 5 6 7 11; fi
for shot in "$@"; do
  case "$shot" in
    1|3)
      if [ "$shot" = 1 ]; then n=20; grid=5x4; else n=12; grid=4x3; fi
      frames=("$src"/shot"$shot"-??.png)
      test "${#frames[@]}" = "$n"
      magick montage "${frames[@]}" -tile "$grid" -geometry +0+0 -strip -quality 84 "$src"/frame-"$shot".webp
      ;;
    *) magick "$src"/shot"$shot"-00.png -strip -quality 88 "$src"/frame-"$shot".webp;;
  esac
  cp "$src"/frame-"$shot".webp "$dst"/
done
