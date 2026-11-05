# Fidelity report assembly

The report tools package evidence. They do not decide visual acceptance, select
the newest capture automatically, change source, or imply deployment.

## Inputs and ownership

- Root supplies the final capture JSONs and the production build provenance that
  produced each capture. The association is declared explicitly; a PNG alone
  cannot prove which compiled bundle rendered it.
- The independent reviewer supplies all forty original criteria (`01.1` through
  `10.4`), system gates `S1` through `S7`, and the separate shader, driving,
  streaming and hardware verdicts. A completed review must set `finalized: true`
  or `reportStage: "final"`. This means the review is final, **not** that every
  gate has passed. Blocked hardware performance remains blocked in the report.
- `tools/fidelity-report-content.json` maps actual interventions to each view and
  lists all ten implementation notes. Several owners contribute to each view.
  Source descriptions never replace the reviewer’s evidence-based verdicts.

Do not change `artifacts/reality-audit-2026-11-04` or the preserved
`artifacts/fidelity-execution-2026-11-04/round2-report`. In particular, two earlier
supporting evidence files were overwritten by later work: `terrain-rail-tests.json`
and `agent-10-arena-ownership.json`. Their archived round2 reviewer hashes must
not be silently refreshed. The final reviewer must cite the final frozen files.

## Explicit input manifest

Create a new JSON file, for example
`artifacts/fidelity-execution-2026-11-04/report-final-input.json`. The following
is a schema example, not a ready-to-run claim that these files exist:

```json
{
  "phase": "final",
  "outputDirectory": "artifacts/fidelity-execution-2026-11-04/final-report",
  "reviewer": {
    "path": "artifacts/fidelity-execution-2026-11-04/reviewer/FINAL-FROZEN-REVIEW.json",
    "sha256": "EXACT_REVIEWER_FILE_SHA256"
  },
  "provenance": [
    {"path": "artifacts/fidelity-execution-2026-11-04/FINAL-BUILD-PROVENANCE.json"}
  ],
  "captures": [
    {
      "path": "artifacts/fidelity-execution-2026-11-04/captures/FINAL-CAPTURE/capture-01-02-03-04-05.json",
      "buildProvenance": "artifacts/fidelity-execution-2026-11-04/FINAL-BUILD-PROVENANCE.json",
      "views": ["01-city-night", "02-flyover-under", "03-highway-exit", "04-mountain-viaduct", "05-coastal-bridge"]
    },
    {
      "path": "artifacts/fidelity-execution-2026-11-04/captures/FINAL-CAPTURE/capture-06-07-08-09-10.json",
      "buildProvenance": "artifacts/fidelity-execution-2026-11-04/FINAL-BUILD-PROVENANCE.json",
      "views": ["06-village-dusk", "07-forest-arrival", "08-wet-badlands", "09-lighthouse-night", "10-sad-hill"]
    }
  ],
  "alternatives": [],
  "rejectedIterations": [],
  "measurements": [],
  "candidateLabel": "Source and compiled hashes in the linked frozen build provenance",
  "limitations": []
}
```

Every evidence reference accepts a `sha256` field. After assembly, all selected
references have fixed hashes, and packaging rejects any later mutation. The
reviewer’s evidence must identify the exact selected primary PNG hash for every
view. An empty `errors` array in the selected capture logs is required for final
mode. Do not erase errors: select a corrected capture and retain the rejected
one as an iteration record.

Capture `nearby` images are included automatically and labelled after-only. Add
native-weather, close-detail and temporal controls explicitly:

```json
{
  "view": "09-lighthouse-night",
  "kind": "detail",
  "key": "pier-contact",
  "file": "artifacts/.../09-keeper-pier-access.png",
  "sha256": "EXACT_PNG_SHA256",
  "label": "Pier contact — after only",
  "context": "Close camera for pier foot and shore contact; not the baseline camera.",
  "captureEvidence": {"path": "artifacts/.../landmark-evidence.json"}
}
```

Allowed alternative kinds: `nearby`, `native`, `detail`, `diagnostic`, `motion`,
`unsettled`. All alternatives are actual PNGs with an explicit purpose and
metadata. Motion evidence can be representative PNGs linked to the full timing
trace; it must not be described as a video or ordinary frame-rate benchmark.

Preserve rejected work and measured limits with these records:

```json
{
  "rejectedIterations": [
    {
      "label": "City entrance support rejected",
      "reason": "Actual upward rays found unsupported step undersides; the final mesh extends below the path while preserving the top and footprint.",
      "evidence": ["artifacts/.../settlement-contact-initial-failure.json", "artifacts/.../settlement-contact-probes.json"]
    }
  ],
  "measurements": [
    {
      "name": "Frozen source geometry contacts",
      "meaning": "Geometric grounding verification, not GPU performance.",
      "evidence": ["artifacts/.../settlement-contact-probes.json"]
    }
  ]
}
```

## Commands

From the repository root:

```sh
python tools/assemble-fidelity-review.py --input artifacts/fidelity-execution-2026-11-04/report-final-input.json --validate-only
python tools/assemble-fidelity-review.py --input artifacts/fidelity-execution-2026-11-04/report-final-input.json
python tools/build-fidelity-report.py --directory artifacts/fidelity-execution-2026-11-04/final-report
python tests/fidelity-report.py --directory artifacts/fidelity-execution-2026-11-04/final-report
```

Output:

- `final-report/report/index.html`: normal offline report with ten accessible
  comparison sliders, labelled alternatives, all forty criteria, seven system
  gates, source notes, resources, limits and rejected iterations.
- `final-report/fidelity-review.html`: self-contained report. Images and linked
  evidence are embedded once as base64 containing the original bytes. No network
  or sibling directory is needed. This file is deliberately larger than the ZIP.
- `final-report/fidelity-review.zip`: ordinary report folder, full raw PNGs and
  evidence; the large inline duplicate is not included in the ZIP.
- `final-report/report/evidence-manifest.json`: every packaged source path, byte
  count and SHA, plus image roles, dimensions and SHA values.
- `final-report/report-artifacts.json`: output hashes/sizes and packaging counts.

The assembler rejects missing/duplicate views, changed baseline images, wrong
dimensions, unmatched weather used as a primary, missing pose checks, stale
evidence hashes, missing owner notes and a final report with an interim review.
View07 remains explicitly labelled as an unsettled baseline versus a completed
candidate when applicable. That image cannot demonstrate faster streaming.

A prepared input marked `draft: true` cannot be assembled in final mode. Root
removes that marker after selecting the completed capture logs and independent
review. This is an evidence-completeness guard, not a user permission step.

## Validation scope

`python tests/fidelity-report.py` runs rejection tests without rendering a game.
`--directory` additionally checks generated HTML IDs, labels, ranges, image alt
text, forty criteria, seven gates, local links, all ZIP bytes and the decoded
standalone resources against the raw report. A browser interaction check should
follow when the root allocates a lightweight browser slot: arrow keys/Home/End,
both buttons, all ten sliders, mobile-width layout, local-file opening and no
network requests. Static success is not a claim that this browser check ran.

Software-renderer snapshots and native-control traces remain separate from
physical desktop-GPU timing. Geometries/textures in renderer memory are object
counts; system-specific recorded bytes are labelled separately. Do not turn
snapshot counters, cached allocations or accelerated physics-route timing into
FPS claims.
