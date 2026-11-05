"""Analyze unretouched production control PNGs; never modify their pixels."""
from pathlib import Path
import csv, json, sys
import numpy as np
from PIL import Image
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

report_path = Path(sys.argv[1])
report = json.loads(report_path.read_text())
root = report_path.parent
geometry = json.loads((root / 'geometry-classification.json').read_text())
metrics = {'kind': 'Measured after-only production controls', 'hardwareFpsMeasured': False,
           'luminance': 'Rec.709 luminance of IEC sRGB-decoded display pixels after the unchanged tone map; not pre-tone-map scene radiance',
           'automaticVisualPass': False, 'views': []}

def load(file):
    rgb = np.asarray(Image.open(file).convert('RGB'), dtype=np.float64) / 255
    linear = np.where(rgb <= .04045, rgb / 12.92, ((rgb + .055) / 1.055) ** 2.4)
    return rgb, linear @ np.array([.2126, .7152, .0722])

def patch(y, x, row, radius=2):
    return y[max(0, row-radius):row+radius+1, max(0, x-radius):x+radius+1]

def locked(frame):
    s = frame['snapshot']
    return {'camera': {k: frame['camera'][k] for k in ['position', 'quaternion', 'projection']},
            'car': s['position'], 'quality': s['quality'],
            'weather': {k:s['weather'].get(k) for k in ['elapsed','solarElapsed','wetness','snowBlend','mist','fogDensity','daylight','wind']},
            'post': {k:s['post'].get(k) for k in ['exposure','contrast','grain','grainFrame','bloomStrength','saturation']},
            'lighting': s['lighting']}

for view in report['views']:
    evidence = next(v for v in geometry['views'] if v['id'] == view['id'])
    result = {'id': view['id'], 'metadataLocked': all(locked(f)==locked(view['frames'][0]) for f in view['frames']), 'images': [f['file'] for f in view['frames']]}
    if view['id'].startswith('01'):
        _, luminance = load(view['frames'][0]['file'])
        curves = []
        fig, axes = plt.subplots(len(evidence['transects']), 1, figsize=(11, 10), constrained_layout=True)
        for ax, line in zip(axes, evidence['transects']):
            rows = []
            for i, sample in enumerate(line['samples']):
                values = patch(luminance, sample['x'], sample['y'])
                rows.append({**sample, 'sample': i, 'linearDisplayY': float(np.mean(values)), 'minY': float(values.min()), 'maxY': float(values.max())})
            file = root / (view['id']+'-'+line['id']+'.csv')
            with file.open('w') as f:
                writer=csv.DictWriter(f, fieldnames=['sample','x','y','kind','node','cell','road','structure','surface','linearDisplayY','minY','maxY'],extrasaction='ignore')
                writer.writeheader(); writer.writerows(rows)
            values=np.array([r['linearDisplayY'] for r in rows]); valid=np.array([r['kind']=='projected-pavement' for r in rows])
            ax.plot(values, color='#667583', linewidth=1, label='all measured pixels')
            ax.plot(np.where(valid,values,np.nan), color='#167c90', linewidth=1.5, label='projected pavement; see occlusion limits')
            for i,r in enumerate(rows):
                if r['kind']=='vehicle-occluder':ax.axvspan(i-.5,i+.5,color='#a66042',alpha=.10)
            adjacent=valid[1:] & valid[:-1]
            curves.append({'id':line['id'],'from':line['from'],'to':line['to'],'csv':str(file),'vehicleSamples':int(sum(r['kind']=='vehicle-occluder' for r in rows)),
                           'pavementSamples':int(valid.sum()),'pavementMeanY':float(values[valid].mean()) if valid.any() else None,
                           'largestAdjacentPavementDeltaY':float(np.abs(np.diff(values))[adjacent].max()) if adjacent.any() else None,
                           'interpretation':'Orange bands are actual car body/glass ray hits and excluded from pavement falloff statistics. Pavement projection is not a full-scene visibility mask; inspect raw image for plants, walls and kerbs.'})
            ax.set_title(f"{line['id']}  {line['from']} → {line['to']}",fontsize=10);ax.set_ylabel('Linear display Y');ax.set_xlabel('Pixel distance along transect');ax.grid(alpha=.18)
        axes[0].legend(fontsize=8);fig.savefig(root/'01-luminance-transects.png',dpi=180);plt.close(fig)
        result['transects']=curves;result['profileChart']=str(root/'01-luminance-transects.png')
        result['exposure']=view['frames'][0]['snapshot']['post']['exposure']
    if view['id'].startswith('02'):
        on, off, restored=view['frames'];on_rgb,on_y=load(on['file']);off_rgb,off_y=load(off['file']);again,again_y=load(restored['file'])
        delta=on_y-off_y;absolute=np.abs(delta)
        result['repeatOn']={'exactPixelEquality':bool(np.array_equal(on_rgb,again)), 'maxLinearYDifference':float(np.abs(on_y-again_y).max())}
        result['difference']={'meanAbsoluteLinearY':float(absolute.mean()),'maxAbsoluteLinearY':float(absolute.max()),'pixelsAbove0_0005':int((absolute>.0005).sum()),'totalPixels':int(absolute.size)}
        samples=[]
        for s in evidence['grid']:
            values=patch(absolute,s['x'],s['y'],1)
            samples.append({**s,'meanAbsoluteLinearY':float(values.mean()),'maxAbsoluteLinearY':float(values.max())})
        result['projectedSurfaceGroups']={}
        for kind in ['projected-pavement','outside-projected-pavement','vehicle-occluder']:
            selected=[s for s in samples if s['kind']==kind]
            result['projectedSurfaceGroups'][kind]={'samples':len(selected),'changedSamplesAbove0_0005':sum(s['meanAbsoluteLinearY']>.0005 for s in selected),'maxAbsoluteLinearY':max((s['maxAbsoluteLinearY'] for s in selected),default=None)}
        (root/'02-ssr-surface-samples.json').write_text(json.dumps(samples,indent=2))
        result['ssrOnState']=on['snapshot']['post']['wetReflections'];result['ssrOffState']=off['snapshot']['post']['wetReflections']
        result['interpretation']='On/off demonstrates scene reflection contribution. Projected pavement classification distinguishes road layers but is not an actual GPU visibility mask. Differences outside projected pavement need inspection; do not label the eligibility gate passed solely from averages.'
    metrics['views'].append(result)
(root/'control-metrics.json').write_text(json.dumps(metrics,indent=2))
print(json.dumps({'metrics':str(root/'control-metrics.json'),'views':[v['id'] for v in metrics['views']]}))
