"""Compare isolated wind frames. This is pixel evidence, not a hardware FPS test."""
import json
from pathlib import Path

import numpy as np
from PIL import Image

root = Path(__file__).resolve().parents[1]
a = np.asarray(Image.open(root / 'artifacts/scenery-wind-a.png').convert('RGB'), dtype=np.int16)
b = np.asarray(Image.open(root / 'artifacts/scenery-wind-b.png').convert('RGB'), dtype=np.int16)
assert a.shape == b.shape
delta = np.abs(a - b)
height, width, _ = a.shape
mask = np.zeros((height, width), dtype=bool)
# Canopy/field bands: exclude toolbar, pedals, car and central road.
mask[int(height * .16):int(height * .76), int(width * .02):int(width * .38)] = True
mask[int(height * .16):int(height * .74), int(width * .72):int(width * .98)] = True
changed = delta.max(axis=2) > 12
count = int((changed & mask).sum())
report = {
    'frames': ['artifacts/scenery-wind-a.png', 'artifacts/scenery-wind-b.png'],
    'size': [width, height],
    'maskedPixels': int(mask.sum()),
    'changedCanopyFieldPixels': count,
    'changedFraction': float((changed & mask).sum() / mask.sum()),
    'meanAbsoluteDifference': float(delta[mask].mean()),
    'method': 'Fixed camera/sky/physics; postprocessing disabled; only tree wind shader time advanced by two seconds.',
    'passed': count > 30,
}
(root / 'artifacts/scenery-wind-pixel-results.json').write_text(json.dumps(report, indent=2) + '\n')
heat = np.minimum(delta.astype(np.float32) * 6, 255).astype(np.uint8)
heat[~mask] = 0
Image.fromarray(heat).save(root / 'artifacts/scenery-wind-difference.png')
print(json.dumps(report, indent=2))
assert report['passed'], 'Tree wind must create visible pixel changes in the canopy/field bands.'
