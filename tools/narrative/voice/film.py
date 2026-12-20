"""Encode two local review prints. No reference footage or player UI is loaded."""
import argparse
import json
import os
import subprocess
from pathlib import Path
from PIL import Image

WORK = Path(os.getenv('STUDY_DIR','artifacts/voiced'))
PLATES = Path('artifacts/narrative/soundtake')
STEMS = Path(__file__).with_name('stems.mjs')


def clock():
    return json.loads(subprocess.check_output(['node',str(STEMS),'clock']))


def check(plates, frames):
    for i,expected in enumerate(frames):
        stem = plates/f'a{i:03}'
        state = json.loads(stem.with_suffix('.json').read_text())
        film = state['film']
        assert not state['errors'] and not state['recoveries'], (i,state['errors'])
        assert film['active'] and abs(film['time']-expected['time'])<.001, i
        assert film['beat']==expected['beat'] and film.get('line')==expected.get('line'), i
        assert stem.with_suffix('.jpg').exists(), i


def pictures(plates, frames, size):
    # Each output frame has its own rendered plate. Only restore the opening
    # shade that sits in the DOM above the canvas when the game is running.
    shade = Image.new('RGB',size,(1,2,3))
    for i,frame in enumerate(frames):
        with Image.open(plates/f'a{i:03}.jpg') as img:
            assert img.size==size, (i,img.size,size)
            rgb=img.convert('RGB')
        yield Image.blend(rgb,shade,frame['shade']) if frame['shade'] else rgb


def encode(name, destination, ride, plates):
    opening = name=='Opening'
    if opening:
        schedule = clock()
        frames, fps = schedule['frames'], schedule['fps']
        check(plates, frames)
        with Image.open(plates/'a000.jpg') as first:
            size = first.size
        source = ['-f','rawvideo','-pixel_format','rgb24','-video_size',f'{size[0]}x{size[1]}',
                  '-framerate',str(fps),'-i','pipe:0']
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
        '-metadata','title=Elsewhere | '+name,'-t',str(len(frames) / fps) if opening else '104',str(destination)]
    if opening:
        with subprocess.Popen(cmd,stdin=subprocess.PIPE) as encoder:
            for image in pictures(plates, frames, size):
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
        for i,frame in enumerate(clock()['frames']):
            print(json.dumps([f'a{i:03}',{'at':frame['time']}]))
        print('exit')
    else:
        encode(args.action,args.output or WORK/(args.action+'.mp4'),args.ride,args.plates)
