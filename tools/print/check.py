"""Decode both deliveries and check local cuts, repeats and reflection."""
from pathlib import Path
import subprocess as sp
import json
import hashlib

import cv2 as cv
import numpy as np

cv.setNumThreads(1)
cuts=[0,2,3.5,5,7,10,12,16,21,24,26,29,34,37]

def check(name,seconds):
    info=json.loads(sp.check_output(['ffprobe','-v','error','-show_streams','-of','json',name]))
    assert [i['codec_type'] for i in info['streams']]==(['video','audio'] if seconds==37 else ['video'])
    stream=info['streams'][0]
    assert stream['avg_frame_rate']=='24/1'
    assert (stream['width'],stream['height'])==(1280,720)
    assert all(float(i['duration'])==seconds for i in info['streams'])
    hashes=[]
    movie=cv.VideoCapture(str(name))
    changes=[]; last=None
    for i in range(24*seconds):
        ok,img=movie.read()
        assert ok, (i,name)
        hashes.append(hashlib.blake2s(img).digest())
        if i in (30*24,33*24+14):
            # Test for warmth at the reflected pane and its dark equivalent
            # on the building. Subtitles are clear of these rectangles.
            blue,_,red=cv.split(img.astype('int16'))
            glow=red-blue
            reflection=np.mean(glow[485:515,545:566])
            wall=np.mean(glow[358:389,545:566])
            print(name,i,'reflected and real pane, R-B',round(reflection,1),round(wall,1))
            assert wall<10 and (reflection>18 if i==720 else reflection<10)
        gray=cv.cvtColor(img,cv.COLOR_BGR2GRAY)
        if last is not None: changes.append(cv.absdiff(gray,last).mean())
        last=gray
    assert not movie.read()[0]
    movie.release()
    repeated=sum(a==b for a,b in zip(hashes,hashes[1:]))
    print(name,len(hashes),'frames',repeated,'adjacent duplicates',Path(name).stat().st_size,'bytes')
    for a,b in zip(cuts,cuts[1:]):
        if b>seconds: break
        arr=changes[int(24*a):int(24*b)-1]
        print(a,b,'luma difference P05/P50/P95',np.percentile(arr,[5,50,95]).round(3))
    assert repeated==0

check('public/assets/patrol/memory.mp4',34)
check('public/review/night-patrol/opening.mp4',37)
