"""Shape the immutable 64 m elevation grid in an *unsealed* candidate.
Use the matching road and water survey from bake-headland-map.mjs county.
The runtime still decodes the same terrain.bin and interpolates it once.
"""
from pathlib import Path
import json, sys, gzip, hashlib
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, gaussian_filter
from relief_surface import make_noise,smooth,work

root=Path(sys.argv[1]).resolve()
if Path('public').resolve() in root.parents or (root/'validated.json').exists():
    raise ValueError('Pass a new candidate directory')
origin=json.loads((root/'origin.json').read_text())
atlas=root/'atlas'
source=Path('public'+origin['assetRoot'])/'terrain.bin'
if hashlib.sha256(source.read_bytes()).hexdigest()!=origin['files']['terrain.bin']:
    raise ValueError('Source terrain mismatch')
manifest=json.loads(gzip.decompress((atlas/'manifest.json.gz').read_bytes()))
survey=json.loads((work/'county.json').read_text())
b=manifest['bounds']
step=manifest['terrainStep']
width=(b['maxX']-b['minX'])//step+1
height=(b['maxZ']-b['minZ'])//step+1
base=np.fromfile(source,dtype='<f4').reshape(height,width)
j,i=np.indices(base.shape,dtype='f')
x=i*step+b['minX']
z=j*step+b['minZ']

def clearance(lines):
    canvas=Image.new('L',(width,height),255)
    draw=ImageDraw.Draw(canvas)
    for line in lines:
        if len(line)>1:
            draw.line([(round(u*survey['step']/step),height-1-round(v*survey['step']/step)) for u,v in line],0)
    return distance_transform_edt(np.array(canvas)).astype('f')*step

# Protect the complete 4x4 Catmull-Rom stencil, grade runouts, branch
# approaches, service spurs and every authored foundation.
road=clearance(survey['lines'])
river=clearance(survey['streams'])
mask=smooth(236,710,road)*smooth(210,690,river)
for _,u,v in survey['pins']:
    mask*=smooth(355,810,np.hypot(x-b['minX']-u*50,z-b['maxZ']+v*50))
for d in manifest['districts']:
    if d['kind'] in ('city','village','desert'):
        mask*=smooth(.94,1.37,np.hypot((x-d['x'])/d['rx'],(z-d['z'])/d['rz']))
for l in manifest['lakes']:
    r=np.hypot((x-l['x'])/l['rx'],(z-l['z'])/l['rz'])
    mask*=smooth(1.14,1.52,r)
mask*=smooth(20,72,base)*smooth(490,275,base)
mask*=smooth(3700,4900,np.minimum.reduce([z-b['minZ'],b['maxZ']-z,b['maxX']-x]))
# Leave the measured Buzzards Peak terraces and the calibrated alpine passes.
mask*=smooth(9200,11400,np.hypot(x-18156,z+56869))
mask*=smooth(1150,1800,np.hypot(x-11528,z+6084))

noise=make_noise(base.shape,818271)
wind=noise(32)
bank=noise(14)
fine=noise(5)
# Broad strike follows the local glacial valleys, then fans into successively
# smaller tributaries. Leave wide, lower pastures between the watersheds.
U=x+wind*490+fine*61
V=z+bank*245+fine*48
spurs=np.zeros_like(base)
for cx,cz,rx,rz,strike,amp in [
    (-25800,-15900,12200,3700,.55,148),(-11900,-10300,11400,2950,.66,234),
    (-4000,-6700,6800,2800,.81,122),(10500,-10300,10800,4100,-.51,173),
    (21300,-14000,12300,2820,.55,227),(-18300,-27200,6400,3600,.1,124),
    (4050,-28900,14500,3550,.48,210),(14500,-25800,9100,2480,.68,157),
    (20600,-35600,11200,3670,.69,211),(-8800,-34400,10100,3950,-.32,143),
    (-21100,-41000,13600,3850,.7,226),(-7500,-45800,10600,2850,.69,176),
    (3300,-42600,8100,2120,.32,158),(-15000,-53900,7800,3900,-.21,152),
    (-20600,-60000,14700,3600,-.58,189),(1100,-62600,10500,3380,.52,133),
    (-7600,-64600,7600,2730,.28,117)]:
    u,v=U-cx,V-cz
    a,b1=np.cos(strike),np.sin(strike)
    elliptical=((u*a+v*b1)/rx)**2+((v*a-u*b1)/rz)**2
    spurs=np.maximum(spurs,amp*np.exp(-elliptical*1.37))
ravine=np.exp(-np.abs(bank+.28*fine)*3.8)
drainage=np.exp(-np.abs(fine+.24*noise(2.6))*3.4)
subsoil=39+wind*23+bank*19+fine*8
crest=spurs*(.86+.095*wind-.23*ravine-.09*drainage)
height=np.clip(gaussian_filter(subsoil+crest,1.3),-21,248)
# Bound side slope near a cutting, avoiding straight trenches around every road.
change=height*mask
result=(base+change).astype('<f4')
assert np.isfinite(result).all() and np.all(result[road<236]==base[road<236])
result.tofile(atlas/'terrain.bin')
print('Changed samples',np.sum(result!=base),'range',float(change.min()),float(change.max()))
