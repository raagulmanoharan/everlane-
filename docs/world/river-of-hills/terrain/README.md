# River of Hills: mapped surroundings

7 November 2026. Follow-up to the measured road at commit
`52759a04a2c8d4373d8292ee15c789b1ecdc26ce`, on `feature/river-of-hills`.
This is a local, tested terrain import; no merge or deployment.

## What is real geographic data

The location is **CA 78 / Ben Hulse Highway, beside Buzzards Peak Wilderness,
Imperial County, California**, not the separate Texas Dip filming location.
The [USGS topographic map](usgs-topo.png) shows a rugged ridge system east of
this stretch, branching gullies, and broader washes/alluvial ground to the west.
The old game only used measured bank samples within 96 m of the road. The new
field replaces the generic relief over a wider bounded area using **USGS 3DEP**:

- **12 × 12 km regional grid**, 32 m spacing, 376 × 376 Float32 samples.
- **4 × 4 km local grid**, 8 m spacing, 501 × 501 samples.
- Projected **UTM zone 11N, EPSG:32611**; heights in metres. Point-query source
  metadata identifies NAVD 88 vertical datum. Acquisition/publication dates are
  retained in the [independent checkpoint responses](checkpoints.json).
- Export pixel centres are registered explicitly, with north-to-south raster
  rows. No horizontal or vertical relief exaggeration is applied.
- [Pinned source metadata](source.json) includes full repeatable export URLs,
  TIFF and unpacked-grid SHA-256 hashes, extent, sampling and projected road
  alignment. The two compressed source grids are committed beside it.

The maps and elevation data were inspected before implementation. The
[ImageGen reference](concept.png) was generated first, as required by AGENTS.md.
**It is concept art, not a gameplay image, elevation source or accuracy claim.**
Neither the topographic map nor third-party film photographs become game textures.

## Adaptations to fit the existing county

This is a geographically informed transplant, **not a survey-exact replica of
all California scenery**. The actual elevation field is rigidly rotated and
translated to the existing road's midpoint/tangent. The source north axis maps
correctly into the game's coordinate system; east/west sides are not mirrored.
A constant **−165.3249 m vertical datum shift** matches the county's height range
without scaling ridge heights or distances.

The existing road's horizontal alignment and its previously documented ~−0.85%
vertical connection correction remain intact. Its alignment differs from the
source road by mostly a few metres, up to **47.48 m near the core's first end**.
The 96 m measured bank treatment is retained as the innermost road adaptation.
The rigid regional terrain therefore does not pretend to survey every road edge.

The two elevation resolutions blend smoothly from 1.6–2 km from the source
anchor. The regional field blends back to the county from 4.5–6 km. A baked
preservation mask retains neighbouring roads and frontage support surfaces:
180 m hold distance with a smooth transition to 800 m, plus protected frozen
sites and lake shores. This changes the source landforms within those sleeves;
it does not move existing destinations, remove roads or hide cliffs under asphalt.
Of the regional mask's samples, 40,407 are unmodified source influence, 66,577
are partial blends and 34,392 retain the county. The outer edge blend is additional.

**Beyond this 12 km square, the horizon remains fictional county terrain.**
Vegetation, rock props, wet materials and gloomy weather reuse the game's assets;
this task does not recreate individual California bushes or sunny conditions.

## Before/after evidence

![Shared terrain field before and after](evidence/relief-comparison.png)

This diagnostic samples the actual shared height field with identical elevation
scales; it is **not a gameplay capture**. Yellow identifies River of Hills. Grey
lines identify the county roads whose surroundings must retain safe connections.

Actual native WebGPU captures use the same 960 × 540 viewport, ordinary cockpit
and chase rigs, fixed nonwinter weather and inspection addresses:

| View | Before | After |
| --- | --- | --- |
| Forward crest | [Capture](evidence/before/crest-forward-canvas.png) | [Capture](evidence/after/crest-forward-canvas.png) |
| Return cockpit | [Capture](evidence/before/ridge-cockpit-canvas.png) | [Capture](evidence/after/ridge-cockpit-canvas.png) |
| Return valley | [Capture](evidence/before/valley-return-canvas.png) | [Capture](evidence/after/valley-return-canvas.png) |

The generic near/middle slopes change; broad washes and irregular drainage now
come from the measured field. The road and foreground shoulders remain stable.
The native wide field of view and fog make these changes less conspicuous than
in a relief map. Distant fictional peaks and stylized groundcover remain visible;
these captures do **not** establish a photographic match to the scouting images.
The capture receipts record unchanged source during each run, candidate hashes,
camera poses, weather and resource counters. QA placement is inspection setup,
not evidence of a continuously driven journey.

## Validation

- [Geography checks](evidence/geography-checks.json): seven independent USGS
  point-query comparisons; maximum difference **3.886 m** at regional 32 m
  interpolation, **0.074 m** at the tested local 8 m positions. This is sampling
  agreement, not the vertical accuracy of the survey itself.
- Analytic grid tests verify metre spacing, pixel-centre interpolation and row
  orientation. Resolution and outer blends show at most 0.0011 m change across
  the tested 2 mm seam probes. Missing, malformed and NaN buffers fail closed.
- **89,385 probes across 2,190 nearby road records** retain their baseline bank
  heights exactly. All twelve site records, road point bytes, graph, parcels,
  clues, rivers, lakes and the measured road profile are unchanged.
- Both the browser gzip loader and Node reader produce the same terrain values.
  Rendering, backdrop, map and Jolt ground sampling consume this shared field;
  there is no render-only displacement.
- [Six complete physical drives](evidence/driving.json): receiving road → full
  hills section → onward connection, **2.784 km each**, both directions at
  cruising, standard full throttle and optional crest-test settings. No recovery,
  emergency collision build, teleport or velocity injection. Peak speeds remain
  224.5/218.9 km/h in the stress tune. All runs finish with four wheel contacts.
  These are production Jolt runs, **not continuous rendered hardware-GPU footage**.
  No flight occurred on the measured hills, as in the preceding version.

## Cost and reproducibility

The import adds **2,135,012 raw bytes**, **1,524,612 gzip bytes**, three bounded
arrays and constant-time sampling during existing terrain construction. It adds
no terrain mesh layer, light, shader pass, texture asset, per-frame animation or
runtime map-service request. Existing vegetation can respond to the new slopes,
so draw/triangle counts need not be identical. In the three matched captures,
draw calls change by −2, +3 and 0; triangle counts increase by about 0.5–0.8%.
The captures use SwiftShader: **hardware FPS parity has not been measured**.

Use pinned sources for deterministic builds:

```sh
node tools/world/candidate-atlas.mjs init --workspace /tmp/river-terrain-candidate
node tools/world/bake-river-terrain.mjs --workspace /tmp/river-terrain-candidate
COUNTY_ATLAS_ROOT=/tmp/river-terrain-candidate/atlas node tests/river-terrain.mjs
COUNTY_ATLAS_ROOT=/tmp/river-terrain-candidate/atlas node tests/river-of-hills.mjs
COUNTY_ATLAS_ROOT=/tmp/river-terrain-candidate/atlas node tests/river-of-hills-driving.mjs
node tools/world/candidate-atlas.mjs validate --workspace /tmp/river-terrain-candidate
node tools/world/candidate-atlas.mjs select --workspace /tmp/river-terrain-candidate
```

Begin from the preceding road release
`63bc37b932ad1624abb430546993cb4457db8c8feba5b764c7f0f8712dae89d2`.
The importer refuses to overwrite an existing terrain import. The candidate
workflow seals source/data hashes, selects a new immutable release locally and
writes a rollback receipt. `candidate-atlas.mjs rollback` restores the old pointer.
Existing saves/photos need no migration.

Optional fresh acquisition is authoring-only:
`python tools/world/fetch-river-terrain.py --output /tmp/new-usgs-terrain`.
It requires `numpy`, `pyproj` and `tifffile`, validates the returned grid, and only
writes a new directory outside public. Review new data before replacing the
committed source grids/checkpoints; the service may update its mosaic.

USGS 3DEP and USGS topographic mapping are credited US government sources.
Road alignment © OpenStreetMap contributors, ODbL 1.0, as recorded in the parent
[source record](../source-data.json) and game credits. Generated concepts and
actual captures are labelled separately throughout.

## Final release receipt

Selected local immutable release:
`8bf9e74d29bad807c0532bbf1bba763945e6dc354958e453c47e85f8470423d2`.
[Full candidate seal](evidence/bake-validation.json) ·
[County test output](evidence/county-validation.txt) ·
[Rollback receipt](evidence/rollback.json).

County-atlas, county-districts, road-engineering and road-engineering-driving
all passed. The latter includes twelve additional complete connection drives
(3.93 km total), zero recoveries. The separate
[terrain fidelity gate](evidence/terrain-fidelity.json) inspected 6,208 cells
and 51,886 lane probes, with **zero ground intrusion** and no failures.
The production build passed; existing large-bundle, Jolt externalization and
optional landing-asset resolution warnings remain.

Additional actual native camera inspections:
[East-facing ridge](evidence/sides/mapped-ridge-canvas.png) ·
[West-facing wash](evidence/sides/mapped-wash-canvas.png) ·
[Capture receipt](evidence/sides/capture.json).
These confirm the shared terrain is rendered without an obvious import edge,
while also exposing the remaining stylized groundcover and fictional distant
horizon. The default fog limits visibility into the finer drainage. No claim of
complete photorealism, continuous rendered journeys or hardware FPS is made.
External radio services were disabled in the capture harness, not evaluated as
application failures. Native camera/input, photography and radio implementations
are unchanged; historical-gallery reload was not repeated for this terrain pass.
