#!/usr/bin/env bash
# From the repository root, after stage.py.
set -euo pipefail
node tools/lowcloud/pack.mjs
g++ -std=c++17 -O3 -ffast-math -fopenmp tools/lowcloud/rain.cpp -o artifacts/lowcloud/rain
output=public/assets/ui/greywater-rain
OMP_NUM_THREADS=4 artifacts/lowcloud/rain < artifacts/lowcloud/exposure.raw | \
  ffmpeg -nostdin -loglevel error -y -f rawvideo -pixel_format rgb24 -video_size 1536x864 -framerate 24 -i - \
    -filter_complex "[0:v]split=2[a][b];[a]scale=1440:810:flags=lanczos,format=yuv420p[d];[b]scale=960:540:flags=lanczos,format=yuv420p[m]" \
    -map '[d]' -threads 2 -preset medium -c:v libx264 -crf 20 -g 48 -movflags +faststart -an "$output.mp4" \
    -map '[m]' -threads 2 -preset medium -c:v libx264 -crf 21 -g 48 -movflags +faststart -an "$output-mobile.mp4"
ffmpeg -nostdin -loglevel error -y -i "$output.mp4" -frames:v 1 -c:v libwebp -quality 87 "$output.webp"
ls -l "$output"*
