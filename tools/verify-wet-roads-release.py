"""Verify production serves the exact reviewed runtime and actual game captures."""
import datetime, hashlib, json, os, re, subprocess, urllib.request
from pathlib import Path

root = Path(__file__).resolve().parents[1]
base = 'https://everwild-exploration.vercel.app'

def fetch(path):
    request = urllib.request.Request(base + '/' + path.lstrip('/'), headers={'User-Agent': 'Everwild-release-verification/1.0'})
    with urllib.request.urlopen(request, timeout=45) as response:
        assert response.status == 200
        return response.read()

html = fetch('').decode()
entry = re.search(r'src="(/assets/game-[^" ]+\.js)"', html).group(1)
loader = fetch(entry).decode()
runtime = re.search(r'main-[A-Za-z0-9_-]+\.js', loader).group(0)
live = fetch('assets/' + runtime)
local = next((root / 'dist/assets').glob('main-*.js')).read_bytes()
normalize = lambda code: re.sub(rb'-[A-Za-z0-9_-]{8}\.js', b'.js', code)
assert normalize(live) == normalize(local), 'Production runtime differs from the reviewed build'
for marker in ['mud-terminal-v1', 'Muddy map pull-off', 'ez-desktop-foliage-v11', 'shrub-standins.png', 'MAIN ENTRANCE', 'WAY OUT']:
    assert marker.encode() in live, marker
review = fetch('review/wet-roads.html')
assert review == (root / 'public/review/wet-roads.html').read_bytes()
files = []
for path in sorted(set(re.findall(r'src="(wet-roads/[^"]+)"', review.decode()))):
    path = 'review/' + path
    data = fetch(path)
    assert data == (root / 'public' / path).read_bytes(), path
    files.append({'path': path, 'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest()})
assert len(files) == 7
report = {'passed': True, 'url': base, 'deployment': os.environ['WET_ROADS_DEPLOYMENT'],
          'commit': subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=root, text=True).strip(),
          'checkedAt': datetime.datetime.now(datetime.timezone.utc).isoformat(),
          'runtime': runtime, 'runtimeMatchesReviewedBuild': True, 'files': files}
target = root / 'artifacts/road-finishes/live-release.json'
target.parent.mkdir(parents=True, exist_ok=True)
target.write_text(json.dumps(report, indent=2) + '\n')
print(json.dumps({k: v for k, v in report.items() if k != 'files'}, indent=2))
print('Seven actual-game review images match byte-for-byte.')
