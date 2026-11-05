"""Read-only image metrics for completed actual-game controls.

The source PNGs are never rewritten. Differences are evidence of changed
pixels, not an automatic assertion of believable animation or visual quality.
"""
import hashlib
import json
import pathlib
import sys
import numpy as np
from PIL import Image, ImageFilter

root = pathlib.Path(__file__).resolve().parent.parent
directory = root / (sys.argv[1] if len(sys.argv) > 1 else 'artifacts/fidelity-execution-2026-11-04/captures/landmark-controls-final4')
report = json.loads((directory / 'landmark-evidence.json').read_text())
assert report['status'] == 'captured, visual review pending', report['status']
assert not report['errors'], report['errors']
images = {}
for shot in report['shots']:
    file = root / shot['file']
    assert hashlib.sha256(file.read_bytes()).hexdigest() == shot['sha256']
    images[shot['id']] = Image.open(file).convert('RGB')

result = {
    'buildProvenance': report.get('buildProvenance'),
    'method': 'Compare unmodified recorded PNGs. A radius-3 Gaussian is used only in CPU difference statistics to reduce single-pixel film-grain noise; no filtered image is saved or presented as gameplay.',
    'limitations': 'Pixel change alone cannot distinguish physical water movement, atmospheric movement and post-processing. Review the original frames. These sparse animation samples establish neither frame rate nor continuous driving performance.',
    'unchangedImageHashes': True, 'sequences': [], 'controls': []
}
for name in ['09-keeper-beam', '05-coastal-water']:
    shots = [s for s in report['shots'] if s.get('sequence') == name]
    if not shots:
        continue
    reference = shots[0]
    rows = []
    for a, b in zip(shots, shots[1:]):
        assert a['replay']['camera'] == b['replay']['camera']
        assert a['replay']['vehicle'] == b['replay']['vehicle']
        assert a['snapshot']['post']['exposure'] == b['snapshot']['post']['exposure']
        aa = np.asarray(images[a['id']], dtype=np.float32)
        bb = np.asarray(images[b['id']], dtype=np.float32)
        blurred_a = np.asarray(images[a['id']].filter(ImageFilter.GaussianBlur(3)), dtype=np.float32)
        blurred_b = np.asarray(images[b['id']].filter(ImageFilter.GaussianBlur(3)), dtype=np.float32)
        difference = np.abs(bb-aa)
        row = {'from': a['id'], 'to': b['id'], 'fromSeconds': a['offsetSeconds'], 'toSeconds': b['offsetSeconds'], 'rawMeanAbsoluteRgb8Difference': float(difference.mean()), 'blurredMeanAbsoluteRgb8Difference': float(np.abs(blurred_b-blurred_a).mean())}
        if name == '05-coastal-water':
            height, width = aa.shape[:2]
            x0, y0, w, h = [.05, .58, .37, .30]
            bounds = [int(x0*width), int(y0*height), int((x0+w)*width), int((y0+h)*height)]
            x0, y0, x1, y1 = bounds
            region = np.abs(blurred_b-blurred_a)[y0:y1, x0:x1]
            row['waterRegion'] = {'boundsPixels': bounds, 'meaning': 'Left foreground open water; verify against the actual frame, not sky/foliage motion.', 'blurredMeanAbsoluteRgb8Difference': float(region.mean()), 'blurredP99AbsoluteRgb8Difference': float(np.quantile(region, .99))}
        rows.append(row)
    result['sequences'].append({'id': name, 'frames': [s['id'] for s in shots], 'fixedPoseAndPostExposure': True, 'differences': rows})
for shot in report['shots']:
    if shot['kind'] not in ['after-only detail', 'matched original primary']:
        continue
    array = np.asarray(images[shot['id']], dtype=np.float32)
    luma = array @ np.array([.2126, .7152, .0722])
    result['controls'].append({'id': shot['id'], 'encodedLumaRgb8Percentiles': dict(zip(['p01', 'p50', 'p99'], np.quantile(luma, [.01, .5, .99]).tolist())), 'fractionBelowRgb8Value5': float(np.mean(luma < 5)), 'meaning': 'Descriptive frame brightness only; no automatic pass/fail.'})
(directory / 'pixel-review-metrics.json').write_text(json.dumps(result, indent=2)+'\n')
print(json.dumps({'sequences': len(result['sequences']), 'controls': len(result['controls']), 'file': str(directory / 'pixel-review-metrics.json')}))
