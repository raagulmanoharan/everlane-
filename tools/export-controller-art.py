"""Compress the original Blender renders and author a seamless vinyl texture.
Run after generate-controller-props.py. Requires Pillow and NumPy; no network.
"""
from pathlib import Path
from PIL import Image
import numpy as np
import json, hashlib

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public/assets/phone-controller'
OUT.mkdir(parents=True, exist_ok=True)
ARCHIVE = ROOT / 'assets/source/phone-controller/previous-ui'
ARCHIVE.mkdir(parents=True, exist_ok=True)
for name in ['brake', 'drive', 'horn']:
    source = ROOT / 'artifacts/phone-controller-art' / (name+'.png')
    with Image.open(source) as image:
        image.save(ARCHIVE / (name+'.webp'), quality=86, method=6)

# Periodic cellular grain with raised softly lit creases, at phone UI scale.
n = 256
rng = np.random.default_rng(413)
yy, xx = np.mgrid[:n, :n]
distance = np.full((n, n), np.inf)
for x, y in rng.uniform(0, n, (1100, 2)):
    dx, dy = abs(xx-x), abs(yy-y)
    distance = np.minimum(distance, np.minimum(dx,n-dx)**2 + np.minimum(dy,n-dy)**2)
height = np.minimum(np.sqrt(distance)/4, 1)
dx = np.roll(height,-1,axis=1)-np.roll(height,1,axis=1)
dy = np.roll(height,-1,axis=0)-np.roll(height,1,axis=0)
light = (dx-dy)*10 + height*5 + rng.normal(0,1.6,(n,n))
rgb = np.clip(np.array([29,33,28])[None,None,:]+light[:,:,None],0,255).astype(np.uint8)
vinyl = ROOT/'src/controller-vinyl.webp'
Image.fromarray(rgb).save(vinyl,quality=85,method=6)
files = []
files.append({'file':'controller-vinyl.webp','source':'src/controller-vinyl.webp','runtime':'Bundled in the controller stylesheet','bytes':vinyl.stat().st_size,'sha256':hashlib.sha256(vinyl.read_bytes()).hexdigest()})
(OUT/'provenance.json').write_text(json.dumps({
    'source':'Original seeded vinyl grain authored for Everwild.',
    'license':'Original project assets; no third-party model or texture license applies.',
    'reference':'ImageGen concept only; see assets/source/phone-controller/reference-prompt.txt.',
    'build':['tools/generate-controller-props.py','tools/export-controller-art.py'],
    'runtime':'Low-opacity grain on CSS thumb pads; no model renders or 3D engine.',
    'files':files,
    'archivedModels':'assets/source/phone-controller/',
},indent=2)+'\n')
print(json.dumps({'files':files,'totalBytes':sum(f['bytes'] for f in files)},indent=2))
