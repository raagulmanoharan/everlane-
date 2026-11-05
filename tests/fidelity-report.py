#!/usr/bin/env python3
"""Evidence-contract rejection tests and static/offline report validation.

No browser or game renderer is launched. --fixture generates a clearly labelled
historical tooling example; it never marks the original reviewer record final.
"""
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
from unittest.mock import patch
import argparse
import base64
import copy
import hashlib
import importlib.util
import json
import re
import shutil
import subprocess
import tempfile
import unittest
import zipfile

ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT / 'artifacts/fidelity-execution-2026-11-04'


def module(name, filename):
    spec = importlib.util.spec_from_file_location(name, ROOT / 'tools' / filename)
    result = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(result)
    return result


ASSEMBLER = module('fidelity_assembler', 'assemble-fidelity-review.py')
BUILDER = module('fidelity_builder', 'build-fidelity-report.py')


def rel(path):
    return str(path.relative_to(ROOT))


def fixture(directory):
    """Use actual old PNGs for packaging only, retaining all old verdicts."""
    directory.mkdir(parents=True, exist_ok=True)
    reviewer = ASSEMBLER.load(WORK / 'reviewer/final-round2-acceptance.json')
    unavailable = []
    for key in ['supportingEvidence']:
        kept = []
        for item in reviewer[key]:
            try:
                ASSEMBLER.reference(item)
                kept.append(item)
            except ValueError:
                unavailable.append(item)
        reviewer[key] = kept
    # A separate test fixture explicitly excludes stale supporting records. It
    # cannot be used as final acceptance and never rewrites the archived review.
    reviewer['phase'] = 'REPORT TOOLING FIXTURE — HISTORICAL VERDICTS, NOT FINAL'
    reviewer['finalized'] = False
    reviewer['reportStage'] = 'fixture'
    reviewer['fixture'] = {'purpose': 'Packaging/static validation only', 'unavailableHistoricalEvidence': unavailable, 'verdictsChanged': False}
    reviewer_path = directory / 'reviewer-fixture.json'
    reviewer_path.write_text(json.dumps(reviewer, indent=2) + '\n')
    provenance = rel(WORK / 'production-build-provenance-round2.json')
    spec = {
        'phase': 'interim', 'outputDirectory': rel(directory),
        'reviewer': {'path': rel(reviewer_path)},
        'provenance': [{'path': provenance}],
        'captures': [{'path': rel(WORK / 'captures/round2-matched' / name), 'buildProvenance': provenance} for name in ['capture-01-02-03-04-05.json', 'capture-06-07-08-09-10.json']],
        'notice': 'TOOLING FIXTURE ONLY. These are historical round2 images and verdicts with current source notes. This does not represent final source or current visual acceptance. Two overwritten historical evidence records are explicitly excluded in reviewer-fixture.json.',
        'candidateLabel': 'Historical round2 packaging fixture, not final source',
        'alternatives': [],
        'rejectedIterations': [{'label': 'Historical evidence integrity rejection', 'reason': 'Two source evidence files no longer match archived reviewer hashes. The original review remains untouched; this tooling fixture records and excludes those unavailable historical bytes.', 'evidence': [rel(reviewer_path)]}],
        'measurements': [{'name': 'First candidate resource comparison — historical', 'meaning': 'Object counts and per-system allocations only. Not the final source, a matched total-memory workload or a hardware speed result.', 'evidence': [rel(WORK / 'reviewer/resource-comparison-first-candidate.json')]}],
    }
    return spec


class Contracts(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory(prefix='report-contract-', dir=WORK)
        cls.directory = Path(cls.temp.name)
        cls.spec = fixture(cls.directory)
        cls.reviewer = ASSEMBLER.load(ASSEMBLER.location(cls.spec['reviewer']['path']))
        cls.ids = [s['id'] for s in ASSEMBLER.load(ASSEMBLER.BASELINE / 'final-review.json')['shots']]

    @classmethod
    def tearDownClass(cls):
        cls.temp.cleanup()

    def test_exact_criteria_and_gates(self):
        ASSEMBLER.criteria_and_gates(self.reviewer, self.ids)
        for key in ['criteria', 'stageVerdicts']:
            invalid = copy.deepcopy(self.reviewer)
            invalid[key].pop()
            with self.assertRaises(ValueError):
                ASSEMBLER.criteria_and_gates(invalid, self.ids)

    def test_duplicate_or_wrong_criterion_mapping_rejected(self):
        invalid = copy.deepcopy(self.reviewer)
        invalid['criteria'][0]['view'] = self.ids[1]
        with self.assertRaisesRegex(ValueError, 'mapping'):
            ASSEMBLER.criteria_and_gates(invalid, self.ids)

    def test_stale_evidence_rejected(self):
        with self.assertRaisesRegex(ValueError, 'SHA-256 mismatch'):
            ASSEMBLER.reference({'path': self.spec['reviewer']['path'], 'sha256': '0' * 64})

    def test_interim_not_promoted_to_final(self):
        spec = {**self.spec, 'phase': 'final'}
        with self.assertRaisesRegex(ValueError, 'Final report requires'):
            ASSEMBLER.assemble(spec)

    def test_draft_not_promoted_to_final(self):
        spec = {**self.spec, 'phase': 'final', 'draft': True}
        with self.assertRaisesRegex(ValueError, 'still marked draft'):
            ASSEMBLER.assemble(spec)

    def test_duplicate_capture_rejected(self):
        spec = {**self.spec, 'captures': [*self.spec['captures'], self.spec['captures'][0]]}
        with self.assertRaisesRegex(ValueError, 'Duplicate primary'):
            ASSEMBLER.assemble(spec)

    def test_native_primary_rejected(self):
        capture = ASSEMBLER.load(ASSEMBLER.location(self.spec['captures'][0]['path']))
        capture['shots'][0]['weatherMode'] = 'native'
        path = self.directory / 'native-primary-fixture.json'
        path.write_text(json.dumps(capture))
        spec = copy.deepcopy(self.spec)
        spec['captures'][0]['path'] = rel(path)
        with self.assertRaisesRegex(ValueError, 'matched inputs'):
            ASSEMBLER.assemble(spec)

    def test_primary_pose_change_rejected(self):
        capture = ASSEMBLER.load(ASSEMBLER.location(self.spec['captures'][0]['path']))
        capture['shots'][0]['poseError']['camera'] = 0.1
        path = self.directory / 'pose-primary-fixture.json'
        path.write_text(json.dumps(capture))
        spec = copy.deepcopy(self.spec)
        spec['captures'][0]['path'] = rel(path)
        with self.assertRaisesRegex(ValueError, 'primary pose'):
            ASSEMBLER.assemble(spec)

    def test_changed_baseline_sha_rejected_without_editing_baseline(self):
        real_load = ASSEMBLER.load
        def changed_manifest(path):
            result = real_load(path)
            if path == ASSEMBLER.BASELINE / 'manifest.json':
                result['images'][0]['sha256'] = '0' * 64
            return result
        with patch.object(ASSEMBLER, 'load', changed_manifest):
            with self.assertRaisesRegex(ValueError, 'SHA-256 mismatch'):
                ASSEMBLER.assemble(self.spec)

    def test_report_preserves_counts_and_nonacceptance(self):
        result = ASSEMBLER.assemble(self.spec)
        self.assertFalse(result['releaseAccepted'])
        self.assertEqual(result['criterionCounts'], dict(Counter(c['status'] for c in self.reviewer['criteria'])))
        self.assertEqual(len(result['shots']), 10)
        self.assertEqual(len(result['agents']), 10)
        self.assertEqual(result['systemGateCount'], 7)
        self.assertIn('not a streaming-speed comparison', result['shots'][6]['comparisonNote'])

    def test_slider_script_parses(self):
        result = subprocess.run(['node', '--check'], input=BUILDER.SCRIPT + BUILDER.PORTABLE_SCRIPT, text=True, capture_output=True)
        self.assertEqual(result.returncode, 0, result.stderr)


class Inspector(HTMLParser):
    def __init__(self, folder, expected_refs=None):
        super().__init__(convert_charrefs=True)
        self.folder, self.expected_refs = folder, expected_refs
        self.refs, self.ids, self.ranges, self.labels, self.outputs = [], [], [], [], []
        self.criteria, self.gates, self.owners = [], [], []
        self.images = self.comparisons = 0
        self.inline_bytes = 0
        self.portable_keys = {}
        self.portable_image_keys = {}
        self.portable_data_text = ''
        self.reading_portable_data = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'script' and a.get('id') == 'portable-asset-data':
            self.reading_portable_data = True
        if 'id' in a:
            self.ids.append(a['id'])
        if tag == 'article' and 'data-comparison' in a:
            self.comparisons += 1
        if tag == 'input' and a.get('type') == 'range':
            assert a.get('aria-label') and a.get('aria-describedby')
            assert a.get('min') == '0' and a.get('max') == '100'
            self.ranges.append(a['id'])
        if tag == 'label':
            self.labels.append(a.get('for'))
        if tag == 'output':
            self.outputs.append(a.get('for'))
        if 'data-criterion' in a:
            self.criteria.append(a['data-criterion'])
        if a.get('data-gate-kind') == 'system':
            self.gates.append(a['data-gate'])
        if 'data-owner' in a:
            self.owners.append(a['data-owner'])
        if tag == 'img':
            assert a.get('alt') and a.get('width') and a.get('height')
            self.images += 1
        for attr in ['src', 'href']:
            if attr not in a:
                continue
            value = a[attr]
            if self.expected_refs is None:
                assert value.startswith('#') or (self.folder / value).is_file(), 'Broken local link: ' + value
                self.refs.append((attr, value))
            else:
                expected_attr, expected_value = self.expected_refs[len(self.refs)]
                assert attr == expected_attr
                if expected_value.startswith('#'):
                    assert value == expected_value
                elif attr == 'href':
                    assert value == '#portable-downloads'
                    assert a.get('data-portable-path') == expected_value
                    self.portable_keys[a['data-portable-file']] = expected_value
                else:
                    assert value.startswith('data:') and ';base64,' in value, 'Standalone has nonembedded reference'
                    decoded = base64.b64decode(value.split(';base64,', 1)[1], validate=True)
                    assert hashlib.sha256(decoded).hexdigest() == BUILDER.digest(self.folder / expected_value), 'Embedded bytes differ'
                    self.inline_bytes += len(decoded)
                    self.portable_image_keys[a['data-portable-key']] = expected_value
                self.refs.append((attr, expected_value))

    def handle_endtag(self, tag):
        if tag == 'script':
            self.reading_portable_data = False

    def handle_data(self, data):
        if self.reading_portable_data:
            self.portable_data_text += data

    def finish(self):
        assert self.comparisons == 10
        assert len(self.ranges) == 10 and set(self.ranges).issubset(self.labels) and set(self.ranges).issubset(self.outputs)
        assert len(self.ids) == len(set(self.ids)), 'Duplicate HTML id'
        assert len(self.criteria) == 40 and len(set(self.criteria)) == 40
        assert set(self.gates) == {f'S{i}' for i in range(1, 8)} and len(self.gates) == 7
        assert set(self.owners) == {str(i) for i in range(1, 11)} and len(self.owners) == 10
        for attr, value in self.refs:
            if value.startswith('#'):
                assert value[1:] in self.ids, 'Broken in-page target: ' + value
        if self.expected_refs is not None:
            assert len(self.refs) == len(self.expected_refs)
            assets = json.loads(self.portable_data_text)
            for key, name in self.portable_keys.items():
                asset = assets[key]
                assert asset['path'] == name
                if asset['image']:
                    assert self.portable_image_keys[key] == name
                else:
                    decoded = base64.b64decode(asset['base64'], validate=True)
                    assert hashlib.sha256(decoded).hexdigest() == BUILDER.digest(self.folder / name)
                    self.inline_bytes += len(decoded)


def validate_package(directory):
    folder = directory / 'report'
    normal = Inspector(folder)
    normal.feed((folder / 'index.html').read_text())
    normal.close()
    normal.finish()
    portable = Inspector(folder, normal.refs)
    with (directory / 'fidelity-review.html').open() as stream:
        while chunk := stream.read(262144):
            portable.feed(chunk)
    portable.close()
    portable.finish()
    manifest = BUILDER.load(folder / 'evidence-manifest.json')
    for image in manifest['images']:
        assert BUILDER.image_info(folder / image['packaged'], image['sha256']) == (image['width'], image['height'])
    assert len([i for i in manifest['images'] if i['role'] in ['before', 'after']]) == 20
    with zipfile.ZipFile(directory / 'fidelity-review.zip') as archive:
        assert archive.testzip() is None
        for name in archive.namelist():
            local = folder / Path(name).relative_to('everwild-fidelity-review')
            assert hashlib.sha256(archive.read(name)).hexdigest() == BUILDER.digest(local)
        for record in manifest['files']:
            assert BUILDER.digest(folder / record['packaged']) == record['sha256']
            assert hashlib.sha256(archive.read('everwild-fidelity-review/' + record['packaged'])).hexdigest() == record['sha256']
    result = {'status': 'PASS', 'scope': 'Static HTML, evidence hashes, decoded inline bytes and ZIP bytes; no browser launched', 'comparisons': 10, 'criteria': 40, 'systemGates': 7, 'ownerNotes': 10, 'images': normal.images, 'htmlReferences': len(normal.refs), 'inlineDecodedBytesIncludingRepeatedLinks': portable.inline_bytes, 'portableFileBytes': (directory / 'fidelity-review.html').stat().st_size}
    (directory / 'static-validation.json').write_text(json.dumps(result, indent=2) + '\n')
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--directory', help='Validate an already assembled report')
    parser.add_argument('--fixture', action='store_true', help='Build a labelled historical report-tooling-validation fixture')
    args = parser.parse_args()
    result = unittest.TextTestRunner(verbosity=2).run(unittest.defaultTestLoader.loadTestsFromTestCase(Contracts))
    if not result.wasSuccessful():
        raise SystemExit(1)
    if args.fixture:
        directory = WORK / 'report-tooling-validation'
        spec = fixture(directory)
        review = ASSEMBLER.assemble(spec)
        (directory / 'review.json').write_text(json.dumps(review, indent=2) + '\n')
        (directory / 'report-input.json').write_text(json.dumps(spec, indent=2) + '\n')
        for name in ['acceptance-matrix.json', 'replay-inputs.json']:
            shutil.copyfile(WORK / name, directory / name)
        print(json.dumps(BUILDER.build(rel(directory)), indent=2))
        print(json.dumps(validate_package(directory), indent=2))
    elif args.directory:
        print(json.dumps(validate_package(BUILDER.location(args.directory)), indent=2))


if __name__ == '__main__':
    main()
