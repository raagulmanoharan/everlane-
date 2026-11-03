"""Temporal pixel evidence from the production grass comparison, not FPS."""
import json
from pathlib import Path
import numpy as np
from PIL import Image

root = Path(__file__).resolve().parents[1] / 'artifacts/grass-wind'
report = {}
for mode in ('before', 'after'):
    paths = sorted((root / mode).glob('*.png'))
    assert len(paths) == 192, 'Capture eight complete seconds at 24 Hz first'
    previous = None
    changes = []
    for path in paths:
        pixels = np.asarray(Image.open(path).convert('RGB'), dtype=np.float32)[240:, :]
        if previous is not None:
            changes.append(float(np.abs(pixels - previous).mean()))
        previous = pixels
    report[mode] = {'frames': len(paths), 'meanAdjacentPixelChange': float(np.mean(changes)),
                    'p95AdjacentPixelChange': float(np.percentile(changes, 95)),
                    'maxAdjacentPixelChange': max(changes)}
assert report['after']['meanAdjacentPixelChange'] > .01, 'Grass must visibly move'
assert report['after']['p95AdjacentPixelChange'] < report['before']['p95AdjacentPixelChange'] * .4, 'Rapid full-patch jumps must be removed'
report['note'] = 'Fixed camera, same assets/weather; RGB differences in the grass region. Complements transform-feedback continuity/root tests; not a frame-rate measurement.'
(root / 'pixel-motion.json').write_text(json.dumps(report, indent=2) + '\n')
print(json.dumps(report, indent=2))
