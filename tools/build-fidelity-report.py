#!/usr/bin/env python3
"""Package source-hashed evidence as ten accessible, offline comparison sliders.

Input is the explicit review.json produced by assemble-fidelity-review.py.
No network, generated images, image processing, automatic PASS, or latest-file
selection is used. The folder/ZIP and single HTML contain the original PNG bytes.
"""
from collections import Counter
from pathlib import Path
import argparse
import base64
import hashlib
import html
import json
import mimetypes
import re
import shutil
import struct
import zipfile

ROOT = Path(__file__).resolve().parents[1]
BASELINE = ROOT / 'artifacts/reality-audit-2026-11-04'
PRESERVED = ROOT / 'artifacts/fidelity-execution-2026-11-04/round2-report'
STATUSES = {'PASS', 'PARTIAL', 'FAIL', 'UNVERIFIED', 'BLOCKED'}


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def load(path):
    return json.loads(path.read_text())


def location(value):
    path = (ROOT / value).resolve()
    if not path.is_relative_to(ROOT):
        raise ValueError('Artifact outside repository: ' + str(value))
    return path


def image_info(path, expected_hash):
    if not path.is_file() or digest(path) != expected_hash:
        raise ValueError('PNG SHA-256 mismatch: ' + str(path))
    header = path.read_bytes()[:24]
    if len(header) != 24 or header[:8] != b'\x89PNG\r\n\x1a\n' or header[12:16] != b'IHDR':
        raise ValueError('Expected an original PNG: ' + str(path))
    return struct.unpack('>II', header[16:24])


def esc(value):
    return html.escape(str(value), quote=True)


def bullet(items):
    return '<ul>' + ''.join('<li>' + esc(item) + '</li>' for item in items) + '</ul>'


def status(value):
    if value not in STATUSES:
        raise ValueError('Invalid verdict: ' + str(value))
    return f'<span class="status {value.lower()}">{value}</span>'


def pretty(value):
    return esc(json.dumps(value, indent=2, ensure_ascii=False))


def count(value):
    return 'Not recorded' if value is None else f'{value:,}'


def mib(value):
    return 'Not recorded' if value is None else f'{value / 1048576:.2f} MiB'


def validate_review(review, baseline_images):
    if review.get('schemaVersion') != 2:
        raise ValueError('Use assemble-fidelity-review.py to produce schemaVersion 2; archived interim files are not rewritten.')
    shots = review.get('shots', [])
    if len(shots) != 10 or {s['id'] for s in shots} != set(baseline_images):
        raise ValueError('Report needs exactly the ten original viewpoints.')
    criteria = [c for s in shots for c in s.get('criteria', [])]
    expected = {f'{i:02}.{j}' for i in range(1, 11) for j in range(1, 5)}
    if len(criteria) != 40 or {c.get('id') for c in criteria} != expected:
        raise ValueError('Report needs exactly the forty original criterion IDs.')
    systems = [c for c in review.get('checks', []) if c.get('kind') == 'system']
    if len(systems) != 7 or {c.get('id') for c in systems} != {f'S{i}' for i in range(1, 8)}:
        raise ValueError('Report needs exactly system gates S1–S7.')
    for c in [*criteria, *review['checks']]:
        status(c['status'])
    owners = review.get('agents', [])
    if len(owners) != 10 or {a['number'] for a in owners} != set(range(1, 11)):
        raise ValueError('Report needs all ten implementation owners.')
    if dict(Counter(c['status'] for c in criteria)) != review['criterionCounts']:
        raise ValueError('Summary counts disagree with independent criteria.')
    reviewer_path = location(review['reviewerEvidence'])
    if digest(reviewer_path) != review['reviewerSha256']:
        raise ValueError('Independent review changed after assembly.')
    independent = load(reviewer_path)
    if {c['id']: c['status'] for c in independent['criteria']} != {c['id']: c['status'] for c in criteria}:
        raise ValueError('Report verdicts disagree with independent review.')
    if {c['id']: c['status'] for c in independent['stageVerdicts']} != {c['id']: c['status'] for c in systems}:
        raise ValueError('Report system gates disagree with independent review.')
    for check in review['checks']:
        if check['kind'] == 'separate' and check['id'] in independent and check['status'] != independent[check['id']]['status']:
            raise ValueError('Separate verdict changed after assembly: ' + check['id'])
    expected_acceptance = review.get('phase') == 'final' and all(c['status'] == 'PASS' for c in [*criteria, *review['checks']])
    if review['releaseAccepted'] != expected_acceptance:
        raise ValueError('Release acceptance disagrees with retained verdicts.')
    if review.get('phase') == 'final':
        if not (independent.get('finalized') is True or independent.get('reportStage') == 'final'):
            raise ValueError('Final report cannot use an interim reviewer record.')
    elif review.get('releaseAccepted'):
        raise ValueError('An interim report cannot claim release acceptance.')
    for owner in owners:
        if digest(location(owner['note'])) != owner['noteSha256']:
            raise ValueError('Owner note changed after assembly: ' + owner['note'])


STYLE = '''
:root{color-scheme:dark;--bg:#101619;--panel:#192126;--ink:#e8eceb;--muted:#acbdc4;--line:#3a4a52;--accent:#c4d9c4}*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.6 system-ui,sans-serif}a{color:#b9dfe5;text-underline-offset:3px}main{max-width:1280px;margin:auto;padding:40px 24px 80px}header{padding:20px 0 36px;border-bottom:1px solid var(--line)}h1{font-size:clamp(2rem,5vw,3.4rem);line-height:1.12;margin:12px 0 20px;font-weight:600}h2{font-size:1.5rem;line-height:1.3;margin:0}h3{font-size:1.05rem;margin:24px 0 8px}p{max-width:1040px}ul{padding-left:22px}li{margin-bottom:9px}.muted,.comparison-note,.hash{color:var(--muted)}.label{letter-spacing:.15em;text-transform:uppercase;font-size:.78rem;color:var(--accent)}nav{display:flex;flex-wrap:wrap;gap:8px 18px;padding:24px 0}nav a{font-size:.85rem}article{margin:36px 0 60px;padding:24px;background:var(--panel);border:1px solid var(--line);border-radius:12px;scroll-margin-top:12px}.card-heading{display:flex;align-items:baseline;gap:14px;margin-bottom:20px}.card-heading h2{flex:1}.number{font-variant-numeric:tabular-nums;color:var(--muted)}.status{font-size:.76rem;letter-spacing:.04em;white-space:nowrap;text-transform:uppercase;padding:4px 9px;border:1px solid #72858a;border-radius:4px}.status.pass{color:#b3e1bd;border-color:#537559}.status.fail{color:#ffc0bb;border-color:#9c5f59}.status.partial,.status.unverified,.status.blocked{color:#eed8a4;border-color:#897747}.comparison{position:relative;width:100%;aspect-ratio:8/5;background:#06090a;overflow:hidden}.comparison img{display:block;width:100%;height:100%;object-fit:contain}.after{position:absolute;inset:0;clip-path:inset(0 calc(100% - var(--cut)) 0 0)}.divider{position:absolute;top:0;bottom:0;left:var(--cut);width:2px;background:rgba(255,255,255,.85);transform:translateX(-1px)}.tag{position:absolute;top:14px;padding:3px 10px;background:#101619e6;font-size:.8rem;pointer-events:none}.before-tag{right:14px}.after-tag{left:14px}.slider-control{display:flex;align-items:center;gap:12px;margin-top:14px;font-size:.84rem}.slider-control input{flex:1;accent-color:#d1e4d1;min-width:70px;height:32px;cursor:ew-resize}.slider-control output{min-width:82px;font-variant-numeric:tabular-nums}button{border:1px solid #74838a;background:#253238;color:var(--ink);border-radius:4px;padding:8px 12px;font:inherit;cursor:pointer}button:hover{background:#36474f}:focus-visible{outline:3px solid #b9dfe5;outline-offset:4px}.comparison-note{font-size:.87rem;border-left:2px solid #657d86;padding-left:12px}.two-column{display:grid;grid-template-columns:1fr 1fr;gap:32px}.table-scroll{overflow-x:auto}table{width:100%;border-collapse:collapse;font-size:.87rem;margin:16px 0 28px;text-align:left}caption{text-align:left;color:var(--muted);margin-bottom:12px}td,th{padding:12px;border-bottom:1px solid var(--line);vertical-align:top}th{color:var(--muted);font-weight:500}details{border-top:1px solid var(--line);padding-top:16px;margin-top:18px;font-size:.88rem}summary{cursor:pointer;color:#b9dfe5}.hash{font:11px/1.8 ui-monospace,monospace;overflow-wrap:anywhere}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:12px/1.6 ui-monospace,monospace;max-height:600px;overflow:auto;padding:16px;background:#101619}.notice{border-left:3px solid #b7a06b;padding:10px 18px;background:#29281e}.section{margin:48px 0}.section h2{margin-bottom:20px}.alt-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:20px}.alt-grid figure{margin:0}.alt-grid img{width:100%;height:auto}.alt-grid figcaption{font-size:.82rem}.skip{position:absolute;left:12px;top:-100px;padding:10px;background:#101619}.skip:focus{top:12px;z-index:10}.downloads{font-size:.85rem}.verdict-counts{display:flex;flex-wrap:wrap;gap:14px}.key-help{font-size:.8rem;color:var(--muted)}@media(max-width:700px){main{padding:20px 12px}article{padding:12px}.two-column{grid-template-columns:1fr;gap:0}.card-heading{flex-wrap:wrap}.card-heading h2{font-size:1.15rem}.slider-control{flex-wrap:wrap;gap:8px}.slider-control output{min-width:70px}td,th{padding:8px}.tag{top:8px;font-size:.7rem}}@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}@media print{nav,.slider-control{display:none}article{break-inside:avoid}.after{clip-path:none}.divider,.before-tag{display:none}body{font-size:11px}.section{break-before:page}}
'''

SCRIPT = '''
document.querySelectorAll('article[data-comparison]').forEach(card=>{
  const input=card.querySelector('input[type=range]');
  const visual=card.querySelector('.comparison');
  const output=card.querySelector('output');
  function update(){
    visual.style.setProperty('--cut',input.value+'%');
    output.value=input.value+'% after';
    card.querySelector('.after-tag').hidden=Number(input.value)===0;
    card.querySelector('.before-tag').hidden=Number(input.value)===100;
    input.setAttribute('aria-valuetext',input.value+' percent after image');
  }
  input.addEventListener('input',update);
  card.querySelectorAll('button[data-value]').forEach(button=>button.addEventListener('click',()=>{input.value=button.dataset.value;update()}));
  update();
});
'''

PORTABLE_SCRIPT = '''
// Each raw asset is embedded once. Create a local download only when requested.
const portableAssets=JSON.parse(document.getElementById('portable-asset-data').textContent);
const portableDownloads=new Map();
document.querySelectorAll('a[data-portable-file]').forEach(link=>{
  link.addEventListener('click',()=>{
    const key=link.dataset.portableFile;
    if(!portableDownloads.has(key)){
      const asset=portableAssets[key];
      const encoded=asset.image
        ? document.querySelector('img[data-portable-key="'+key+'"]').src.split(',')[1]
        : asset.base64;
      const binary=atob(encoded);
      const bytes=new Uint8Array(binary.length);
      for(let n=0;n<binary.length;n++)bytes[n]=binary.charCodeAt(n);
      portableDownloads.set(key,URL.createObjectURL(new Blob([bytes],{type:asset.media})));
    }
    link.href=portableDownloads.get(key);
  });
});
'''


class Package:
    def __init__(self, output, verified):
        self.output = output
        self.files = set()
        self.assets = {}
        self.expected = {r['path']: r['sha256'] for r in verified}

    def copy(self, source, target=None, expected=None):
        source = location(source)
        origin = str(source.relative_to(ROOT))
        actual = digest(source)
        expected = expected or self.expected.get(origin)
        if expected and actual != expected:
            raise ValueError('Evidence changed after assembly: ' + origin)
        if origin in self.assets:
            return self.assets[origin]['packaged']
        name = target or 'evidence/' + source.stem + '-' + actual[:12] + source.suffix
        target_path = self.output / name
        if not target_path.resolve().is_relative_to(self.output.resolve()):
            raise ValueError('Unsafe packaged path: ' + name)
        target_path.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source, target_path)
        if digest(target_path) != actual:
            raise ValueError('Copied evidence hash differs: ' + origin)
        self.files.add(name)
        self.assets[origin] = {'source': origin, 'packaged': name, 'sha256': actual, 'bytes': source.stat().st_size}
        return name

    def write(self, name, value):
        target = self.output / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(value, encoding='utf-8')
        self.files.add(name)

    def link(self, source, label=None, expected=None):
        name = self.copy(source, expected=expected)
        return f'<a href="{esc(name)}" download="{esc(Path(name).name)}">{esc(label or Path(source).name)}</a>'


def build(work):
    work = location(work)
    if work in {ROOT, ROOT / 'artifacts/fidelity-execution-2026-11-04'} or work.is_relative_to(BASELINE) or work.is_relative_to(PRESERVED):
        raise ValueError('Use a separate output directory; the baseline and preserved interim cannot be overwritten.')
    review = load(work / 'review.json')
    originals = load(BASELINE / 'final-review.json')
    baseline_manifest = load(BASELINE / 'manifest.json')
    baseline_images = {i['name']: i for i in baseline_manifest['images']}
    validate_review(review, baseline_images)
    output = work / 'report'
    output.mkdir(parents=True, exist_ok=True)
    package = Package(output, review['verifiedEvidence'])
    reviewed = {s['id']: s for s in review['shots']}
    owner_names = {a['number']: a['name'] for a in review['agents']}
    cards, image_records = [], []
    for number, original in enumerate(originals['shots'], 1):
        sid = original['id']
        result = reviewed[sid]
        before = baseline_images[sid]
        for label, path, sha in [('before', before['file'], before['sha256']), ('after', result['after'], result['afterSha256'])]:
            dims = image_info(location(path), sha)
            if dims != (1200, 750):
                raise ValueError('Primary size changed: ' + path)
            if label == 'before' and result['beforeSha256'] != sha:
                raise ValueError('Review baseline SHA differs: ' + sid)
            packaged = package.copy(path, f'images/{sid}-{label}.png', sha)
            image_records.append({'view': sid, 'role': label, 'source': path, 'packaged': packaged, 'sha256': sha, 'width': dims[0], 'height': dims[1]})
        alternatives = []
        for alternative in result.get('alternatives', []):
            if not alternative.get('kind') or not alternative.get('context'):
                raise ValueError('Unlabelled alternative: ' + sid)
            dims = image_info(location(alternative['file']), alternative['sha256'])
            key = alternative['key']
            if not re.fullmatch(r'[a-zA-Z0-9_.-]+', key):
                raise ValueError('Unsafe alternative key: ' + key)
            name = package.copy(alternative['file'], f'images/{sid}-{key}.png', alternative['sha256'])
            image_records.append({'view': sid, 'role': alternative['kind'], 'source': alternative['file'], 'packaged': name, 'sha256': alternative['sha256'], 'width': dims[0], 'height': dims[1]})
            alternatives.append(f'<figure><a href="{esc(name)}" download="{esc(Path(name).name)}"><img src="{esc(name)}" width="{dims[0]}" height="{dims[1]}" loading="lazy" alt="{esc(alternative["label"])}: {esc(original["title"])}"></a><figcaption><strong>{esc(alternative["label"])}</strong> · {esc(alternative["kind"])}<br>{esc(alternative["context"])}<br>{package.link(alternative["captureEvidence"], "Control metadata")}</figcaption></figure>')
        rows = ''.join(f'<tr data-criterion="{esc(c["id"])}"><th scope="row">{esc(c["criterion"])}</th><td>{status(c["status"])}</td><td>{esc(c["evidence"])}<details><summary>Required evidence</summary>{esc(c.get("requiredEvidence", "See original matrix."))}</details></td></tr>' for c in result['criteria'])
        links = ''.join('<li>' + package.link(p) + '</li>' for p in result['evidence'])
        owners = ', '.join(f'{n:02} {owner_names[n]}' for n in result['owners'])
        alt_section = '<details><summary>Labelled alternative views — after only</summary><p>These views support specific checks. They do not replace the original camera in the comparison above.</p><div class="alt-grid">' + ''.join(alternatives) + '</div></details>' if alternatives else ''
        cards.append(f'''
<article id="{sid}" data-comparison aria-labelledby="title-{sid}">
  <div class="card-heading"><span class="number">{number:02}</span><h2 id="title-{sid}">{esc(original['title'])}</h2>{status(result['status'])}</div>
  <div class="comparison" style="--cut:50%">
    <img src="images/{sid}-before.png" alt="Before: {esc(original['title'])}" width="1200" height="750" loading="lazy">
    <div class="after"><img src="images/{sid}-after.png" alt="After: {esc(original['title'])}" width="1200" height="750" loading="lazy"></div>
    <span class="tag before-tag">Before</span><span class="tag after-tag">After</span><div class="divider" aria-hidden="true"></div>
  </div>
  <div class="slider-control"><label for="range-{sid}">Compare</label><input id="range-{sid}" type="range" min="0" max="100" step="1" value="50" aria-label="Reveal after image for {esc(original['title'])}" aria-describedby="help-{sid}"><output for="range-{sid}">50% after</output><button type="button" data-value="0">Before</button><button type="button" data-value="100">After</button></div>
  <p id="help-{sid}" class="key-help">Use the slider, arrow keys, Home/End, or the Before/After buttons. The image pixels are unchanged.</p>
  <p class="downloads"><a href="images/{sid}-before.png" download="{sid}-before.png">Full before PNG</a> · <a href="images/{sid}-after.png" download="{sid}-after.png">Full after PNG</a></p>
  <noscript><p>Interactive comparison needs JavaScript. The original images can be downloaded with the links above.</p></noscript>
  <p class="comparison-note">{esc(result['comparisonNote'])}</p>
  <p class="muted">Contributing owners: {esc(owners)}</p>
  <div class="two-column"><div><h3>Original faults</h3>{bullet(original['observations'])}</div><div><h3>Implemented interventions</h3>{bullet(result['changes'])}</div></div>
  <h3>Independent review</h3><p>{esc(result['review'])}</p>
  <div class="table-scroll"><table><caption>Four original acceptance criteria for view {number:02}</caption><thead><tr><th scope="col">Acceptance criterion</th><th scope="col">Result</th><th scope="col">Evidence and limits</th></tr></thead><tbody>{rows}</tbody></table></div>
  {alt_section}
  <details><summary>Capture inputs, source association and image hashes</summary><p>{esc(result['captureMethod'])}</p><p class="hash">Before SHA-256: {before['sha256']}<br>After SHA-256: {result['afterSha256']}</p><pre>{pretty(result['captureData'])}</pre><ul>{links}</ul></details>
</article>''')

    agent_rows, owner_notes = [], []
    for agent in review['agents']:
        link = package.link(agent['note'], 'Original owner verification note', agent['noteSha256'])
        extras = [package.link(p) for p in agent.get('additionalNotes', [])]
        agent_rows.append(f'<tr data-owner="{agent["number"]}"><th scope="row">{agent["number"]:02} {esc(agent["name"])}</th><td>{esc(agent["work"])}</td><td>{esc(agent["checks"])}<br>{link}' + ('<br>' + '<br>'.join(extras) if extras else '') + '</td></tr>')
        owner_notes.append(f'<details id="owner-{agent["number"]}"><summary>{agent["number"]:02} {esc(agent["name"])} — full verification note</summary><p>Owner-reported implementation history; independent final acceptance remains separate. {link}</p><pre>{esc(location(agent["note"]).read_text())}</pre></details>')
    system_rows, separate_rows = [], []
    for check in review['checks']:
        row = f'<tr data-gate="{esc(check["id"])}" data-gate-kind="{esc(check["kind"])}"><th scope="row">{esc(check["name"])}</th><td>{status(check["status"])}</td><td>{esc(check["detail"])}</td></tr>'
        (system_rows if check['kind'] == 'system' else separate_rows).append(row)
    resource_rows = []
    for row in review['resources']:
        render, memory = row.get('renderCounters') or {}, row.get('memoryObjectCounts') or {}
        resource_rows.append(f'<tr><th scope="row">{esc(row["id"][:2])}</th><td>{count(render.get("calls"))}</td><td>{count(render.get("triangles"))}</td><td>{count(memory.get("geometries"))} / {count(memory.get("textures"))}</td><td>{mib(row.get("treeGeometryBytes"))}</td></tr>')
    rejected = []
    for attempt in review['rejectedIterations']:
        links = ' · '.join(package.link(p) for p in attempt['evidence'])
        rejected.append(f'<li><strong>{esc(attempt["label"])}</strong><p>{esc(attempt["reason"])}</p><p>{links}</p></li>')
    measurements = []
    for measurement in review['measurements']:
        links = ' · '.join(package.link(p) for p in measurement['evidence'])
        measurements.append(f'<li><strong>{esc(measurement["name"])}</strong><p>{esc(measurement["meaning"])}</p><p>{links}</p></li>')
    for record in review['verifiedEvidence']:
        package.copy(record['path'], expected=record['sha256'])
    review_link = package.link(str((work / 'review.json').relative_to(ROOT)), 'Machine-readable report')
    matrix_link = package.link(str((work / 'acceptance-matrix.json').relative_to(ROOT)), 'Original acceptance matrix')
    replay_link = package.link(str((work / 'replay-inputs.json').relative_to(ROOT)), 'Reproducible camera inputs')
    input_link = package.link(str((work / 'report-input.json').relative_to(ROOT)), 'Explicit report inputs')
    reviewer_link = package.link(review['reviewerEvidence'], 'Independent reviewer record', review['reviewerSha256'])
    navigation = ''.join(f'<a href="#{s["id"]}">{i:02} {esc(s["shortTitle"])}</a>' for i, s in enumerate(originals['shots'], 1))
    counts = ''.join(f'<span>{n} {status(s)}</span>' for s, n in review['criterionCounts'].items())
    stage = 'Final evidence review' if review['phase'] == 'final' else 'INTERIM TOOLING / EVIDENCE REVIEW — NOT FINAL'
    gate_table = lambda rows: '<div class="table-scroll"><table><thead><tr><th scope="col">Gate</th><th scope="col">Result</th><th scope="col">Scope and remaining work</th></tr></thead><tbody>' + ''.join(rows) + '</tbody></table></div>'
    document = f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>{esc(review['title'])}</title><style>{STYLE}</style></head><body><a class="skip" href="#comparisons">Skip to comparisons</a><main id="main">
<header><span class="label">{esc(stage)}</span><h1>World fidelity review</h1><p>{esc(review['summary'])}</p><p>{esc(review['implementationDisclosure'])}</p><p class="muted">Ten implementation agents · one independent reviewer · ten original viewpoints<br>Baseline {esc(originals['commit'])}<br>Candidate: {esc(review['candidateCommit'])}</p><div class="verdict-counts" aria-label="Visual criterion totals">{counts}</div><p>{reviewer_link} · {input_link}</p><div class="notice">{esc(review['performanceDisclosure'])}</div></header>
<nav id="comparisons" aria-label="Audited viewpoints">{navigation}<a href="#verification">System gates</a><a href="#implementation">Owner notes</a><a href="#resources">Resource limits</a><a href="#iterations">Rejected iterations</a></nav>
{''.join(cards)}
<section class="section" id="verification"><h2>Seven system gates</h2>{gate_table(system_rows)}<h3>Separate render, driving, streaming and hardware verdicts</h3>{gate_table(separate_rows)}<h3>Remaining limitations</h3>{bullet(review['limitations'])}<h3>Comparison method</h3>{bullet(review['method'])}<p>{review_link} · {matrix_link} · {replay_link}</p></section>
<section class="section" id="implementation"><h2>Ten implementation owners</h2><p>These notes preserve each owner’s tests, iterations and limitations. They do not replace the independent verdicts above.</p><div class="table-scroll"><table><thead><tr><th scope="col">Owner</th><th scope="col">Implemented scope</th><th scope="col">Verification and original note</th></tr></thead><tbody>{''.join(agent_rows)}</tbody></table></div>{''.join(owner_notes)}</section>
<section class="section" id="resources"><h2>Resource snapshots and timing limits</h2><p>{esc(review['resourceDisclosure'])}</p><div class="table-scroll"><table><caption>Selected candidate capture snapshots; not a frame-time benchmark or a matched before/after speed result.</caption><thead><tr><th scope="col">View</th><th scope="col">Render calls</th><th scope="col">Triangles</th><th scope="col">Geometry / texture object counts</th><th scope="col">Recorded tree geometry allocation</th></tr></thead><tbody>{''.join(resource_rows)}</tbody></table></div><details><summary>Per-system allocation details from selected captures</summary><p>MiB uses 1,048,576 bytes. Object counts are not byte counts. Shared buffers and noise atlases must not be double-counted.</p><pre>{pretty(review['resources'])}</pre></details><h3>Additional measured evidence</h3>{'<ul>' + ''.join(measurements) + '</ul>' if measurements else '<p>No additional measurement bundle was selected. This is not a passing performance finding.</p>'}</section>
<section class="section" id="iterations"><h2>Rejected iterations and corrections</h2>{'<ul>' + ''.join(rejected) + '</ul>' if rejected else '<p>No iteration records were selected for this assembly. See owner notes and independent review for unresolved work.</p>'}</section>
<section class="section" id="integrity"><h2>Evidence integrity</h2><p>Image files are copied byte for byte. The evidence manifest records each original path, packaged path, size and SHA-256. The standalone version embeds the same bytes; the ZIP retains the raw files.</p><p><a href="evidence-manifest.json" download="evidence-manifest.json">Evidence and image manifest</a> · {review_link}</p><p class="muted">No concept render is included as an after image. This report does not imply deployment.</p></section>
</main><script>{SCRIPT}</script></body></html>'''
    package.write('index.html', document)
    evidence_manifest = {'schemaVersion': 1, 'phase': review['phase'], 'releaseAccepted': review['releaseAccepted'], 'baselineCommit': originals['commit'], 'reviewerSha256': review['reviewerSha256'], 'images': image_records, 'files': sorted(package.assets.values(), key=lambda a: a['packaged'])}
    package.write('evidence-manifest.json', json.dumps(evidence_manifest, indent=2, ensure_ascii=False) + '\n')
    cache = {}
    image_names = {html.unescape(value) for value in re.findall(r'src="([^"]+)"', document) if not value.startswith('data:')}
    portable_assets = {}
    def embed(match):
        attr, value = match.groups()
        if value.startswith(('#', 'data:', 'http:', 'https:', 'mailto:')):
            return match.group(0)
        name = html.unescape(value)
        path = (output / name).resolve()
        if not path.is_relative_to(output.resolve()) or not path.is_file():
            raise ValueError('Broken local reference in standalone report: ' + name)
        if name not in cache:
            raw = path.read_bytes()
            encoded = base64.b64encode(raw).decode('ascii')
            if base64.b64decode(encoded) != raw:
                raise ValueError('Inline byte verification failed: ' + name)
            media = mimetypes.guess_type(name)[0] or 'application/octet-stream'
            key = str(len(cache))
            cache[name] = {'key': key, 'data': 'data:' + media + ';base64,' + encoded}
            portable_assets[key] = {'path': name, 'sha256': hashlib.sha256(raw).hexdigest(), 'media': media, 'image': name in image_names}
            if name not in image_names:
                portable_assets[key]['base64'] = encoded
        asset = cache[name]
        if attr == 'src':
            return f'src="{asset["data"]}" data-portable-key="{asset["key"]}"'
        return f'href="#portable-downloads" data-portable-file="{asset["key"]}" data-portable-path="{esc(name)}"'
    standalone = re.sub(r'(src|href)="([^"]+)"', embed, document)
    portable_data = json.dumps(portable_assets, separators=(',', ':')).replace('<', '\\u003c')
    portable_section = '<section id="portable-downloads" class="section"><h2>Offline downloads</h2><p>All images and linked evidence are embedded unchanged in this file. Download links create local files when clicked; no network connection is used.</p><noscript>Enable JavaScript for embedded evidence downloads. The original comparison images remain visible without it.</noscript></section>'
    standalone = standalone.replace('</main>', portable_section + '</main>')
    standalone = standalone.replace('</body>', f'<script type="application/json" id="portable-asset-data">{portable_data}</script><script>{PORTABLE_SCRIPT}</script></body>')
    portable_path = work / 'fidelity-review.html'
    portable_path.write_text(standalone, encoding='utf-8')
    zip_path = work / 'fidelity-review.zip'
    with zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED) as bundle:
        for name in sorted(package.files):
            bundle.write(output / name, 'everwild-fidelity-review/' + name)
    with zipfile.ZipFile(zip_path) as bundle:
        if bundle.testzip() is not None:
            raise ValueError('ZIP CRC verification failed.')
        for name in package.files:
            if hashlib.sha256(bundle.read('everwild-fidelity-review/' + name)).hexdigest() != digest(output / name):
                raise ValueError('ZIP bytes differ: ' + name)
    for before in baseline_images.values():
        image_info(location(before['file']), before['sha256'])
    for record in review['verifiedEvidence']:
        if digest(location(record['path'])) != record['sha256']:
            raise ValueError('Evidence mutated while packaging: ' + record['path'])
    artifacts = {'phase': review['phase'], 'releaseAccepted': review['releaseAccepted'], 'baselineUnchanged': True, 'rawFiles': len(package.files), 'inlineResources': len(cache), 'primaryComparisons': 10, 'criteria': 40, 'systemGates': 7, 'artifacts': [{'path': str(p.relative_to(ROOT)), 'sha256': digest(p), 'bytes': p.stat().st_size} for p in [output / 'index.html', output / 'evidence-manifest.json', portable_path, zip_path]]}
    (work / 'report-artifacts.json').write_text(json.dumps(artifacts, indent=2) + '\n')
    return artifacts


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--directory', required=True, help='Separate assembly output directory containing schemaVersion 2 review.json')
    args = parser.parse_args()
    print(json.dumps(build(args.directory), indent=2))


if __name__ == '__main__':
    main()
