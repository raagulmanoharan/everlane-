"""Display-pixel clipping/detail measurements; never retouches captured evidence."""
import json, pathlib, sys
import numpy as np
from PIL import Image

source=pathlib.Path(sys.argv[1])
report=json.loads(source.read_text())
regions={'whole_image':None,'lit_road':[365,450,480,700],
         'foreground_road':[760,590,1050,740],
         'lit_facade':[30,75,260,250],'shadow_facade':[900,80,1180,400],
         'sky_gap':[570,40,630,160]}
images={f['variant']:np.asarray(Image.open(f['file']).convert('RGB')) for f in report['frames']}
def pixels(a,box):
    if box is None:return a
    x0,y0,x1,y1=box
    return a[y0:y1,x0:x1]
def measure(a):
    rgb=a.astype(float)/255
    linear=np.where(rgb<=.04045,rgb/12.92,((rgb+.055)/1.055)**2.4)
    y=linear@np.array([.2126,.7152,.0722])
    return {'pixels':int(y.size),'all_channels_zero':int((a.max(-1)==0).sum()),
            'all_channels_at_most_2':int((a.max(-1)<=2).sum()),
            'all_channels_at_most_8':int((a.max(-1)<=8).sum()),
            'any_channel_at_least_254':int((a.max(-1)>=254).sum()),
            'all_channels_at_least_254':int((a.min(-1)>=254).sum()),
            'linear_Y_mean':float(y.mean()),'linear_Y_std':float(y.std()),
            'linear_Y_percentiles':dict(zip(['p01','p10','p50','p90','p99'],map(float,np.quantile(y,[.01,.1,.5,.9,.99]))))}
result={'kind':'Actual production grading-control display-pixel metrics',
        'automaticVisualPass':False,'hardwareFpsMeasured':False,
        'definition':'IEC sRGB decoded to linear Rec.709 display luminance after AgX; not scene radiance.',
        'nearBlackDefinition':'All three 8-bit channels <=2 (clipped/near-clipped), and <=8 (very dark); legitimate unlit objects can meet these thresholds.',
        'highlightDefinition':'Any channel >=254 (channel clipping) and all channels >=254 (white clipping).',
        'nativeContrast':report['nativeContrast'],'neutralContrast':1,
        'metadataLocked':report['metadataLocked'],'exactRestoredHash':report['exactRestoredHash'],
        'restoredPixelsIdentical':bool(np.array_equal(images['contrast-on'],images['contrast-restored'])),
        'regions':{}}
for name,box in regions.items():
    r={'rectangle':box,'frames':{v:measure(pixels(a,box)) for v,a in images.items()}}
    on=r['frames']['contrast-on'];off=r['frames']['contrast-neutral']
    r['on_minus_neutral']={k:on[k]-off[k] for k in ['all_channels_zero','all_channels_at_most_2','all_channels_at_most_8','any_channel_at_least_254','all_channels_at_least_254','linear_Y_mean','linear_Y_std']}
    result['regions'][name]=r
target=source.with_name('tone-metrics.json');target.write_text(json.dumps(result,indent=2)+'\n')
assert result['restoredPixelsIdentical']
print(json.dumps({'metrics':str(target),'restoredPixelsIdentical':True,'wholeImageDelta':result['regions']['whole_image']['on_minus_neutral']}))
