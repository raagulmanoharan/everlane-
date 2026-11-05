"""Freeze a production candidate and its input/output hashes for visual review."""
import argparse
import datetime
import hashlib
import json
from pathlib import Path
import subprocess

parser = argparse.ArgumentParser()
parser.add_argument('--out', required=True)
parser.add_argument('--record', required=True)
args = parser.parse_args()
root = Path(__file__).resolve().parent.parent
out = Path(args.out).resolve()
record = root / args.record

def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

def sources():
    paths = [root / n for n in ('index.html', 'package.json', 'package-lock.json', 'vite.config.js')]
    for directory in ('src', 'public'):
        paths.extend((root / directory).rglob('*'))
    return {str(p.relative_to(root)): digest(p) for p in sorted(set(paths)) if p.is_file()}

def now():
    return datetime.datetime.now(datetime.timezone.utc).isoformat()

before = sources()
report = {'startedAt': now(), 'baseCommit': subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=root, text=True).strip(),
          'branch': subprocess.check_output(['git', 'branch', '--show-current'], cwd=root, text=True).strip(),
          'buildCommand': f'npm run build -- --outDir {out}', 'outputDirectory': str(out), 'source': before}
record.parent.mkdir(parents=True, exist_ok=True)
record.write_text(json.dumps(report, indent=2) + '\n')
subprocess.run(['npm', 'run', 'build', '--', '--outDir', str(out)], cwd=root, check=True)
report.update(builtAt=now(), sourceStableDuringBuild=before == sources(),
              compiled={str(p.relative_to(out)): digest(p) for p in sorted(out.rglob('*')) if p.is_file()})
record.write_text(json.dumps(report, indent=2) + '\n')
if not report['sourceStableDuringBuild']:
    raise SystemExit('Source changed during build; do not use this candidate for final evidence.')
print(json.dumps({'sourceStable': True, 'sourceFiles': len(before), 'compiledFiles': len(report['compiled']), 'record': str(record)}))
