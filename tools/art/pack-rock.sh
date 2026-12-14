#!/bin/sh
# Run from the repository root. Supply a directory containing the three
# CC0 JPGs as face-nor_gl.jpg, face-disp.jpg and face-rough.jpg.
set -eu
src=${1:?Supply the directory of Rock Face 03 maps}
# One linear RGBA texture. Preserve scalar channel values through resize.
magick \( "$src/face-nor_gl.jpg" -channel RG -separate +channel \) \
  "$src/face-disp.jpg" "$src/face-rough.jpg" -channel RGBA -combine +channel \
  -resize 512x512 -strip -define webp:lossless=true public/assets/rock-face-pbr.webp
