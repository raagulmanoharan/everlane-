"""Compare the fixed diagnostic grove, not arbitrary gameplay or hardware speed."""
import json
import sys
from pathlib import Path
import numpy as np
from PIL import Image

root = Path(sys.argv[1])
images = {name: np.asarray(Image.open(root / (name + '.png')).convert('RGB'), dtype=float)
          for name in ['regular', 'single', 'paired', 'meshlets', 'gust']}
assert all(im.shape == (540, 960, 3) for im in images.values()), 'Fixture framing changed'
report = {'scope': 'Fixed diagnostic upper crowns above the ground horizon; not full-scene perceptual or performance acceptance', 'comparisons': {}, 'passed': False}
for a, b in [('regular', 'single'), ('regular', 'paired'), ('paired', 'meshlets'), ('meshlets', 'gust')]:
    x, y = images[a], images[b]
    # This fixture has a constant background and its ground horizon is below 290.
    mx = np.max(np.abs(x[:290] - x[0, 0]), axis=2) > 8
    my = np.max(np.abs(y[:290] - y[0, 0]), axis=2) > 8
    assert mx.sum() > 1000 and my.sum() > 1000, 'Missing trees cannot pass a nonblack-ground check'
    iou = float((mx & my).sum() / (mx | my).sum())
    delta = np.abs(x - y)
    report['comparisons'][a + '-' + b] = {
        'meanAbsoluteChannelDifference': float(delta.mean()),
        'fractionPixelsDifferMoreThan8': float((delta.max(axis=2) > 8).mean()),
        'upperCrownSilhouetteIoU': iou, 'sourceCrownPixels': int(mx.sum()), 'candidateCrownPixels': int(my.sum())}
    if b == 'gust':
        assert iou < .98, 'The meshlet wind appears frozen'
    else:
        assert iou > .995, 'The conversion changed crown coverage'
        assert delta.mean() < 5, 'Large shading change needs review'
report['passed'] = True
(root / 'comparison.json').write_text(json.dumps(report, indent=2) + '\n')
print(json.dumps(report, indent=2))
