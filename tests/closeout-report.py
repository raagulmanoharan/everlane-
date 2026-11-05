"""Verify a finalized closeout package and reject weakened/mismatched inputs.

Run after build-closeout-review.py. This checks evidence integrity and report
contracts; it never supplies or upgrades an independent visual verdict.
"""
import argparse
import base64
import copy
import hashlib
from html.parser import HTMLParser
import importlib.util
import json
from pathlib import Path
import unittest
from unittest.mock import patch
import zipfile

ROOT = Path(__file__).resolve().parents[1]
module_spec = importlib.util.spec_from_file_location('closeout', ROOT / 'tools/build-closeout-review.py')
report = importlib.util.module_from_spec(module_spec)
module_spec.loader.exec_module(report)


class Tags(HTMLParser):
    def __init__(self, document):
        super().__init__()
        self.tags = []
        self.feed(document)

    def handle_starttag(self, name, attrs):
        self.tags.append((name, dict(attrs)))


class CloseoutContracts(unittest.TestCase):
    def setUp(self):
        self.spec = copy.deepcopy(SPEC)
        self.read = report.read

    def bad_review(self, mutate):
        review = self.read(self.spec['reviewer'])
        mutate(review)
        with patch.object(report, 'read', side_effect=lambda ref: review if ref == self.spec['reviewer'] else self.read(ref)):
            with self.assertRaises(ValueError):
                report.validate(self.spec)

    def test_finalized_explicit_input_validates(self):
        before, selected, review, _ = report.validate(self.spec)
        self.assertEqual(set(before), set(selected))
        self.assertEqual(len(selected), 10)

    def test_draft_input_cannot_publish(self):
        self.spec['draft'] = True
        with self.assertRaises(ValueError):
            report.validate(self.spec)

    def test_unfinished_review_rejected(self):
        self.bad_review(lambda r: r.update(finalized=False))

    def test_missing_original_criterion_rejected(self):
        self.bad_review(lambda r: r['criteria'].pop())

    def test_weakened_acceptance_rejected(self):
        self.bad_review(lambda r: r['criteria'][0].update(passCondition='Looks okay'))

    def test_new_request_cannot_disappear(self):
        self.bad_review(lambda r: r['newCriteria'].pop())

    def test_unjustified_release_acceptance_rejected(self):
        def mutate(r):
            r['releaseAccepted'] = True
            r['hardwarePerformanceGate']['status'] = 'BLOCKED'
        self.bad_review(mutate)

    def test_changed_reviewer_hash_rejected(self):
        self.spec['reviewer']['sha256'] = '0' * 64
        with self.assertRaises(ValueError):
            report.validate(self.spec)

    def test_stopped_batch_with_completion_timestamp_rejected(self):
        self.spec['captures'][0]['expectedShotIds'].append('missing-final-control')
        with self.assertRaises(ValueError):
            report.validate(self.spec)

    def test_image_must_be_cited_by_independent_review(self):
        def strip_hashes(obj):
            if isinstance(obj, dict):
                for k in list(obj):
                    if k.lower().endswith('sha256'):
                        obj[k] = '0' * 64
                    else:
                        strip_hashes(obj[k])
            elif isinstance(obj, list):
                for value in obj:
                    strip_hashes(value)
        self.bad_review(strip_hashes)

    def test_html_has_exact_all_criteria_and_no_external_resources(self):
        document = (OUTPUT / 'report/index.html').read_text()
        tags = Tags(document).tags
        self.assertEqual(sum('data-comparison' in a for _, a in tags), 10)
        self.assertEqual(sum('data-criterion' in a for _, a in tags), 40)
        self.assertEqual(sum('data-new-criterion' in a for _, a in tags), 10)
        self.assertEqual(sum(a.get('data-gate-kind') == 'system' for _, a in tags), 7)
        for _, attrs in tags:
            for key in ('src', 'href'):
                if key in attrs:
                    self.assertFalse(attrs[key].startswith(('http:', 'https:', '//')))

    def test_every_packaged_raw_file_is_exact(self):
        manifest = json.loads((OUTPUT / 'report/evidence-manifest.json').read_text())
        with zipfile.ZipFile(OUTPUT / 'closeout-review.zip') as archive:
            self.assertIsNone(archive.testzip())
            for r in manifest['records']:
                expected = r['sha256']
                self.assertEqual(report.sha(report.location(r['source'])), expected)
                self.assertEqual(report.sha(OUTPUT / 'report' / r['packaged']), expected)
                actual = archive.read('everwild-closeout-review/' + r['packaged'])
                self.assertEqual(hashlib.sha256(actual).hexdigest(), expected)

    def test_standalone_displays_the_exact_same_image_bytes(self):
        normal = [attrs['src'] for name, attrs in Tags((OUTPUT / 'report/index.html').read_text()).tags if name == 'img']
        inline = [attrs['src'] for name, attrs in Tags((OUTPUT / 'closeout-review.html').read_text()).tags if name == 'img']
        self.assertEqual(len(normal), len(inline))
        for filename, embedded in zip(normal, inline):
            self.assertTrue(embedded.startswith('data:image/png;base64,'))
            raw = base64.b64decode(embedded.split(',', 1)[1], validate=True)
            self.assertEqual(raw, (OUTPUT / 'report' / filename).read_bytes())


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', required=True)
    args = parser.parse_args()
    SPEC = json.loads(report.location(args.input).read_text())
    OUTPUT = report.location(SPEC['outputDirectory'])
    suite = unittest.defaultTestLoader.loadTestsFromTestCase(CloseoutContracts)
    result = unittest.TextTestRunner(verbosity=2).run(suite)
    raise SystemExit(0 if result.wasSuccessful() else 1)
