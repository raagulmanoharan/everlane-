"""Mux an observed game with the capture timestamps intact.

Usage: python3 tools/narrative/v7-recording.py /tmp/parked /tmp/drive.mp4 [start [end]]
Bounds are elapsed wall seconds in the capture, never the game's saved clock.
This script cannot supply frames or sound that the machine failed to record.
"""
import argparse
from pathlib import Path
import subprocess
import tempfile

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('folder', type=Path)
parser.add_argument('output', type=Path)
parser.add_argument('start', type=float, nargs='?', default=0)
parser.add_argument('end', type=float, nargs='?', default=float('inf'))
parser.add_argument('--origin',type=float,help='recording start as UNIX seconds, if captured separately')
args = parser.parse_args()
folder=args.folder.resolve()
frames=[]
with (folder/'frames.log').open() as stream:
    for line in stream:
        name, token = line.strip().split(' ')
        timestamp = float(token)
        if not frames:
            first = args.origin if args.origin is not None else timestamp
        if not name.startswith('f') or not name.endswith('.jpg') or not name[1:-4].isdigit():
            raise ValueError('Invalid frame name')
        frames.append((name,max(0,timestamp-first)))
# A slow first presentation can leave a gap before the first available
# image. Hold that image back to the audio origin, without shifting later
# presentations or moving sound to compensate for missed visual frames.
frames[0]=(frames[0][0],0)
bounds = min(args.end,frames[-1][1])
assert 0 <= args.start < bounds
with tempfile.NamedTemporaryFile(mode='w', dir=folder,suffix='.ffconcat') as manifest:
    manifest.write('ffconcat version 1.0\n')
    count=0
    for (name,t),(_,until) in zip(frames,frames[1:]):
        dt = min(bounds,until) - max(args.start,t)
        if dt<=0:
            continue
        manifest.write(f'file {name}\nduration {dt:.6f}\n')
        count+=1
        if until>=bounds:
            manifest.write(f'file {name}\n')
            break
    manifest.flush()
    print('Capture',count,'samples',args.start,'to',round(bounds,3),'wall seconds',flush=True)
    # Variable frame rate preserves the holds between actual sampled frames.
    # The audio clock may jump when the encoder is starved. Use silence for
    # missing intervals, without shortening or stretching individual sounds.
    subprocess.run(['ffmpeg','-loglevel','error','-nostdin','-y',
        '-threads','1','-f','concat','-safe','1','-i',manifest.name,
        '-threads','1','-i',str(folder/'audio.webm'),
        '-af',f'aresample=async=1:first_pts=0:min_hard_comp=0.025,atrim=start={args.start}:end={bounds},asetpts=PTS-STARTPTS',
        '-c:v','libx264','-crf','21','-preset','fast','-threads','1','-pix_fmt','yuv420p',
        '-fps_mode','vfr','-c:a','aac','-b:a','64k','-movflags','+faststart',
        '-metadata','comment=Unaccelerated game. Native screencast holds between frames. Audio contains capture gaps.',
        '-t',str(bounds-args.start),str(args.output)],check=True)
