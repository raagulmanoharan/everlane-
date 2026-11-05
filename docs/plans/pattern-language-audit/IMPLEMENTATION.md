# Pilot implementation evidence

The proposal was recovered from `docs/pattern-language-world-plan` at
`caf086c8f8742957e17d3fbfbfca346d84c99136`. Its original three files are retained
unchanged. The earlier missing-files prerequisite is resolved.

Implementation starts from the preserved audit branch, twelve commits ahead of
the proposal's main baseline. No merge or deployment is authorized here.
Task status is tracked separately in `PROGRESS.json`.

## A01 — recoverable baseline and save fixtures

Fresh baseline: 33,377 parcels and twelve sites, versus the proposal's historical
30,825 parcels. All eighteen current atlas files and the complete site plans are
copied into `artifacts/pattern-language-pilots-2026-11-05/baseline/` with SHA-256
hashes. Every parcel has its complete input hash and building-massing hash; the
offline layout, clues, OpenDRIVE and sampled plan inputs are copied as well.
The checkpoint branch remains `checkpoint/pattern-language-preflight-2026-11-05`.

`tests/pilot-save-baseline.cjs` passed using real browser IndexedDB/localStorage
and the production photo-library and discovery-journal modules. A representative
JPEG and its full metadata/hash, plus legacy saved lighthouse/observatory finds,
survived an unchanged page reload. The fixture uses a separate ephemeral browser
context and does not read or change the player's saves. This is not a native
photo-mode/UI acceptance test; A16 still requires that journey-level validation.

The first baseline recorder attempt copied data but failed while obtaining the
Git commit under the command sandbox. That directory is retained as
`baseline-incomplete`, not used as accepted evidence. The completed baseline
records an explicitly supplied full source commit before copying any files.

Reproduction:

```sh
PILOT_SOURCE_COMMIT=$(git rev-parse HEAD) node tools/world/record-pilot-baseline.mjs artifacts/NEW-baseline-directory
# With Vite serving the current checkout on 127.0.0.1:5240:
node tests/pilot-save-baseline.cjs
```

No fresh full-world driving or visual acceptance is claimed by these checks.
A02–A18 remain pending; A19–A22 remain gated by completed pilot acceptance.
