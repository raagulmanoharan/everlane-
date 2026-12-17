"""Build the relief mesh, painted albedo and soft cloud wisps from the survey.
Python 3, NumPy, SciPy, Pillow. See docs/art-direction/navigation.
"""
from pathlib import Path
import json
import math
import sys
import numpy as np
from scipy.ndimage import zoom
from PIL import Image

work = Path("artifacts/map/terrain")
dest = Path("public/assets/relief")
dest.mkdir(parents=True, exist_ok=True)

def clamp(v):
    return np.clip(v,0,1)

def smooth(a,b,v):
    t = clamp((v-a)/(b-a))
    return t*t*(3-2*t)

def mix(a,b,t):
    return a+(b-a)*t

def resize(v,shape,order=1):
    return zoom(v, (shape[0]/v.shape[0],shape[1]/v.shape[1]),order=order,grid_mode=True,mode='reflect')

def make_noise(shape,seed):
    rng = np.random.default_rng(seed)
    def noise(size):
        if size <= 1:
            return rng.standard_normal(shape, dtype='f')
        grid = rng.standard_normal(tuple(max(3,round(v/size)) for v in shape),dtype='f')
        return resize(grid,shape,order=3 if size>3 else 1)
    return noise

def mist():
    noise=make_noise((768,1280),113)
    y,x = np.mgrid[-1:1:768j,-1:1:1280j]
    n = sum(noise(size)*(size/128)**.41 for size in [128,60,29,14,7,3,1])
    veil=smooth(1.22,.1,np.hypot(x,y)) * clamp((n+1.5)*.25)
    img=Image.new('RGBA',(1280,768),(203,213,215,0))
    img.putalpha(Image.fromarray(np.uint8(195*veil)))
    img.save(dest/'mist.webp',quality=85)


def finish(name):
    roof=name.endswith('-roof')
    spec=json.loads((work/(name.removesuffix('-roof')+'-scene.json')).read_text())
    src=Image.open(work/(name+('.png' if roof else '-unified.png'))).convert('RGBA' if roof else 'RGB')
    if name=='county':
        src.save(dest/'county.webp',quality=92,method=5)
        # The mesh continues into the far hills beyond the survey frame.
        # Keep only the registered, unprojected map for street-level zoom.
        paint=Image.open(work/'county-paint.png')
        paint.crop((0,0,paint.width,round(paint.width*400/384))).save(
            dest/'backcountry.webp',quality=88,method=4)
        return
    # Undo only the in-plane bearing and camera aspect before uploading.
    # Relief, roof silhouettes and visible façades are all from Cycles.
    a=spec['angle']
    c,s=math.cos(a),math.sin(a)
    extent=abs(c)+abs(s)
    w,h=src.size
    width=round(w/extent)
    dx,dy=w/(width*extent),h/(width*extent)
    coeff=(c*dx,-s*dx,w*.5-(c-s)*dx*width*.5,s*dy,c*dy,h*.5-(s+c)*dy*width*.5)
    tile=src.transform((width,width),Image.Transform.AFFINE,coeff,Image.Resampling.BICUBIC)
    if roof:
        tile.save(dest/(name+'.webp'),quality=94,method=5)
        return
    y,x=np.ogrid[-1:1:complex(width),-1:1:complex(width)]
    tile.putalpha(Image.fromarray(np.uint8(255*smooth(1,.70,np.maximum(abs(x),abs(y))))))
    tile.save(dest/(name+'.webp'),quality=94 if name=='meridian' else 89,method=4)

if __name__=='__main__':
    for target in sys.argv[1:]:
        if target=='mist':
            mist()
        elif target=='landmarks':
            Image.open(work/'landmarks.png').save(dest/'landmarks.webp',quality=94,method=5)
        else:
            finish(target)
