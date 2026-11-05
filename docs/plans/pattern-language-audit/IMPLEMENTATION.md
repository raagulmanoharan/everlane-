# Pilot implementation evidence

This is a chronological work log. Early pending states describe those stages;
[RESULTS.md](RESULTS.md) and [PROGRESS.json](PROGRESS.json) contain the final status.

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

## Fresh foundation checks and demonstrated defect

A02 selection-safety checks passed on `candidate-stable-r1`: missing validation,
modified atlas bytes, active/ancestor paths and escaping symlinks are rejected.
A complete cloned candidate was published to a temporary test root, selected,
selected again idempotently and rolled back to the exact original pointer. The
real game selection remained `/world/mere-v2`. The independent full bake is
being checked separately under `full-bake-r1`; it is not selected.
An earlier candidate trial ran the four validators successfully but its seal was
correctly rejected because source files changed while validation ran. That trial
is not an accepted release.

A03 migration passed for all **33,377** complete lot records. The insertion/removal
fixture retained the complete inputs of the other **33,376** records, including
numeric appearance seeds, dimensions, facade and dressing. Current numeric seeds
are preserved; new parcels use address-local independent random channels.

Fresh atlas drives (ordinary analogue steering/pedals, production Jolt vehicle):

| Site | Each direction | Maximum tracking error | Recoveries | Emergency collider builds |
| --- | --- | --- | --- | --- |
| Lighthouse | 1.865 km | 0.630 m | 0 | 1 at startup, unchanged during travel |
| Observatory | 2.604 km | 0.566 m | 0 | 1 at startup, unchanged during travel |

These cover existing primary through itineraries, not the required new visitor
route, stopping manoeuvres, all photo pockets or native camera/visual acceptance.
The Observatory's deliberate interior recovery check remains a separate case.
The current road-engineering suite also completed twelve drives/3.928 km with
maximum error **1.373 m**, not the historical audit's 0.257 m. Software/concurrent
CPU slice timings are diagnostic only, not hardware frame-rate measurements.

The first fresh native browser attempt failed during initial world loading:
`journey-wayfinding.js` emitted `↶`, unsupported by the font-independent arrow
renderer. A backward destination now reuses the existing down-arrow shape with
its explicit RETURN/JUNCTION BEHIND wording. The actual atlas sign compatibility
check exercises **222 faces across twelve sites** and passes. No new visual
asset was created. The failed capture run is retained and labelled failed;
`native-baseline-r2` is the fresh post-repair attempt. This defect was found in
actual gameplay rather than inferred from the historical audit.

A02 independent full bake completed and passed the four candidate checks. The same missing/altered-output and exact rollback tests passed on this fully baked candidate (`full-bake-r1/selection-safety.json`). Neither atlas was selected for the game. Subsequent source edits intentionally invalidate old selection seals; historical test results remain valid only for their recorded source hashes.

## A04 — selective layout rebuilding

`rebuild-frozen-sites.mjs` reads the current authored specification at the exact
frozen address. It updates journey geometry/indexes, graded foundations and
affected clue clearances in an isolated candidate, invalidates old selection
validation, and records before/after dependency hashes. Unknown IDs are rejected.
It performs no placement search. The regression fixture rebuilt North Meridian
and proved the other eleven complete site records unchanged, every frozen
address field unchanged, and new foundation centres supported at the site datum.
Candidate validation remains mandatory before activation.

The full A02 rebake also preserves all **33,377** registry lot records exactly;
this equality is now enforced by candidate validation, so editing the registry
without rebaking cannot produce a selectable candidate.

The full rebake drift was diagnosed: all position, elevation, station and tangent
scalars are identical; only 83,338 legacy guardrail flag scalars differ, alongside
two distant clue positions. Site-only rebuilding therefore updates serialized
site roads/foundations and persisted selected clues directly, preserving every
county road/terrain buffer byte for byte. The regression fixture confirms this
(`selective-rebuild-r2.log`). Both complete Observatory directions still pass
after frozen-address rebuilding, with no recovery and no additional emergency
collider builds during travel. This does not accept the later visitor redesign.

The current existing quick suite passed all **107** checks. Historical audit
counts of 70 checks are not the current suite size.

## A05–A07/A09 — fresh evidence and scoped designs

The recovered proposal is now checked against 24 actual native-camera destination
frames, three Mere City street frames and the real map UI. Full observations and
capture limitations are in FRESH-OBSERVATIONS.md. Lighthouse now additionally has
matched entry/photo/exit views in nonwinter day/dusk/night, all inspected, and
ordinary-control photo-stop/reverse-out/return drives in both travel directions.
No speculative lighthouse road rebuilding was justified. Preserve its inland
working-basin story and all frozen coordinates.

PILOT-LAYOUTS.md records the selected two Mere parcel IDs and the North Meridian
visitor/service hierarchy. The ImageGen concept is in the art-direction reference
folder, explicitly distinguished from gameplay. No expansion locations are edited.

## Greyboxes in progress (A08/A10)

Candidate: `artifacts/pattern-language-pilots-2026-11-05/pilot-design-r1/atlas`.
The active asset pointer remains `/world/mere-v2`. Neither merge nor deployment
has occurred. Build civic candidate data with `tools/world/build-civic-pilot.mjs
--workspace <candidate>`; `inputs/site-revisions.json` opts North Meridian into
`north-reception-v1`, then the selective rebuild updates its roads/foundations/clues.
A full county rebake is unnecessary for these local changes.

North now has a ~2.080 km visitor itinerary and a ~2.613 km optional instrumentation
itinerary including receiving-road leads, each physically driven in both directions.
The visitor photo stop and ordinary reverse-out also pass in both directions.
They use the real Jolt car, terrain, colliders and pedal/steering inputs; no teleports
between stages and no recovery. Startup collider construction remains separately
reported. These do not yet satisfy native UI, final lighting or first-player gates.

Mere's first approximate orientation caused the route to hit the avenue pavement;
that failure is retained in `mere-greybox-forward.log` / `mere-greybox-reverse.log`.
The orientation was corrected to the baked tangent. Both revised stop/reverse/exit
journeys pass. The first native views exposed a weak cafe/court relationship and
an unconnected grass strip, so the second greybox brings the cafe forward, moves
the stopping bay to frame both fronts, and joins it to the court with paving.
Current physical evidence: `mere-greybox-*-r3.log`.

`tests/pilot-layouts.mjs` verifies all 12 frozen addresses, 11 untouched sites,
33,375 untouched complete parcel records, unchanged county geometry, and a 1.3 m
swept corridor against actual building colliders. It is a targeted structural check,
not a substitute for driving or visual acceptance.

The court originally clipped overlapping paving at streaming time. An isolated
construction probe measured 178.48 ms total / 22.21 ms maximum generator slice.
Those values are from the development tool transcript, not a hardware frame-rate
benchmark. Clipping is now baked into the isolated manifest; the same construction
probe measured 14.87 ms total / 7.76 ms maximum slice (`civic-baked-cost.json`).
Native resource/revisit acceptance remains A17, and is not claimed from this probe.
