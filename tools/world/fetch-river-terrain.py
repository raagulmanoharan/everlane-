"""Optional offline USGS acquisition; never runs in the browser or overwrites a release.
Requires numpy, pyproj and tifffile. --output must be a new directory outside public.
The committed source grids are pinned; a fresh service response needs review/rebake.
"""
import argparse, gzip, hashlib, json, pathlib, urllib.parse, urllib.request
import numpy as np
import pyproj
import tifffile

parser = argparse.ArgumentParser()
parser.add_argument('--output', required=True)
args = parser.parse_args()
project = pathlib.Path(__file__).resolve().parents[2]
out = pathlib.Path(args.output).resolve()
if out.exists() or out == project / 'public' or project / 'public' in out.parents:
    raise SystemExit('Use a new output directory outside public')
out.mkdir(parents=True)
rows = np.array(json.loads((project / 'docs/world/river-of-hills/source-data.json').read_text())['samples'])
lon = float(np.interp(1448, rows[:, 0], rows[:, 2]))
lat = float(np.interp(1448, rows[:, 0], rows[:, 3]))
projector = pyproj.Transformer.from_crs(4326, 32611, always_xy=True)
e, n = projector.transform(lon, lat)
service = 'https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer'
result = {'crs': 'EPSG:32611', 'rowOrder': 'north-to-south', 'units': 'metres', 'provider': 'USGS 3DEP', 'layers': []}
for name, size, step in [('regional', 12000, 32), ('local', 4000, 8)]:
    count = size // step + 1
    bbox = [e-size/2-step/2, n-size/2-step/2, e+size/2+step/2, n+size/2+step/2]
    params = {'f': 'json', 'bbox': ','.join(map(str, bbox)), 'bboxSR': 32611, 'imageSR': 32611,
              'size': f'{count},{count}', 'format': 'tiff', 'pixelType': 'F32', 'noData': -999999,
              'interpolation': 'RSP_BilinearInterpolation', 'renderingRule': json.dumps({'rasterFunction': 'None'})}
    url = service + '/exportImage?' + urllib.parse.urlencode(params)
    meta = json.load(urllib.request.urlopen(url, timeout=90))
    if 'href' not in meta:
        raise ValueError(meta)
    tiff = urllib.request.urlopen(meta['href'], timeout=90).read()
    tiff_path = out / (name + '.tif')
    tiff_path.write_bytes(tiff)
    data = tifffile.imread(tiff_path)
    extent = meta['extent']
    actual = [extent[k] for k in ['xmin', 'ymin', 'xmax', 'ymax']]
    if data.shape != (count, count) or not np.isfinite(data).all() or data.min() < -500 or max(abs(a-b) for a, b in zip(actual, bbox)) > .001:
        raise ValueError('USGS changed the requested grid or returned nodata')
    raw = data.astype('<f4').tobytes()
    filename = name + '.bin.gz'
    (out / filename).write_bytes(gzip.compress(raw, compresslevel=9, mtime=0))
    meta.update(sourceUrl=url, sourceSha256=hashlib.sha256(tiff).hexdigest(),
                anchor={'longitude': lon, 'latitude': lat, 'easting': e, 'northing': n},
                step=step, count=count, size=size, file=filename,
                rawSha256=hashlib.sha256(raw).hexdigest(), minimum=float(data.min()), maximum=float(data.max()))
    result['layers'].append(meta)
result['alignment'] = [[r[0], *projector.transform(r[2], r[3])] for r in rows]
(out / 'source.json').write_text(json.dumps(result, indent=2))
print('Pinned source grids written to', out, '— review before admitting into a candidate')
