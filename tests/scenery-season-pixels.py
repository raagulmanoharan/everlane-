"""Check that seasonal shader changes are visible in the final game captures."""
import json
from pathlib import Path

import numpy as np
from PIL import Image

root = Path(__file__).resolve().parents[1]
frames = {name: np.asarray(Image.open(root / f'public/review/scenery-{name}.jpg').convert('RGB'), dtype=np.float32) for name in ['green', 'autumn', 'winter']}
green, autumn, winter = (frames[name] for name in ['green', 'autumn', 'winter'])
assert green.shape == autumn.shape == winter.shape
h, w, _ = green.shape
roi = np.zeros((h, w), dtype=bool)
roi[int(h * .06):int(h * .33), int(w * .24):int(w * .43)] = True
leaves = roi & (green[:, :, 1] > green[:, :, 0] + 6) & (green[:, :, 1] > green[:, :, 2] + 5)
assert int(leaves.sum()) > 100, 'The fixed canopy comparison must contain visible green leaves.'
green_rg = float((green[:, :, 0] - green[:, :, 1])[leaves].mean())
autumn_rg = float((autumn[:, :, 0] - autumn[:, :, 1])[leaves].mean())
field = (slice(int(h * .50), int(h * .70)), slice(int(w * .04), int(w * .24)))
green_field = float((green[field] @ np.array([.2126, .7152, .0722])).mean())
winter_field = float((winter[field] @ np.array([.2126, .7152, .0722])).mean())
report = {
    'canopyPixels': int(leaves.sum()),
    'summerMeanRedMinusGreen': green_rg,
    'autumnMeanRedMinusGreen': autumn_rg,
    'autumnWarmShift': autumn_rg - green_rg,
    'summerFieldLuminance': green_field,
    'winterFieldLuminance': winter_field,
    'snowLuminanceIncrease': winter_field - green_field,
    'passed': autumn_rg > green_rg + 5 and winter_field > green_field + 25,
    'method': 'Same location and camera; green-leaf pixels in a fixed oak canopy region, plus a clear roadside field region.',
}
(root / 'artifacts/scenery-season-pixel-results.json').write_text(json.dumps(report, indent=2) + '\n')
print(json.dumps(report, indent=2))
assert report['passed'], 'Autumn foliage warmth and winter ground snow must be visible in rendered pixels.'
