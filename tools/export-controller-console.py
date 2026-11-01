"""Compress the actual Cycles renders for the phone; preserve source pixels.
Run after tools/render-controller-console.py. Requires Pillow.
"""
from pathlib import Path
from PIL import Image
import json, hashlib
ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/'assets/source/controller-console';OUT=ROOT/'public/assets/controller-console'
OUT.mkdir(parents=True,exist_ok=True)
files=[]
for mode in ['tilt','touch']:
    source=ROOT/'artifacts/controller-console'/f'{mode}.png'
    with Image.open(source) as image:
        path=OUT/f'{mode}.webp';image.save(path,quality=90,method=6)
    render=json.loads((SOURCE/f'{mode}-render.json').read_text())
    assert render['imageSha256']==hashlib.sha256(source.read_bytes()).hexdigest()
    files.append({'file':path.name,'bytes':path.stat().st_size,'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'cyclesRender':render})
assert sum(f['bytes'] for f in files)<1000000
report={
    'source':'Original Blender model; Cycles CPU renders. ImageGen provided the concept and rubber albedo.',
    'reference':'docs/art-direction/references/controller-console-led-concept.webp',
    'sourceFiles':'assets/source/controller-console/',
    'font':'DejaVu Sans Condensed Bold; license retained with the source model.',
    'runtime':'Static, mode-specific WebP backgrounds. No 3D engine or model download on the phone.',
    'files':files,
}
(OUT/'provenance.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps({'totalBytes':sum(f['bytes'] for f in files),'files':files},indent=2))
