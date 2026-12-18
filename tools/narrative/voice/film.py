"""Encode two local review prints. No reference footage or player UI is loaded."""
import argparse
import json
import subprocess
from pathlib import Path
from PIL import Image

WORK = Path('artifacts/voiced')
PLATES = Path('artifacts/narrative/soundtake')
FPS = 24
# The intro study samples the game's actual camera on its own fixed clock.
# Sample the wipers and the ignition more densely than the locked compositions.
SPANS = [
    (120,240,6), (240,312,8), (312,384,6), (384,492,12), (492,576,24),
    (576,636,3), (636,676,2), (678,696,6), (696,768,6)
]
SHOTS = [0,120,240,312,384,576,636,696,768]


def frames():
    return [i for start,stop,step in SPANS for i in range(start,stop,step)]


def check(plates):
    for i in frames():
        stem = plates/f'a{i:03}'
        state = json.loads(stem.with_suffix('.json').read_text())
        assert not state['errors'] and not state['recoveries'], (i,state['errors'])
        assert abs(state['film']['time']-i/FPS)<.001
        assert SHOTS[state['film']['shot']-1] <= i < SHOTS[state['film']['shot']]
        assert stem.with_suffix('.jpg').exists()


def pictures(plates):
    # Blend only between nearby views of the same locked shot. Hold each
    # moving hand or wiper sample to avoid doubled edges on the glass.
    black = Image.new('RGB',(960,540),(1,2,3))
    source = frames()
    cache = {}
    def load(i):
        if i not in cache:
            with Image.open(plates/f'a{i:03}.jpg') as img:
                assert img.size == black.size
                cache[i] = img.convert('RGB')
        return cache[i]
    for shot,(start,end) in enumerate(zip(SHOTS,SHOTS[1:]),1):
        if shot==1:
            for _ in range(end): yield black
            continue
        samples = [i for i in source if start<=i<end]
        for n,i in enumerate(samples):
            j = samples[n+1] if n+1<len(samples) else end
            a = load(i)
            b = load(j) if j<end and shot not in (6,7) else a
            for k in range(i,j):
                im = a if a is b else Image.blend(a,b,(k-i)/(j-i))
                if k/FPS < 8.8:
                    # Recollection shade is normally supplied by the DOM.
                    x = max(0,min(1,(k/FPS-4.54)/(8.8-4.54)))
                    im = Image.blend(black,im,x*x*(3-2*x))
                yield im
            del cache[i]


def encode(name, destination, ride, plates):
    opening = name=='Opening'
    if opening:
        check(plates)
        source = ['-f','rawvideo','-pixel_format','rgb24','-video_size','960x540','-framerate','24','-i','pipe:0']
    else:
        source = ['-i',str(ride)]
    audio = WORK/('Opening-live.flac' if opening else name+'.flac')
    # Grade and camera remain those of the scene. The ASS is a text-only
    # transcript with timings verified against the shipped dialogue by review.py.
    # The ride's JPEG source is full range. libx264's web output uses TV levels.
    scale = '' if opening else 'scale=in_range=full:out_range=tv,'
    cmd = ['ffmpeg','-y','-v','error','-threads','2']+source+[
        '-i',str(audio),'-map','0:v','-map','1:a',
        '-vf',f'{scale}ass={WORK}/{name}.ass,format=yuv420p','-color_range','tv',
        '-c:v','libx264','-preset','veryfast','-threads','2','-crf','17','-g','48',
        '-c:a','aac','-b:a','160k','-ar','48000','-movflags','+faststart',
        '-metadata','title=Elsewhere | '+name,'-t',str(SHOTS[-1] / FPS) if opening else '104',str(destination)]
    if opening:
        with subprocess.Popen(cmd,stdin=subprocess.PIPE) as encoder:
            for image in pictures(plates):
                encoder.stdin.write(image.tobytes())
        if encoder.returncode: raise subprocess.CalledProcessError(encoder.returncode,cmd)
    else:
        subprocess.run(cmd,check=True)


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('action',choices=['schedule','Opening','Photographer'])
    p.add_argument('--output',type=Path)
    p.add_argument('--ride',type=Path,default=WORK/'ride-silent.mp4')
    p.add_argument('--plates',type=Path,default=PLATES)
    args=p.parse_args()
    if args.action=='schedule':
        for i in frames(): print(json.dumps([f'a{i:03}',{'at':i/FPS+.00008}]))
        print('exit')
    else:
        encode(args.action,args.output or WORK/(args.action+'.mp4'),args.ride,args.plates)
