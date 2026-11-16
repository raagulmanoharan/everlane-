# Road character and engine continuity review

> Historical review from 12 November 2026, imported from `34e77f0`. The
> 16 November integration uses its **road changes only**. Its engine subsection
> does not describe the current branch. Fresh integration checks and captures:
> [Varied drives](../../performance/VARIED-DRIVES.md).

Implementation branch: `feature/road-character-engine-2026-11-12`.
Selected immutable release: `/world/releases/0543542763da23acd135eb7c6cf626e7d03aeeb088b07028bdeb586c6142deec`.
[Sealed acceptance receipt](evidence/candidate-validation.json) · [rollback record](evidence/selection-rollback.json).
No merge or deployment was performed for this change.
Baseline: `29d7653713a53f3420f33ebbbe125b192b26ae7f`.
Read the [research and execution plan](PLAN.md) for the design constraints and
retrieved WSDOT, ODOT and FHWA sources.

## What changed

The existing connected county network stays intact. A selective offline pass
re-aligns **180.36 km across 57 road sections**, comprising 85 eligible rural intervals.
It retains the 6,144 km² county, destination identities, frozen site plans, parcels,
discovery migration, clues, River of Hills survey/terrain, city frontages,
roadwork diversions, junctions, ramps and bridge landings.

The design problem was scale: kilometre-wide regional meanders read as straight
lines from the car. Highway, coastal, forest and open-country roads now have
different curve lengths and radius limits. Asymmetric bend sequences are selected
against actual terrain and use smooth position, slope and curvature transitions.
Their heights follow a filtered terrain difference while respecting grades.
Candidates that are too tight, steep, wet, obstructed or make too little driving
difference are rejected. Nearby routes have overlapping movement reservations,
so independently changing two roads cannot pull them into each other.

The recipe modifies the same fixed samples consumed by rendered road cells,
terrain grading, physics, map and route distances. Clipped junction pavement and
engineered spans are protected. Newly curved regional cells receive rail flags;
the existing shared hazard classifier and trunk barrier builder remain responsible
for actual rails. There is no new runtime highway generator, geometry density,
texture package or dynamic routing dependency.

| Main valley highway, sampled at 16 m | Before | Candidate |
| --- | ---: | ---: |
| Distance with radius greater than 6 km | 84.19% | 34.16% |
| Longest such interval | 7.51 km | 3.19 km |
| Minimum measured radius | 1,684 m | 658 m |
| Maximum sampled longitudinal grade | 2.81% | 5.48% |

These are geometry measurements, not a claim that all existing roads have been
rebuilt. Long straight bridge spans, urban streets and protected frontages still
exist deliberately. Their surrounding network, entrances and exits are unchanged.

![Baked alignment comparison; not gameplay](evidence/alignment-comparison.png)

## Iteration and gameplay review

The first candidate changed 173 km. Protecting station-dependent frontages and
roadwork controls reduced the next candidate to 169 km. Its actual opening-drive
capture still read too straight, so that candidate was rejected for visual pacing.
The final pass divides oversized remaining intervals into two unequal bends,
without changing the safe radius floor or adding a kink at their join.

Actual native WebGPU gameplay captures use the production cockpit/chase cameras,
nonwinter overcast conditions and a fixed night condition. Baseline and candidate
follow the same road station with each car centered on its actual road. Positions
are QA placements, not proof of completed rendered journeys. The renderer is
software SwiftShader at 640 × 360; these are composition checks, not high-resolution
visual-fidelity claims or a MacBook performance benchmark. No survey camera or
render simplification is substituted.

| Actual gameplay view | Before | After |
| --- | --- | --- |
| Opening valley drive, chase | ![Before](evidence/before-valley-chase.png) | ![After](evidence/after-valley-chase.png) |
| Coastal link, cockpit | ![Before](evidence/before-coast-cockpit.png) | ![After](evidence/after-coast-cockpit.png) |
| Coastal link, night chase | ![Before](evidence/before-coast-night.png) | ![After](evidence/after-coast-night.png) |

[Baseline capture receipt](evidence/before-capture.json),
[candidate capture receipt](evidence/after-capture.json), and the
[rejected first opening view](evidence/rejected-valley-chase.png).
The screenshot revision improves the opening bend without introducing a sharp
corner, floating surface or new bright road material. Changes are restrained at
these particular camera positions; the measured driving sequence is the stronger
check of steering variation. Existing repeating road-edge walls, modest foliage
silhouettes and distant road readability remain broader art-direction limitations.
The baseline harness had its default label `after`; the explicit atlas root/hash
and added `comparisonRole` identify the actual baseline capture.
The source concepts in `docs/art-direction/references/` are historical ImageGen
art direction, not these gameplay captures. No new visual asset family was made.

## Verification

- [Geometry checks](evidence/geometry.json): unchanged 954,925 road samples,
  destination/site data, graph topology, parcel records, clues, pavement data,
  roadworks, bridges, discovery migration and measured terrain. 1,970 sampled
  physical support/cross-road checks on the revised regional roads pass; maximum
  road-to-ground difference is 0.204 m, including crown/pavement thickness.
- [Six continuous Jolt drives](evidence/drives.json): opening valley route, forest
  route and coastal route in both directions, ordinary steering/throttle inputs,
  no mid-route pose writes or recovery resets. These are physical-only drives,
  not continuously rendered browser journeys. The final set totals approximately
  16 km. Existing county engineering tests separately cover ramp/bridge interfaces.
- The full county atlas check passes: 25,767 road pieces, 14,146 connected nodes,
  48 merges and 29,968 sampled driving-surface checks; maximum sampled terrain
  error 0.035 m. District data and existing road-engineering/driving checks are
  passed in the immutable-release acceptance receipt before selection.
  The 12 existing flyover/rural-entry control drives cover a further 3.93 km
  without recovery resets. The
  previous release is retained for rollback.
- Production build passes with built-in props; no licensed Megascans transfer.
  Existing Vite large-chunk and Jolt Node externalization warnings remain.

## Engine

[Engine continuity in the original commit](https://github.com/raagulmanoharan/everlane-/blob/34e77f0/docs/audio/ENGINE-CONTINUITY.md) describes the recorded texture
AudioWorklet, browser checks and [steady-RPM measurements](evidence/engine-synthesis.json).
The full-recording repeat is removed without adding samples, changing vehicle
physics or raising tyre/weather levels. The existing fallback engine, pause,
disposal and quiet vehicle foley pass their browser tests.

## Recovery and reproduction

Start from the recorded baseline selected by `alignment-recipe.json`, not an
already changed atlas. Keep the candidate outside `public/`:

```sh
node tools/world/candidate-atlas.mjs init --workspace /tmp/road-character-review
node tools/world/road-character.mjs --workspace /tmp/road-character-review
COUNTY_ATLAS_ROOT=/tmp/road-character-review/atlas node tests/road-character.mjs
COUNTY_ATLAS_ROOT=/tmp/road-character-review/atlas node tests/road-character-driving.mjs
node tools/world/candidate-atlas.mjs validate --workspace /tmp/road-character-review
node tools/world/candidate-atlas.mjs select --workspace /tmp/road-character-review
# If needed, before any subsequent selection:
node tools/world/candidate-atlas.mjs rollback --workspace /tmp/road-character-review
```

Do not substitute `world:bake`: it regenerates the historic whole-county source,
whereas this pass deliberately preserves later authored, relocated and measured
release data. `alignment-recipe.json` retains source file hashes, every selected
interval and rejected-candidate counts. Candidate validation binds all source,
input and asset hashes; selection never overwrites the former immutable release.

## Remaining limits

No claim of manually driving every kilometre, hardware FPS parity, subjective
engine approval, or a complete rendered regional journey. Native radio service
availability was excluded from the offline screenshot fixture. Its controls and
network implementation are unchanged. Saved photographs are neither rewritten
nor migrated; all destination IDs/discovery migration records remain unchanged.
