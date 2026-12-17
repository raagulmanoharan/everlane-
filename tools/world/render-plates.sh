#!/usr/bin/env bash
# After exporting the survey and site meshes, render the optional local views.
set -euo pipefail
for name in "$@"; do
  resolution=2
  samples=4
  options=()
  case "$name" in
    county) samples=7; options=(save) ;;
    meridian) resolution=3; samples=8; options=(save) ;;
    keeper) resolution=3 ;;
  esac
  python3 tools/world/atlas_surface.py "$name"
  blender -b -t 3 --python-exit-code 1 -P tools/world/atlas_blender.py -- "$name" "$resolution" "$samples" "${options[@]}"
  python3 tools/world/relief_surface.py "$name"
  if [[ "$name" == county ]]; then
    blender -b -t 3 --python-exit-code 1 -P tools/world/atlas_blender.py -- county 2 16 landmarks
    python3 tools/world/relief_surface.py landmarks
  elif [[ "$name" == meridian || "$name" == keeper ]]; then
    blender -b -t 3 --python-exit-code 1 -P tools/world/atlas_blender.py -- "$name" 4 24 landmarks
    python3 tools/world/relief_surface.py "$name-roof"
  fi
  echo "Packed $name"
done
