#!/bin/bash
# Reconstruct the review reel, never used as a texture or movie in the game.
set -eu
out=${1:-artifacts/patrol}
mkdir -p "$out"
cdroot=artifacts/patrol
audio=artifacts/narrative-audio
if [ -f "$audio/overnight-patrol.webm" ]; then
  ffmpeg -hide_banner -loglevel error -y -i "$audio/overnight-patrol.webm" -af 'asetpts=N/SR/TB,atrim=duration=30' -ar 48000 -ac 2 "$cdroot/opening.wav"
else
  echo "Run node tools/patrol/audio.cjs first." >&2
  exit 1
fi
ffmpeg -hide_banner -loglevel error -y -filter_complex_threads 1 \
  -threads 1 -framerate 24 -start_number 0 -i "$cdroot/projector/%04d.jpg" \
  -threads 1 -framerate 6 -start_number 84 -i "$cdroot/reel/f%04d.png" \
  -threads 1 -framerate 24 -start_number 528 -i "$cdroot/projector/%04d.jpg" \
  -threads 1 -framerate 6 -start_number 162 -i "$cdroot/reel/f%04d.png" \
  -i "$cdroot/opening.wav" -filter_complex \
  "[0:v]trim=end_frame=336,setpts=PTS-STARTPTS,setsar=1,scale=in_range=full:out_range=tv,format=yuv420p[a];
   [1:v]trim=end_frame=48,setpts=PTS-STARTPTS,fps=24,setsar=1,format=yuv420p[b];
   [2:v]trim=end_frame=120,setpts=PTS-STARTPTS,setsar=1,scale=in_range=full:out_range=tv,format=yuv420p[c];
   [3:v]trim=end_frame=18,setpts=PTS-STARTPTS,fps=24,setsar=1,format=yuv420p[d];
   [a][b][c][d]concat=n=4:v=1:a=0[v]" \
   -map "[v]" -map 4:a -t 30 -c:v libx264 -pix_fmt yuv420p -r 24 -threads 2 -crf 16 -preset fast \
   -c:a aac -b:a 192k -movflags +faststart -metadata title="Elsewhere · Night patrol" "$out/Elsewhere-30s.mp4"
if [ -f "$cdroot/reel/g0030.png" ]; then
  ffmpeg -hide_banner -loglevel error -y -threads 1 -framerate 6 -start_number 1 -i "$cdroot/reel/g%04d.png" \
    -vf 'fps=24,setsar=1' -frames:v 120 -c:v libx264 -pix_fmt yuv420p -threads 2 -crf 16 -preset fast \
    -movflags +faststart -metadata title="Elsewhere · Leaving Lantern Wharf" "$out/Elsewhere-Drive.mp4"
fi
for file in "$out"/*.mp4; do
  ffprobe -v error -show_entries stream=codec_name,width,height,duration,nb_frames -of compact "$file"
done
