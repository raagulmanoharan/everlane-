#!/usr/bin/env bash
# Run after finish.py. The game streams just the muted picture up to the
# puddle. Only the screening copy bakes in titles, audio and WebGPU frames.
set -euo pipefail
edit=artifacts/print/edit
sounds=artifacts/narrative-audio/overnight-patrol.webm
make_list() {
  local file=$1 shot
  shift
  for shot in "$@"; do
    test -s "$edit/$shot.mp4" || { echo "Missing shot $shot" >&2; exit 1; }
    printf "file '%s.mp4'\n" "$shot"
  done > "$edit/$file.txt"
}
picture=(-threads 2 -f concat -i "$edit/game.txt")
x264=(-map 0:v -c:v libx264 -profile:v high -pix_fmt yuv420p -threads 2 -preset fast -r 24
      -colorspace bt709 -color_trc bt709 -color_primaries bt709 -movflags +faststart)
cmd=(ffmpeg -nostdin -loglevel error -y -filter_threads 1)
case "${1:-all}" in
  game|all)
    make_list game {01..11}
    "${cmd[@]}" "${picture[@]}" "${x264[@]}" -g 48 -crf 21 -maxrate 2600k -bufsize 4400k -an \
      public/assets/patrol/memory.mp4
    node tests/patrol-archive.mjs ;;
esac
case "${1:-all}" in
  review|all)
    make_list review {01..12}
    node tools/print/captions.mjs > "$edit/text.ass"
    "${cmd[@]}" -threads 2 -f concat -i "$edit/review.txt" -i "$sounds" \
      "${x264[@]}" -vf "ass=$edit/text.ass" -crf 17 -map 1:a \
      -af 'asetpts=N/SR/TB,atrim=duration=37,afade=t=out:st=36.78:d=0.22,volume=2.5' \
      -metadata title='Elsewhere · Night Patrol' -c:a aac -b:a 192k -t 37 \
      public/review/night-patrol/opening.mp4
    ffprobe -v error -show_entries stream=codec_name,width,height,duration,nb_frames -of compact public/review/night-patrol/opening.mp4 ;;
esac
