#!/usr/bin/env python3
"""Join explicit capture selections and an independent review; never infer passes.

Usage: python tools/assemble-fidelity-review.py --input <report-input.json>
Then:  python tools/build-fidelity-report.py --directory <outputDirectory>
"""
from collections import Counter
from pathlib import Path
import argparse
import hashlib
import json
import math
import shutil
import struct

ROOT = Path(__file__).resolve().parents[1]
BASELINE = ROOT / 'artifacts/reality-audit-2026-11-04'
WORK = 'artifacts/fidelity-execution-2026-11-04'
STATUSES = {'PASS', 'PARTIAL', 'FAIL', 'UNVERIFIED', 'BLOCKED'}
ALTERNATIVES = {'nearby', 'native', 'detail', 'diagnostic', 'motion', 'unsettled'}


def location(value):
    p = (ROOT / value).resolve()
    if not p.is_relative_to(ROOT):
        raise ValueError(f'Artifact must be inside the repository: {value}')
    return p


def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


def load(p):
    return json.loads(p.read_text())


def reference(value):
    item = {'path': value} if isinstance(value, str) else dict(value)
    p = location(item['path'])
    if not p.is_file():
        raise ValueError(f'Missing evidence: {item["path"]}')
    actual = digest(p)
    if item.get('sha256') and item['sha256'] != actual:
        raise ValueError(f'Evidence SHA-256 mismatch: {item["path"]}')
    return {**item, 'path': str(p.relative_to(ROOT)), 'sha256': actual, 'bytes': p.stat().st_size}


def png(reference_record):
    item = reference(reference_record)
    data = location(item['path']).read_bytes()[:24]
    if data[:8] != b'\x89PNG\r\n\x1a\n' or data[12:16] != b'IHDR':
        raise ValueError(f'Expected an unmodified PNG: {item["path"]}')
    return {**item, 'width': struct.unpack('>I', data[16:20])[0], 'height': struct.unpack('>I', data[20:24])[0]}


def verdict(items):
    states = {x['status'] for x in items}
    for state in ['FAIL', 'BLOCKED', 'UNVERIFIED', 'PARTIAL']:
        if state in states:
            return state
    return 'PASS'


def criteria_and_gates(reviewer, ids):
    criteria, gates = reviewer.get('criteria', []), reviewer.get('stageVerdicts', [])
    expected = {f'{i:02}.{n}' for i in range(1, 11) for n in range(1, 5)}
    if len(criteria) != 40 or {c.get('id') for c in criteria} != expected:
        raise ValueError('Independent review must contain exactly the original 40 criterion IDs.')
    if len(gates) != 7 or {g.get('id') for g in gates} != {f'S{i}' for i in range(1, 8)}:
        raise ValueError('Independent review must contain exactly system gates S1–S7.')
    for row in [*criteria, *gates]:
        if row.get('status') not in STATUSES:
            raise ValueError(f'Unknown independent verdict: {row.get("id")} {row.get("status")}')
    for i, sid in enumerate(ids, 1):
        if {c['id'] for c in criteria if c.get('view') == sid} != {f'{i:02}.{n}' for n in range(1, 5)}:
            raise ValueError(f'Criterion/view mapping mismatch: {sid}')
    return criteria, gates


def nested(data, *keys):
    for key in keys:
        if not isinstance(data, dict):
            return None
        data = data.get(key)
    return data


def resource_record(shot):
    s = shot.get('snapshot', {})
    return {
        'id': shot['id'], 'settled': shot.get('candidateSettled'),
        'renderCounters': s.get('render'), 'memoryObjectCounts': s.get('memory'),
        'treeGeometryBytes': nested(s, 'scenery', 'vegetation', 'geometryBytes'),
        'groundDetail': nested(s, 'scenery', 'understory', 'groundDetail'),
        'countyProxies': nested(s, 'scenery', 'countySilhouettes'),
        'forestImpostors': nested(s, 'scenery', 'forestImpostors'),
        'wetReflections': nested(s, 'post', 'wetReflections'),
        'volumetricFog': nested(s, 'post', 'volumetricFog'),
        'exposure': nested(s, 'post', 'exposure'),
        'cpuOrGpuTimingClaim': 'None. These are frozen software-renderer snapshot counters, not frame-time measurements.',
    }


def assemble(spec):
    phase = spec.get('phase')
    if phase not in {'interim', 'final'}:
        raise ValueError('Specify phase: interim or final.')
    final = phase == 'final'
    if final and spec.get('draft'):
        raise ValueError('The final report input is still marked draft; select frozen evidence before assembly.')
    reviewer_ref = reference(spec['reviewer'])
    reviewer = load(location(reviewer_ref['path']))
    if final and not (reviewer.get('finalized') is True or reviewer.get('reportStage') == 'final'):
        raise ValueError('Final report requires independent reviewer finalized:true or reportStage:"final".')
    baseline_manifest = load(BASELINE / 'manifest.json')
    baseline_review = load(BASELINE / 'final-review.json')
    images = {i['name']: i for i in baseline_manifest['images']}
    ids = [s['id'] for s in baseline_review['shots']]
    if len(ids) != 10 or set(images) != set(ids):
        raise ValueError('The immutable baseline must contain the ten original views.')
    if reviewer.get('baselineCommit') != baseline_manifest['commit']:
        raise ValueError('Reviewer and immutable baseline commits differ.')
    criteria, gates = criteria_and_gates(reviewer, ids)
    content_ref = reference(spec.get('content', 'tools/fidelity-report-content.json'))
    content = load(location(content_ref['path']))
    if set(content['shots']) != set(ids):
        raise ValueError('Editorial content must map all ten views explicitly.')
    provenance_refs = [reference(p) for p in spec.get('provenance', [])]
    if not provenance_refs:
        raise ValueError('Explicit source/build provenance is required.')
    provenance_paths = {p['path'] for p in provenance_refs}
    for item in provenance_refs:
        record = load(location(item['path']))
        if not record.get('source') or not record.get('compiled'):
            raise ValueError(f'Provenance lacks source/compiled hashes: {item["path"]}')

    selections, capture_refs, capture_errors = {}, [], []
    for selection in spec['captures']:
        ref = reference(selection)
        record = load(location(ref['path']))
        capture_refs.append(ref)
        build = selection.get('buildProvenance')
        if build not in provenance_paths:
            raise ValueError(f'Capture/build association must name declared provenance: {ref["path"]}')
        chosen = selection.get('views')
        for shot in record.get('shots', []):
            if chosen is not None and shot['id'] not in chosen:
                continue
            if shot['id'] not in ids:
                continue
            if shot['id'] in selections:
                raise ValueError(f'Duplicate primary view; select captures explicitly: {shot["id"]}')
            selections[shot['id']] = (shot, ref, build)
        if chosen and not set(chosen).issubset({s['id'] for s in record.get('shots', [])}):
            raise ValueError('Requested view missing from capture JSON: ' + ref['path'])
        if record.get('errors'):
            capture_errors.append({'capture': ref['path'], 'errors': record['errors']})
    if set(selections) != set(ids):
        raise ValueError('Exactly one actual capture for each of the ten baseline views is required.')
    if final and capture_errors:
        raise ValueError('Final captures contain shader/page errors; retain them as rejected evidence instead.')

    verified = {r['path']: r for r in [reviewer_ref, content_ref, *provenance_refs, *capture_refs]}
    def remember(value):
        r = reference(value)
        verified[r['path']] = r
        return r
    for item in reviewer.get('supportingEvidence', []):
        remember(item)
    for row in criteria:
        for item in row.get('evidence', []):
            if item.get('path'):
                remember(item)

    agents = []
    if {a['number'] for a in content['agents']} != set(range(1, 11)) or len(content['agents']) != 10:
        raise ValueError('All ten implementation owners need verification notes.')
    for owner in content['agents']:
        note = remember(f'{WORK}/{owner["note"]}')
        extra = [remember(f'{WORK}/{p}')['path'] for p in owner.get('additionalNotes', [])]
        agents.append({**owner, 'note': note['path'], 'noteSha256': note['sha256'], 'additionalNotes': extra})

    supplemental = {sid: [] for sid in ids}
    for alternative in spec.get('alternatives', []):
        if alternative.get('view') not in supplemental or alternative.get('kind') not in ALTERNATIVES:
            raise ValueError('Alternative needs an original view and explicit nearby/native/detail/diagnostic/motion/unsettled kind.')
        if not alternative.get('label') or not alternative.get('context'):
            raise ValueError('Alternative needs a human label and comparison-context disclosure.')
        image = png({'path': alternative['file'], 'sha256': alternative['sha256']})
        control = remember(alternative['captureEvidence'])
        supplemental[alternative['view']].append({**alternative, 'key': alternative.get('key', Path(image['path']).stem), 'file': image['path'], 'sha256': image['sha256'], 'captureEvidence': control['path'], 'width': image['width'], 'height': image['height']})

    shots, resource_rows = [], []
    for sid in ids:
        shot, capture_ref, build = selections[sid]
        before = png({'path': images[sid]['file'], 'sha256': images[sid]['sha256']})
        after = png({'path': shot['file'], 'sha256': shot['sha256']})
        if (before['width'], before['height']) != (1200, 750) or (after['width'], after['height']) != (1200, 750):
            raise ValueError(f'Primary comparison dimensions must remain 1200×750: {sid}')
        if shot.get('baselineSha256') != before['sha256']:
            raise ValueError('Capture names a different baseline PNG: ' + sid)
        mode = shot.get('weatherMode', nested(shot, 'replay', 'weatherMode'))
        if mode != 'matched':
            raise ValueError('Primary comparison must use matched inputs; native belongs under alternatives: ' + sid)
        delta = nested(shot, 'replay', 'deltaY')
        if not isinstance(delta, (int, float)) or not math.isfinite(delta):
            raise ValueError('Missing finite documented road-height correction: ' + sid)
        pose = shot.get('poseError', {})
        limits = {'camera': 1e-6, 'vehicle': 1e-6, 'cameraQuaternionAngle': 1e-6, 'vehicleQuaternionAngle': 1e-6, 'projection': 1e-8, 'relativeOffset': 1e-6}
        for key, limit in limits.items():
            value = pose.get(key)
            if value is None or not math.isfinite(value) or abs(value) > limit:
                raise ValueError(f'Unverified/changed primary pose {sid}: {key}={value}')
        rows = [c for c in criteria if c['view'] == sid]
        reviewer_image_match = any(e.get('sha256') == after['sha256'] for c in rows for e in c.get('evidence', []))
        if final and not reviewer_image_match:
            raise ValueError('Final reviewer has not identified this exact primary image hash: ' + sid)
        alternatives = supplemental[sid]
        if shot.get('nearby'):
            near = shot['nearby']
            image = png({'path': near['file'], 'sha256': near['sha256']})
            alternatives = [{'key': 'nearby', 'kind': 'nearby', 'file': image['path'], 'sha256': image['sha256'], 'width': image['width'], 'height': image['height'], 'label': 'Nearby control — after only', 'context': near.get('kind', 'Offset camera; not the original baseline pose.'), 'captureEvidence': capture_ref['path']}, *alternatives]
        keys = [a['key'] for a in alternatives]
        if len(keys) != len(set(keys)):
            raise ValueError('Duplicate alternative key for view: ' + sid)
        stress = sid == '07-forest-arrival' and not shot.get('baselineSettled', True)
        note = f'Actual unretouched matched-weather capture. Recorded camera/car XZ, orientation and projection retained; both heights move by {delta:+.3f} m with the same named road.'
        if stress:
            note += ' Loading states differ: original unsettled stress frame versus ' + ('completed' if shot.get('candidateSettled') else 'unsettled') + ' candidate. This is not a streaming-speed comparison.'
        evidence = {capture_ref['path'], build, reviewer_ref['path']}
        for row in rows:
            evidence.update(e['path'] for e in row.get('evidence', []) if e.get('path') and not e['path'].endswith('.png'))
        shots.append({
            'id': sid, 'beforeSha256': before['sha256'], 'after': after['path'], 'afterSha256': after['sha256'],
            'status': verdict(rows), 'owners': content['shots'][sid]['owners'], 'comparisonNote': note,
            'changes': content['shots'][sid]['changes'], 'review': ' '.join(c.get('finding', '') for c in rows),
            'criteria': [{'id': c['id'], 'criterion': c['id'] + ' ' + c.get('correctedPassCondition', c['passCondition']), 'status': c['status'], 'evidence': c.get('finding', ''), 'requiredEvidence': c.get('correctedRequiredEvidence', c.get('requiredEvidence', ''))} for c in rows],
            'alternatives': alternatives, 'evidence': sorted(evidence),
            'captureMethod': f'{capture_ref["path"]}; explicitly associated build record {build}. Renderer: {load(location(capture_ref["path"])).get("renderer", "see capture record")}. The capture/build association is declared in report inputs; no bundle digest is inferred from a PNG.',
            'captureData': {'captureJson': capture_ref['path'], 'captureSha256': capture_ref['sha256'], 'buildProvenance': build, 'deltaY': delta, 'poseError': pose, 'baselineSettled': shot.get('baselineSettled'), 'candidateSettled': shot.get('candidateSettled'), 'seed': nested(shot, 'snapshot', 'seed'), 'reviewerImageHashMatched': reviewer_image_match},
        })
        resource_rows.append(resource_record(shot))

    rejected = []
    for attempt in spec.get('rejectedIterations', []):
        if not attempt.get('label') or not attempt.get('reason'):
            raise ValueError('Rejected iterations require a label and reason.')
        rejected.append({**attempt, 'evidence': [remember(p)['path'] for p in attempt.get('evidence', [])]})
    measurements = []
    for measurement in spec.get('measurements', []):
        measurements.append({**measurement, 'evidence': [remember(p)['path'] for p in measurement.get('evidence', [])]})
    checks = [{'id': g['id'], 'name': g['id'] + ' ' + g['title'], 'status': g['status'], 'detail': g.get('finding', ''), 'kind': 'system'} for g in gates]
    for key, title in [('globalShaderGate', 'Shader/runtime capture'), ('functionalGate', 'Geometry and connected driving'), ('streamingGate', 'Native streaming and motion'), ('hardwarePerformanceGate', 'Named desktop GPU performance')]:
        if final and key not in reviewer:
            raise ValueError('Final independent review lacks separate verdict: ' + key)
        gate = reviewer.get(key, {'status': 'UNVERIFIED', 'finding': 'No independent verdict supplied.'})
        if gate['status'] not in STATUSES:
            raise ValueError('Unknown separate gate status: ' + key)
        checks.append({'id': key, 'name': title, 'status': gate['status'], 'detail': gate.get('finding', gate.get('meaning', 'See independent review.')), 'kind': 'separate'})
    counts = dict(Counter(c['status'] for c in criteria))
    release_pass = final and all(c['status'] == 'PASS' for c in criteria + checks)
    label = 'Final evidence review' if final else 'INTERIM EVIDENCE REVIEW — NOT FINAL'
    summary = f'{label}. Ten audited views, 40 independent visual criteria and seven system gates. ' + ', '.join(f'{counts.get(s,0)} {s.lower()}' for s in ['PASS','PARTIAL','FAIL','UNVERIFIED','BLOCKED'] if counts.get(s,0)) + '. '
    summary += 'All recorded acceptance gates pass.' if release_pass else 'Acceptance remains incomplete; the non-passing and blocked gates below are retained explicitly.'
    if spec.get('notice'):
        summary += ' ' + spec['notice']
    review = {
        'schemaVersion': 2, 'phase': phase, 'title': content['title'], 'summary': summary,
        'candidateCommit': spec.get('candidateLabel', 'Uncommitted candidate; identified by source/build hashes'),
        'releaseAccepted': release_pass, 'criterionCounts': counts, 'systemGateCount': len(gates),
        'implementationDisclosure': content['implementationDisclosure'], 'performanceDisclosure': content['performanceDisclosure'],
        'reviewerEvidence': reviewer_ref['path'], 'reviewerSha256': reviewer_ref['sha256'], 'reviewedAt': reviewer.get('reviewedAt'),
        'agents': agents, 'checks': checks, 'shots': shots, 'method': content['method'],
        'limitations': [*content['limitations'], *spec.get('limitations', [])],
        'rejectedIterations': rejected, 'measurements': measurements, 'resources': resource_rows,
        'resourceDisclosure': 'Frozen render counters and resident allocation snapshots, not FPS or GPU timings. A completed candidate versus unsettled baseline07 is not a matched workload. Counts depend on visibility, pass ordering and cache/traversal history.',
        'verifiedEvidence': list(verified.values()), 'captureErrors': capture_errors,
    }
    return review


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', required=True)
    parser.add_argument('--validate-only', action='store_true')
    args = parser.parse_args()
    spec = load(location(args.input))
    review = assemble(spec)
    output = location(spec['outputDirectory'])
    if output in {ROOT, location(WORK)} or output.is_relative_to(BASELINE) or output.is_relative_to(location(WORK + '/round2-report')):
        raise ValueError('Refusing to overwrite the immutable baseline or preserved interim report.')
    if args.validate_only:
        print(json.dumps({'validated': True, 'phase': review['phase'], 'criteria': 40, 'systemGates': 7, 'shots': len(review['shots']), 'notes': len(review['agents'])}))
        return
    output.mkdir(parents=True, exist_ok=True)
    (output / 'review.json').write_text(json.dumps(review, indent=2, ensure_ascii=False) + '\n')
    (output / 'report-input.json').write_text(json.dumps(spec, indent=2, ensure_ascii=False) + '\n')
    for name in ['acceptance-matrix.json', 'replay-inputs.json']:
        source = location(spec.get(name, WORK + '/' + name))
        shutil.copy2(source, output / name)
    print(output / 'review.json')
    print(f'python tools/build-fidelity-report.py --directory {output.relative_to(ROOT)}')


if __name__ == '__main__':
    main()
