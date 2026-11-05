#!/usr/bin/env python3
"""Package an explicit, independently reviewed closeout without changing images.

The previous report's *after* images become this report's *before* images. No
latest-file selection, generated imagery, acceptance inference or game deployment.
"""
import argparse
import base64
from collections import Counter
import hashlib
import html
import importlib.util
import json
import mimetypes
from pathlib import Path
import re
import shutil
import struct
import zipfile

ROOT = Path(__file__).resolve().parents[1]
STATUSES = {'PASS', 'PARTIAL', 'FAIL', 'UNVERIFIED', 'BLOCKED'}
STYLE_MODULE = importlib.util.spec_from_file_location('old_report', ROOT / 'tools/build-fidelity-report.py')
OLD = importlib.util.module_from_spec(STYLE_MODULE)
STYLE_MODULE.loader.exec_module(OLD)


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def location(name):
    p = (ROOT / name).resolve()
    if not p.is_relative_to(ROOT):
        raise ValueError('Source outside repository: ' + str(name))
    return p


def reference(ref):
    if not isinstance(ref, dict) or not ref.get('sha256'):
        raise ValueError('Every input reference needs an explicit SHA-256.')
    p = location(ref['path'])
    if sha(p) != ref['sha256']:
        raise ValueError('Evidence changed: ' + ref['path'])
    return p


def read(ref):
    return json.loads(reference(ref).read_text())


def esc(value):
    return html.escape(str(value), quote=True)


def png(path, expected):
    if sha(path) != expected:
        raise ValueError('Image changed: ' + str(path))
    raw = path.read_bytes()
    if raw[:8] != b'\x89PNG\r\n\x1a\n' or raw[12:16] != b'IHDR':
        raise ValueError('Expected original PNG bytes: ' + str(path))
    return struct.unpack('>II', raw[16:24])


def hashes(value):
    if isinstance(value, dict):
        for key, item in value.items():
            if key.lower().endswith('sha256') and isinstance(item, str):
                yield item
            yield from hashes(item)
    elif isinstance(value, list):
        for item in value:
            yield from hashes(item)


def badge(status):
    if status not in STATUSES:
        raise ValueError('Unknown status: ' + str(status))
    return f'<span class="status {status.lower()}">{status}</span>'


def criteria_table(criteria, kind):
    rows = []
    for c in criteria:
        condition = c.get('passCondition', c.get('acceptance', c.get('title', '')))
        required = c.get('requiredEvidence', c.get('mandatoryEvidence', ''))
        if isinstance(required, list):
            required = ' '.join(required)
        evidence = f'<details><summary>Required evidence</summary><p>{esc(required)}</p></details>' if required else ''
        next_action = f'<p><strong>Next:</strong> {esc(c["nextAction"])}</p>' if c.get('nextAction') else ''
        attrs = f'data-{kind}="{esc(c["id"])}"'
        if kind == 'gate':
            attrs += ' data-gate-kind="system"'
        rows.append(f'<tr {attrs}><th scope="row">{esc(c["id"])} {esc(c.get("title", ""))}</th>'
                    f'<td>{badge(c["status"])}</td><td>{esc(condition)}{evidence}</td>'
                    f'<td>{esc(c.get("finding", ""))}{next_action}</td></tr>')
    return '<div class="table-scroll"><table><thead><tr><th>Item</th><th>Result</th><th>Acceptance</th><th>Independent finding</th></tr></thead><tbody>' + ''.join(rows) + '</tbody></table></div>'


def validate(spec):
    if spec.get('draft'):
        raise ValueError('Draft selection cannot be packaged as a final report.')
    old = read(spec['previousManifest'])
    before = {i['view']: i for i in old['images'] if i['role'] == 'after'}
    if len(before) != 10:
        raise ValueError('Previous manifest must supply ten explicit after images.')
    review = read(spec['reviewer'])
    if not review.get('finalized'):
        raise ValueError('Independent review must be finalized, even when acceptance fails.')
    criteria, new, gates = review['criteria'], review['newCriteria'], review['stageVerdicts']
    for items, expected in [(criteria, {f'{i:02}.{j}' for i in range(1, 11) for j in range(1, 5)}),
                            (new, {f'N{i}' for i in range(1, 11)}),
                            (gates, {f'S{i}' for i in range(1, 8)})]:
        if len(items) != len(expected) or {c['id'] for c in items} != expected:
            raise ValueError('Acceptance IDs/count do not match the original plan.')
        for c in items:
            badge(c['status'])
    previous_review = read(spec['previousReviewer'])
    originals = {c['id']: c for c in previous_review['criteria']}
    for c in criteria:
        for key in ('passCondition', 'requiredEvidence'):
            if c.get(key) != originals[c['id']].get(key):
                raise ValueError('Original criterion wording changed: ' + c['id'] + '/' + key)
    separate = [(name, review[name]) for name in ('globalShaderGate', 'functionalGate', 'streamingGate', 'hardwarePerformanceGate')]
    all_checks = criteria + new + gates + [c for _, c in separate]
    if review.get('releaseAccepted') and any(c['status'] != 'PASS' for c in all_checks):
        raise ValueError('Release acceptance contradicts a non-passing item.')
    inspected = set(hashes(review))
    selected = {}
    for capture_ref in spec['captures']:
        capture = read(capture_ref)
        provenance = read(capture_ref['buildProvenance'])
        if not capture.get('completedAt') or capture.get('errors'):
            raise ValueError('Selected capture is unfinished or has errors.')
        expected_ids = capture_ref.get('expectedShotIds')
        if not expected_ids or [shot['id'] for shot in capture['shots']] != expected_ids:
            raise ValueError('Capture batch does not contain every explicitly expected shot in order.')
        if not provenance.get('sourceStableDuringBuild'):
            raise ValueError('Build inputs changed during compilation.')
        for view in capture_ref['views']:
            found = [s for s in capture['shots'] if s['id'] == view]
            if len(found) != 1 or view in selected:
                raise ValueError('Duplicate or missing selected view: ' + view)
            shot = found[0]
            if shot['sha256'] not in inspected:
                raise ValueError('Selected image not cited by reviewer: ' + view)
            if png(location(shot['file']), shot['sha256']) != (1200, 750):
                raise ValueError('Primary capture must preserve 1200 × 750 framing.')
            selected[view] = (shot, capture_ref)
    if set(selected) != set(before):
        raise ValueError('Exactly ten selected primary captures are required.')
    for image in before.values():
        if png(location(image['source']), image['sha256']) != (1200, 750):
            raise ValueError('Previous image dimensions changed.')
    for alternative in spec.get('alternatives', []):
        png(reference(alternative), alternative['sha256'])
        control_metadata = read(alternative['captureEvidence'])
        if alternative['sha256'] not in set(hashes(control_metadata)):
            raise ValueError('Control metadata does not identify the exact PNG: ' + alternative['path'])
        if alternative['view'] not in before or not alternative.get('context'):
            raise ValueError('Control needs its view and after-only context.')
    for note in spec.get('notes', []):
        reference(note)
    return before, selected, review, separate


def build(spec_path):
    spec = json.loads(location(spec_path).read_text())
    before, selected, review, separate = validate(spec)
    work = location(spec['outputDirectory'])
    output = work / 'report'
    output.mkdir(parents=True, exist_ok=True)
    files, records = set(), []

    def copy(source, expected, target=None):
        source = location(source)
        if sha(source) != expected:
            raise ValueError('Input mutated while packaging: ' + str(source))
        target = target or 'evidence/' + source.stem + '-' + expected[:12] + source.suffix
        destination = output / target
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source, destination)
        files.add(target)
        if not any(r['packaged'] == target for r in records):
            records.append({'source': str(source.relative_to(ROOT)), 'packaged': target, 'sha256': expected, 'bytes': source.stat().st_size})
        return target

    def link(ref, label):
        target = copy(ref['path'], ref['sha256'])
        return f'<a href="{esc(target)}" download>{esc(label)}</a>'

    review_link = link(spec['reviewer'], 'Full independent review JSON')
    previous_links = link(spec['previousManifest'], 'Previous image manifest') + ' · ' + link(spec['previousReviewer'], 'Previous independent review')
    provenance_links = []
    for capture_ref in spec['captures']:
        provenance_links.append(link(capture_ref, 'Capture metadata'))
        provenance_links.append(link(capture_ref['buildProvenance'], 'Frozen build provenance'))
    cards = []
    for i, view in enumerate(sorted(before), 1):
        old, (shot, capture_ref) = before[view], selected[view]
        old_path = copy(old['source'], old['sha256'], 'images/' + view + '-before.png')
        new_path = copy(shot['file'], shot['sha256'], 'images/' + view + '-after.png')
        title = spec.get('titles', {}).get(view, view[3:].replace('-', ' ').title())
        alternatives = []
        controls = list(a for a in spec.get('alternatives', []) if a['view'] == view)
        if shot.get('nearby'):
            n = shot['nearby']
            controls.insert(0, {'path': n['file'], 'sha256': n['sha256'], 'label': 'Nearby view — after only',
                               'context': n['kind'], 'captureEvidence': capture_ref})
        for alt in controls:
            target = copy(alt['path'], alt['sha256'])
            alternatives.append(f'<figure><img src="{esc(target)}" loading="lazy" alt="{esc(alt["label"])}">'
                                f'<figcaption><strong>{esc(alt["label"])}</strong><br>{esc(alt["context"])}<br>'
                                f'{link(alt["captureEvidence"], "Control metadata")}</figcaption></figure>')
        local_criteria = [c for c in review['criteria'] if c['id'].startswith(f'{i:02}.')]
        capture_detail = {'previousImageSha256': old['sha256'], 'candidateImageSha256': shot['sha256'],
                          'candidateReplay': shot.get('replay'), 'poseError': shot.get('poseError'),
                          'weatherMode': shot.get('weatherMode'), 'comparisonKind': shot.get('comparisonKind')}
        cards.append(f'''<article data-comparison id="{view}"><div class="card-heading"><span class="number">{i:02}</span><h2>{esc(title)}</h2></div>
<div class="comparison" style="--cut:50%"><img src="{old_path}" width="1200" height="750" loading="lazy" alt="Before closeout: {esc(title)}"><div class="after"><img src="{new_path}" width="1200" height="750" loading="lazy" alt="After closeout: {esc(title)}"></div><span class="divider"></span><span class="tag before-tag">Previous review</span><span class="tag after-tag">Closeout candidate</span></div>
<div class="slider-control"><button data-value="0" type="button">Before</button><label for="range-{view}">Compare</label><input id="range-{view}" type="range" min="0" max="100" value="50" aria-label="Compare {esc(title)}"><button data-value="100" type="button">After</button><output for="range-{view}">50% after</output></div>
<p class="comparison-note">Unretouched game PNGs. Before is the candidate reviewed at 46cce27, not the original game or a concept image. The recorded camera/exposure is retained; road-height corrections and native-weather controls are disclosed in metadata.</p>
{criteria_table(local_criteria, 'criterion')}<div class="alt-grid">{''.join(alternatives)}</div>
<details><summary>Camera, weather and image hashes</summary><pre>{esc(json.dumps(capture_detail, indent=2))}</pre></details></article>''')

    counts = dict(Counter(c['status'] for c in review['criteria']))
    new_counts = dict(Counter(c['status'] for c in review['newCriteria']))
    count_text = lambda d: ', '.join(f'{number} {status.lower()}' for status, number in d.items())
    remaining = [c for c in review['criteria'] + review['newCriteria'] + review['stageVerdicts'] if c['status'] != 'PASS']
    remaining_list = '<ul>' + ''.join(f'<li><strong>{esc(c["id"])} — {esc(c["status"])}</strong>: {esc(c.get("nextAction", c.get("finding", "Evidence remains incomplete.")))}</li>' for c in remaining) + '</ul>'
    owner_notes = ''.join(f'<details><summary>{esc(n["label"])}</summary><p>{link(n, "Download source note")}</p><pre>{esc(reference(n).read_text())}</pre></details>' for n in spec.get('notes', []))
    extra_evidence = ''.join(f'<li>{link(ref, ref.get("label", Path(ref["path"]).name))}</li>' for ref in spec.get('evidence', []))
    rejected = ''.join('<details><summary>' + esc(item['label']) + '</summary><p>' + esc(item['reason']) + '</p><ul>'
                       + ''.join('<li>' + link(ref, ref.get('label', Path(ref['path']).name)) + '</li>' for ref in item.get('evidence', []))
                       + '</ul></details>' for item in spec.get('rejectedIterations', []))
    separate_rows = ''.join(f'<tr data-separate-gate="{esc(name)}"><th>{esc(name)}</th><td>{badge(c["status"])}</td><td>{esc(c.get("finding", c.get("reason", "")))}</td></tr>' for name, c in separate)
    document = f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Everwild — reclaimed county closeout</title><style>{OLD.STYLE}</style></head><body><a class="skip" href="#comparisons">Skip to comparisons</a><main>
<header><p class="label">Independent gameplay review</p><h1>Reclaimed county</h1><p>{esc(spec.get('summary', 'Ten fixed-view comparisons against the previous review, with original criteria and the new requested corrections.'))}</p>
<p><strong>Original criteria:</strong> {esc(count_text(counts))}. <strong>New requests:</strong> {esc(count_text(new_counts))}.</p>
<p class="notice">{'Release accepted by the reviewer.' if review.get('releaseAccepted') else 'Acceptance remains incomplete. Partial, unverified and blocked results are retained below.'} {esc(spec.get('releaseNotice', 'Saved on the audit branch; not merged or deployed.'))}</p>
<p class="muted">Actual Three.js gameplay captures, not generated concepts. SwiftShader images and functional checks do not establish desktop GPU frame rate. Sources are pinned per capture; controls are labelled separately.</p></header>
<nav id="comparisons">{''.join(f'<a href="#{v}">{esc(v[:2])}</a>' for v in sorted(before))}<a href="#new-requests">New requests</a><a href="#verification">Verification</a><a href="#implementation">Implementation</a></nav>
{''.join(cards)}<section id="new-requests" class="section"><h2>New requested corrections</h2>{criteria_table(review['newCriteria'], 'new-criterion')}</section>
<section id="verification" class="section"><h2>Seven system gates</h2>{criteria_table(review['stageVerdicts'], 'gate')}<h3>Separate render, driving, streaming and hardware results</h3><div class="table-scroll"><table><tbody>{separate_rows}</tbody></table></div><h3>Remaining work</h3>{remaining_list}<p>{review_link}</p><p>{previous_links}</p><p>{' · '.join(provenance_links)}</p></section>
<section id="implementation" class="section"><h2>Implementation and measured limits</h2>{owner_notes}<ul>{extra_evidence}</ul></section>
<section id="iterations" class="section"><h2>Rejected iterations and incomplete observations</h2>{rejected or '<p>No separate iteration records selected.</p>'}</section>
<p class="muted">Every image and linked evidence file is bundled unchanged. The ZIP opens offline; keyboard arrows adjust each comparison. No analytics or external resources are loaded.</p></main><script>{OLD.SCRIPT}</script></body></html>'''
    (output / 'index.html').write_text(document, encoding='utf-8')
    files.add('index.html')
    manifest = {'schemaVersion': 1, 'previousCandidate': '46cce2708bd90a29d50d66232c2f5bf7e81ca8e3',
                'releaseAccepted': review['releaseAccepted'], 'criteria': counts, 'newCriteria': new_counts,
                'reviewerSha256': spec['reviewer']['sha256'], 'records': records}
    (output / 'evidence-manifest.json').write_text(json.dumps(manifest, indent=2) + '\n')
    files.add('evidence-manifest.json')
    # Inline each unique resource once. Evidence download links create local
    # Blob URLs; repeated metadata links do not duplicate large capture logs.
    embedded, portable_assets = {}, {}
    def inline(match):
        attr, name = match.groups()
        if name.startswith('#'):
            return match.group(0)
        p = output / html.unescape(name)
        if not p.is_file():
            raise ValueError('Broken packaged link: ' + name)
        if name not in embedded:
            encoded = base64.b64encode(p.read_bytes()).decode('ascii')
            mime = mimetypes.guess_type(p.name)[0] or 'application/octet-stream'
            key = str(len(embedded))
            embedded[name] = {'key': key, 'url': f'data:{mime};base64,{encoded}'}
            portable_assets[key] = {'path': name, 'sha256': sha(p), 'media': mime, 'image': attr == 'src'}
            if attr != 'src':
                portable_assets[key]['base64'] = encoded
        resource = embedded[name]
        if attr == 'src':
            return f'src="{resource["url"]}" data-portable-key="{resource["key"]}"'
        return f'href="#portable-downloads" data-portable-file="{resource["key"]}" data-portable-path="{esc(name)}"'
    portable = re.sub(r'(src|href)="([^"]+)"', inline, document)
    portable_data = json.dumps(portable_assets, separators=(',', ':')).replace('<', '\\u003c')
    portable = portable.replace('</body>', f'<script type="application/json" id="portable-asset-data">{portable_data}</script><script>{OLD.PORTABLE_SCRIPT}</script></body>')
    (work / 'closeout-review.html').write_text(portable, encoding='utf-8')
    archive = work / 'closeout-review.zip'
    with zipfile.ZipFile(archive, 'w', zipfile.ZIP_DEFLATED) as z:
        for name in sorted(files):
            z.write(output / name, 'everwild-closeout-review/' + name)
    with zipfile.ZipFile(archive) as z:
        if z.testzip() is not None:
            raise ValueError('ZIP integrity failed.')
        for name in files:
            if hashlib.sha256(z.read('everwild-closeout-review/' + name)).hexdigest() != sha(output / name):
                raise ValueError('Packaged file bytes changed: ' + name)
    for r in records:
        if sha(location(r['source'])) != r['sha256']:
            raise ValueError('Source mutated while packaging: ' + r['source'])
    artifacts = {'releaseAccepted': review['releaseAccepted'], 'comparisons': 10, 'originalCriteria': 40, 'newCriteria': 10, 'systemGates': 7,
                 'files': len(files), 'artifacts': [{'path': str(p.relative_to(ROOT)), 'bytes': p.stat().st_size, 'sha256': sha(p)} for p in (output / 'index.html', output / 'evidence-manifest.json', work / 'closeout-review.html', archive)]}
    (work / 'report-artifacts.json').write_text(json.dumps(artifacts, indent=2) + '\n')
    return artifacts


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', required=True)
    parser.add_argument('--validate-only', action='store_true')
    args = parser.parse_args()
    if args.validate_only:
        validate(json.loads(location(args.input).read_text()))
        print('Explicit closeout input and review validated.')
    else:
        print(json.dumps(build(args.input), indent=2))
