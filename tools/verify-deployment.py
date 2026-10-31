"""Verify that a public Vercel deployment serves this build and its new evidence."""
import concurrent.futures
import hashlib
import json
from pathlib import Path
import re
import sys
import urllib.request

base = (sys.argv[1] if len(sys.argv) > 1 else 'https://everwild-exploration.vercel.app').rstrip('/')
root = Path(__file__).resolve().parents[1]

def fetch(path):
    request = urllib.request.Request(base + '/' + path, headers={'User-Agent': 'Everwild-release-verification/1.0'})
    with urllib.request.urlopen(request, timeout=60) as response:
        return response.read()

local_html = (root / 'dist/index.html').read_bytes()
remote_html = fetch('')
assert remote_html == local_html, 'Production HTML does not match the current build'
built = re.findall(r'(?:src|href)="/(assets/[^"\s]+\.(?:js|css))"', local_html.decode())
assert len(built) >= 2, 'Missing bundled JS or CSS'
paths = built + [
    'assets/mere-county-atlas.png', 'assets/MERE-COUNTY-ATLAS.json',
    'review/discoveries.html', 'review/mere-county-plan.md', 'review/discovery-billboard.jpg',
    *['review/discovery-'+kind+'-'+view+'.jpg' for kind in ['survey_rest','late_table','return_box'] for view in ['context','detail']],
    'credits.html', 'liminal-notes.html', 'reference-study.html',
    'assets/liminal-posters.jpg',
    'assets/polyhaven-painted-bench.glb','assets/POLYHAVEN-PROPS-LICENSE.txt',
    *['review/place-'+n+'.jpg' for n in ['village','viewpoint','farmland']],
    'review/canopy-fix.jpg',
    *['review/compound-'+name+'.jpg' for name in ['day','fog-mobile','fog-desktop']],
    *['review/places-'+name+'-new.jpg' for name in ['diner','fuel','arcade','bowling','tower','billboard','flyover']],
    *['review/'+name+'.jpg' for name in ['terrain-grass','terrain-mountain','mobile-rain-driving','mobile-rain-optimized','mobile-road-optimized','slow-roads-spring-detail','slow-roads-autumn-detail','lighting-no-ao','liminal-tunnel','liminal-playground','liminal-playground-graded','liminal-outdoors-concept']],
    'review/wide-road.jpg',
    'assets/botanical-oak-a.glb','assets/botanical-oak-b.glb','assets/botanical-pine.glb','assets/BOTANICAL-TREES-LICENSE.txt',
    *['review/botanical-'+n+'.jpg' for n in ['road','leaves','meadow','rocks','winter']],
    'review/performance-driving.jpg', 'review/performance-cockpit.jpg',
    *['review/'+name+'.jpg' for name in ['forest-road','forest-cockpit','forest-clearing','forest-autumn','forest-winter','north-hollow-concept']],
    'assets/uploaded-car-surfaces.json', 'assets/uploaded-car.glb', 'assets/uploaded-car-PROVENANCE.txt',
    'assets/rock-face.jpg', 'assets/ROCK-FACE-LICENSE.txt',
    'assets/living-oak-a.glb', 'assets/living-oak-b.glb', 'assets/living-pine.glb',
    'assets/road-gravel.jpg', 'assets/forest-floor.jpg', 'assets/meadow-turf.jpg',
    'assets/LIVING-TREES-LICENSE.txt', 'assets/SCENERY-SURFACES-LICENSE.txt',
    'licenses/Alea-LICENSE.txt', 'licenses/HexGL-Audio-LICENSE.txt',
    *['review/scenery-' + name + '.jpg' for name in ['green', 'autumn', 'winter', 'village', 'detail']],
    *['review/slow-roads-' + name + '.png' for name in ['green', 'autumn', 'winter']],
]

def check(path):
    local = (root / 'dist' / path).read_bytes()
    remote = fetch(path)
    assert hashlib.sha256(remote).digest() == hashlib.sha256(local).digest(), path + ' differs'
    return {'path': path, 'bytes': len(remote), 'sha256': hashlib.sha256(remote).hexdigest(), 'matched': True}

with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
    verified = list(pool.map(check, paths))
report = {'url': base, 'htmlMatched': True, 'files': verified, 'passed': True}
(root / 'artifacts/scenery-deployment-verification.json').write_text(json.dumps(report, indent=2) + '\n')
print(json.dumps({'url': base, 'passed': True, 'filesMatched': len(verified), 'bundles': built}, indent=2))
