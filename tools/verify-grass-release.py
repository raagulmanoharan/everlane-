"""Check deployed bundle identity and every image in the grass review gallery."""
import concurrent.futures
import hashlib
import json
from pathlib import Path
import re
import sys
import urllib.request

root = Path(__file__).resolve().parents[1]
base = (sys.argv[1] if len(sys.argv) > 1 else 'https://everwild-exploration.vercel.app').rstrip('/')

def fetch(path):
    request = urllib.request.Request(base + '/' + path, headers={'User-Agent': 'Everwild-grass-release-check/1.0'})
    with urllib.request.urlopen(request, timeout=45) as response:
        return response.read()

html = (root / 'dist/index.html').read_bytes()
assert fetch('') == html, 'Live HTML does not match the reviewed build'
bundles = re.findall(r'(?:src|href)="/(assets/[^"\s]+\.(?:js|css))"', html.decode())
assert len(bundles) >= 2
views = ['roadside', 'hillside', 'grass-level', 'meadow', 'forest-floor']
paths = bundles + ['credits.html', 'review/grass-density.html', 'review/grass-audit.md']
paths += ['review/grass-before-' + name + '.jpg' for name in views]
paths += ['review/grass-' + name + '.jpg' for name in views + ['wind-a', 'wind-b', 'wet', 'snow']]
paths += ['assets/forest-impostors.png', 'assets/forest-impostors.json']

def check(path):
    local = (root / 'dist' / path).read_bytes()
    remote = fetch(path)
    assert hashlib.sha256(remote).digest() == hashlib.sha256(local).digest(), path + ' differs'
    return {'path': path, 'bytes': len(remote), 'sha256': hashlib.sha256(remote).hexdigest(), 'matched': True}

with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
    matched = list(pool.map(check, paths))
report = {'url': base, 'htmlMatched': True, 'files': matched, 'passed': True}
(root / 'artifacts/grass-release-verification.json').write_text(json.dumps(report, indent=2) + '\n')
print(json.dumps({'url': base, 'passed': True, 'filesMatched': len(matched), 'bundles': bundles}))
