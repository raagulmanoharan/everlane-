#!/usr/bin/env python3
"""Package four explicitly selected, independently reviewed gameplay comparisons.

The standalone HTML embeds unchanged PNG bytes and works without a server or
network. This tool does not choose the latest build, transform images, infer
acceptance, or upgrade the reviewer's verdicts. The explicit input supplies each
PNG, build, capture batch, and reviewer record together with its SHA-256 hash.
"""
from pathlib import Path
from collections import Counter
import argparse
import base64
import hashlib
import html
import importlib.util
import json
import re
import struct
import zipfile

ROOT = Path(__file__).resolve().parents[1]
IDS = ['01-city-wall-path-detail', '01-city-overcast-day', '01-city-night', '02-flyover-under-nearby']
CRITERIA = {'P1', 'P2', 'P3', 'P4', 'M1', 'M2', 'G1', 'G2'}
STATUSES = {'PASS', 'PARTIAL', 'FAIL', 'UNVERIFIED', 'BLOCKED'}


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def source(record):
    path = (ROOT / record['file']).resolve()
    if not path.is_relative_to(ROOT) or not path.is_file():
        raise ValueError('Missing or out-of-repository evidence: ' + record['file'])
    if digest(path) != record['sha256']:
        raise ValueError('Changed evidence: ' + record['file'])
    return path


def load(record):
    return json.loads(source(record).read_text())


def png(record, size=None):
    path = source(record)
    header = path.read_bytes()[:24]
    if header[:8] != b'\x89PNG\r\n\x1a\n' or header[12:16] != b'IHDR':
        raise ValueError('Only unchanged PNG captures are allowed: ' + record['file'])
    dimensions = struct.unpack('>II', header[16:24])
    if size and dimensions != size:
        raise ValueError('Unexpected capture dimensions: ' + record['file'])
    return dimensions


def validate(review):
    if review.get('schemaVersion') != 1 or review.get('phase') != 'final':
        raise ValueError('Only an explicit finalized schemaVersion 1 input can publish.')
    if not re.fullmatch(r'[0-9a-f]{40}', review.get('sourceCommit', '')):
        raise ValueError('Record the exact production source commit before packaging.')
    if [s['id'] for s in review['pairs']] != IDS:
        raise ValueError('Retain all four selected viewpoints in their original order.')
    independent = load(review['reviewer'])
    if independent.get('finalized') is not True:
        raise ValueError('Independent review is not final.')
    if independent.get('sourceCommit') != review['sourceCommit']:
        raise ValueError('Independent review refers to a different source commit.')
    for c in independent['criteria']:
        if c['status'].upper() not in STATUSES:
            raise ValueError('Invalid independent verdict: ' + c['status'])
    if len(independent['criteria']) != len(CRITERIA) or {c['id'] for c in independent['criteria']} != CRITERIA:
        raise ValueError('Retain all eight focused acceptance criteria without duplication.')
    if {s['id'] for s in independent['perView']} != set(IDS):
        raise ValueError('Independent review must cover every comparison.')
    for s in independent['perView']:
        if s['verdict'].upper() not in STATUSES and s['verdict'] not in {'pass with macro-detail limitation', 'pass with coarse-verge limitation'}:
            raise ValueError('Invalid view verdict: ' + s['verdict'])
    inspected = set(independent['inspectedImages'])
    build = load(review['productionBuild'])
    if build.get('sourceStableDuringBuild') is not True:
        raise ValueError('Production source changed during the captured build.')
    proof = load(review['sourceProof'])
    if (proof.get('sourceCommit') != review['sourceCommit'] or
            proof.get('buildRecord') != review['productionBuild']['file'] or
            proof.get('allBuildSourceMatchesCommit') is not True or
            proof.get('missing') or proof.get('mismatched') or
            proof.get('sourceFiles') != len(build['source'])):
        raise ValueError('Saved source commit does not match the captured production build.')
    checks = load(review['validationRecord'])
    if 'tests' in checks:
        valid_checks = (checks.get('productionBuild') == Path(review['productionBuild']['file']).name and
                        bool(checks['tests']) and
                        all(c.get('status') == 'PASS' and c.get('exitCode') == 0 for c in checks['tests']))
    else:
        valid_checks = (checks.get('phase') == review['iteration'] + '-frozen-source' and
                        checks.get('passed') is True and bool(checks.get('checks')) and
                        all(c.get('exitCode') == 0 for c in checks['checks']))
    if not valid_checks:
        raise ValueError('Focused validation must pass on this frozen source iteration.')
    recorded = {}
    captured_images = {}
    for entry in review['captures']:
        capture = load(entry)
        if capture.get('errors') or not capture.get('completedAt'):
            raise ValueError('Failed or unfinished capture batch: ' + entry['file'])
        actual_ids = [s['id'] for s in capture['shots']]
        if actual_ids != entry['expectedIds']:
            raise ValueError('Incomplete capture batch: ' + entry['file'])
        for shot in capture['shots']:
            if shot['id'] in recorded:
                raise ValueError('Duplicate selected capture: ' + shot['id'])
            for key, value in shot.get('poseError', {}).items():
                if abs(value) > (1e-8 if key == 'projection' else 1e-6):
                    raise ValueError('Camera/vehicle pose drift: ' + shot['id'])
            recorded[shot['id']] = shot
            captured_images[shot['file']] = shot['sha256']
            for control in shot.get('plantControls', []):
                captured_images[control['file']] = control['sha256']
    before = {s['id']: s for s in load(review['beforeManifest'])['views']}
    for pair in review['pairs']:
        for side in ['before', 'after']:
            png(pair[side], (1200, 750))
            if pair[side]['file'] not in inspected:
                raise ValueError('Image was not independently inspected: ' + pair[side]['file'])
            if independent['imageSha256'].get(pair[side]['file']) != pair[side]['sha256']:
                raise ValueError('Image differs from the independent reviewer record.')
        if pair['before']['sha256'] != before[pair['id']]['sha256']:
            raise ValueError('Before image differs from frozen R8: ' + pair['id'])
        shot = recorded[pair['id']]
        if pair['after']['sha256'] != shot['sha256'] or pair['after']['file'] != shot['file']:
            raise ValueError('After image differs from exact selected capture: ' + pair['id'])
        if not shot.get('candidateSettled') or shot.get('weatherMode') != 'matched':
            raise ValueError('Primary comparison must be settled with matched recorded weather.')
    for control in [*review.get('controls', []), *review.get('rejectedControls', [])]:
        png(control)
        if control['file'] not in inspected:
            raise ValueError('Control was not independently inspected: ' + control['file'])
        if captured_images.get(control['file']) != control['sha256']:
            raise ValueError('Control is not an actual selected game capture: ' + control['file'])
        if independent['imageSha256'].get(control['file']) != control['sha256']:
            raise ValueError('Control differs from the independent reviewer record.')
    if [c['file'] for c in review.get('controls', [])] != independent['presentedControls']:
        raise ValueError('Presented controls differ from the independent review selection.')
    for evidence in review.get('evidence', []):
        source(evidence)
    return independent


def esc(value):
    return html.escape(str(value), quote=True)


def items(values):
    return '<ul>' + ''.join('<li>' + esc(v) + '</li>' for v in values) + '</ul>'


def badge(value):
    return f'<span class="status {value.lower().split()[0]}">{esc(value)}</span>'


def embedded_image(record, key, alt):
    encoded = base64.b64encode(source(record).read_bytes()).decode('ascii')
    return f'<img id="{esc(key)}" src="data:image/png;base64,{encoded}" alt="{esc(alt)}" decoding="async" data-sha256="{record["sha256"]}">'


def image_download(key, filename, label):
    return f'<a href="#" data-image-download="{esc(key)}" download="{esc(filename)}">{esc(label)}</a>'


def render(review, independent):
    spec = importlib.util.spec_from_file_location('fidelity_style', ROOT / 'tools/build-fidelity-report.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    counts = Counter(c['status'] for c in independent['criteria'])
    summaries = ' · '.join(f'{n} {status.lower()}' for status, n in counts.items())
    per_view = {v['id']: v for v in independent['perView']}
    sections = []
    for pair in review['pairs']:
        view = per_view[pair['id']]
        before_key, after_key = pair['id'] + '-before', pair['id'] + '-after'
        sections.append(f'''<article data-comparison id="{esc(pair['id'])}">
<div class="card-heading"><h2>{esc(pair['title'])}</h2>{badge(view['verdict'])}</div>
<div class="comparison" style="--cut:50%">
{embedded_image(pair['before'],before_key,pair['title']+' — before')}
<div class="after">{embedded_image(pair['after'],after_key,pair['title']+' — after')}</div>
<div class="divider" aria-hidden="true"></div><span class="tag before-tag">Before</span><span class="tag after-tag">After</span>
</div>
<div class="slider-control"><label for="slider-{esc(pair['id'])}">Compare</label><input id="slider-{esc(pair['id'])}" type="range" min="0" max="100" value="50" aria-label="{esc(pair['title'])}: show after image"><output>50% after</output><button data-value="0">Before</button><button data-value="100">After</button></div>
<p class="key-help">Drag the slider, use the arrow keys, or choose Before / After.</p>
<p class="comparison-note">Same camera, car pose, projection, weather and time. Settled production game frames, 1200 × 750. No retouching.</p>
{items(view['observations'])}
{('<p class="comparison-note">Remaining: '+esc(view['remaining'])+'</p>') if view.get('remaining') else ''}
<p class="downloads">{image_download(before_key,before_key+'.png','Download original before')} · {image_download(after_key,after_key+'.png','Download original after')}</p>
<details><summary>Image integrity</summary><p class="hash">Before SHA-256: {pair['before']['sha256']}<br>After SHA-256: {pair['after']['sha256']}</p></details></article>''')
    rows = ''.join(f'<tr data-criterion="{esc(c["id"])}"><td>{esc(c["title"])}</td><td>{badge(c["status"])}</td><td>{items(c["observations"])}{("<p>Remaining: "+esc(c["remaining"])+"</p>") if c.get("remaining") else ""}</td></tr>' for c in independent['criteria'])
    controls = ''.join(f'<figure>{embedded_image(c,"control-"+str(i),c["title"])}<figcaption><strong>{esc(c["title"])}</strong><p>{esc(c["meaning"])}</p>{image_download("control-"+str(i),Path(c["file"]).name,"Download original")}</figcaption></figure>' for i,c in enumerate(review.get('controls', [])))
    rejected_controls = ('<ul>' + ''.join('<li>' + esc(c['reason']) + ' Original metadata is retained in the raw capture record. <a download href="evidence/' + esc(Path(c['file']).name) + '">Download rejected camera diagnostic</a>.</li>' for c in review.get('rejectedControls', [])) + '</ul>') if review.get('rejectedControls') else ''
    evidence_links = ''.join(f'<li><a href="evidence/{esc(Path(e["file"]).name)}">{esc(e.get("label",Path(e["file"]).name))}</a> <span class="hash">{e["sha256"]}</span></li>' for e in review.get('evidence', []))
    validations = ''.join(f'<li><strong>{esc(v["name"])}</strong>: {esc(v["result"])}. {esc(v["detail"])}</li>' for v in review['validation'])
    branch = review['branch']
    return f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><title>Sparse plants and weathered structures — game review</title><style>{module.STYLE}code{{overflow-wrap:anywhere}}</style></head><body><a href="#comparisons" class="skip">Skip to comparisons</a><main>
<header><h1>Sparse plants and weathered structures</h1>{items(review['summary'])}<p>Production source: <code>{esc(review['sourceCommit'])}</code><br>Branch: <code>{esc(branch)}</code></p><p class="notice">Main and the live app are unchanged. This is a focused candidate review, not a deployment or a new whole-world acceptance claim.</p><p>{esc(summaries)} in the independent focused review.</p><p class="muted">Actual game captures rendered in Chromium WebGL2 with SwiftShader. Desktop GPU frame rate was not measured. The separately generated art reference is concept art and is not used in any comparison.</p></header>
<nav aria-label="Comparisons">{''.join(f'<a href="#{esc(p["id"])}">{esc(p["title"])}</a>' for p in review['pairs'])}<a href="#acceptance">Acceptance</a><a href="#verification">Verification</a></nav>
<section id="comparisons" aria-label="Before and after game captures">{''.join(sections)}</section>
<section class="section" id="acceptance"><h2>Independent acceptance</h2><div class="table-scroll"><table><thead><tr><th scope="col">Criterion</th><th scope="col">Verdict</th><th scope="col">Evidence and limits</th></tr></thead><tbody>{rows}</tbody></table></div></section>
{('<section class="section"><h2>Additional actual game views</h2><p>After-only diagnostics of simplified procedural plant meshes. These are not matched before/after comparisons or scanned botanical models.</p><div class="alt-grid">'+controls+'</div>'+rejected_controls+'</section>') if controls else ''}
<section class="section" id="verification"><h2>Changes and validation</h2>{items(review['changes'])}<ul>{validations}</ul><h3>Resource limits</h3>{items(review['resourceNotes'])}<h3>What remains unproven</h3>{items(independent.get('limitations',[]) + review.get('limitations',[]))}<details><summary>Raw evidence files and hashes</summary><ul>{evidence_links}</ul><p class="hash">Independent reviewer SHA-256: {review['reviewer']['sha256']}<br>Build record SHA-256: {review['productionBuild']['sha256']}</p></details></section>
</main><script>{module.SCRIPT}
document.querySelectorAll('a[data-image-download]').forEach(a=>a.addEventListener('click',()=>{{a.href=document.getElementById(a.dataset.imageDownload).src}}));
</script></body></html>'''


def package(review, input_path, output):
    independent = validate(review)
    output.mkdir(parents=True, exist_ok=True)
    index = output / 'index.html'
    index.write_text(render(review, independent))
    evidence = output / 'evidence'
    evidence.mkdir(exist_ok=True)
    records = [review['reviewer'], review['productionBuild'], review['sourceProof'], review['validationRecord'], review['beforeManifest'], *review['captures'], *review.get('evidence', []), *review.get('rejectedControls', [])]
    names = {}
    packaged = [index]
    for record in records:
        path = source(record)
        if path.name in names and names[path.name] != record['sha256']:
            raise ValueError('Evidence filenames collide: ' + path.name)
        names[path.name] = record['sha256']
        target = evidence / path.name
        target.write_bytes(path.read_bytes())
        if target not in packaged:
            packaged.append(target)
    input_copy = evidence / 'report-input.json'
    input_copy.write_bytes(input_path.read_bytes())
    packaged.append(input_copy)
    return index, packaged


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', required=True, type=Path)
    parser.add_argument('--out', required=True, type=Path)
    parser.add_argument('--zip', type=Path)
    args = parser.parse_args()
    review = json.loads(args.input.read_text())
    index, packaged = package(review, args.input, args.out)
    result = {'html': str(index), 'sha256': digest(index), 'bytes': index.stat().st_size, 'comparisons': len(review['pairs'])}
    if args.zip:
        args.zip.parent.mkdir(parents=True, exist_ok=True)
        with zipfile.ZipFile(args.zip, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
            # Never pull stale rejected-round evidence into a later package.
            for path in sorted(packaged):
                archive.write(path, Path('everwild-plants-materials-review') / path.relative_to(args.out))
        result['archive'] = {'path': str(args.zip), 'sha256': digest(args.zip), 'bytes': args.zip.stat().st_size}
    print(json.dumps(result, indent=2))


if __name__ == '__main__':
    main()
