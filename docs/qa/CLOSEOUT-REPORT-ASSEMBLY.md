# Reclaimed-county closeout report

`tools/build-closeout-review.py` creates an offline ten-view report comparing the
candidate archived at `46cce27` with an explicitly selected closeout candidate.
It packages unchanged PNG bytes. It does not choose the newest capture, judge
visual acceptance, merge source or deploy the game.

The input JSON must contain:

- `outputDirectory`: a separate repository artifact directory.
- `previousManifest`: `{path, sha256}` for the preceding report's image manifest.
  Its ten `role: "after"` images become the new before images.
- `previousReviewer`: `{path, sha256}` for the preceding independent review.
  The forty original acceptance conditions and required evidence are preserved.
- `reviewer`: `{path, sha256}` for the fresh independent finalized review. It
  supplies `criteria` (40), `newCriteria` (N1–N10), `stageVerdicts` (S1–S7), the
  separate shader/functional/streaming/hardware gates and `releaseAccepted`.
  Finalized means the review is complete, not that all items pass.
- `captures`: explicit `{path, sha256, views, expectedShotIds, buildProvenance: {path, sha256}}`
  records. Each selected capture must be complete and error-free, and each build
  must have stable source during compilation. The reviewer must cite each exact
  selected primary PNG hash. `expectedShotIds` lists every expected shot in order,
  including controls, from the capture input. A timestamp written during cleanup
  cannot make a stopped batch complete. Exactly ten original views are required.
- `alternatives`: optional `{path, sha256, view, label, context,
  captureEvidence: {path, sha256}}` records. Nearby views in the selected capture
  metadata are included automatically. Extra controls must be labelled after-only
  and explain different weather, camera or source versions.
- `notes`: five implementation notes as `{path, sha256, label}` records.
- `evidence`: optional compact `{path, sha256, label}` records, including rejected
  iterations and measured limits. These are copied exactly, without recursively
  duplicating the previous report's large raw evidence bundle.
- `summary` and `releaseNotice`: plain text describing the actual state.

All file references require explicit hashes. Do not refresh an existing reference
silently after a rejected run; select its correction and preserve the reason.

```sh
python tools/build-closeout-review.py --input artifacts/fidelity-closeout-2026-11-05/report-input.json --validate-only
python tools/build-closeout-review.py --input artifacts/fidelity-closeout-2026-11-05/report-input.json
python tests/closeout-report.py --input artifacts/fidelity-closeout-2026-11-05/report-input.json
```

The output directory contains `report/index.html`, `closeout-review.html`
(self-contained), `closeout-review.zip`, and `report-artifacts.json` with sizes
and hashes. The ZIP contains only the normal report and its selected files;
extract it and open `everwild-closeout-review/index.html`.

Browser verification reuses the original report harness:

```sh
FIDELITY_REPORT_URL=http://127.0.0.1:PORT \
FIDELITY_REPORT_PORTABLE=closeout-review.html \
FIDELITY_REPORT_NEW_CRITERIA=10 \
FIDELITY_REPORT_RESULT=artifacts/fidelity-closeout-2026-11-05/report/browser-validation.json \
node tools/verify-fidelity-report.cjs
```

Serve the output directory once over loopback if the managed browser blocks
`file://`. The harness checks the normal report and then disconnects the
self-contained page from the network to test offline interaction. It verifies
all ten sliders, keyboard controls, 20 decoded primary images, 40 original and
ten new criteria, seven gates, mobile overflow, and the exact bytes of a
downloaded evidence file while the standalone page is offline.

Only the final report ZIP and concise summary belong in the audit branch.
Contract fixtures under `artifacts/.../report-fixture` are test data, never a game
review or release artifact. For the user, provide a GitHub download link while
signed into the repository account; workspace-only links failed previously.
