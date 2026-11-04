# Natural forks and scenic county roads

Date: 2026-11-04. Supersedes the first county layout's point-connected junctions.

## Changes

The initial graph connected road centrelines but did not provide turning paths.
The offline refiner now trims approaches and inserts 132 tangent-continuous
movements. Three-arm junctions split into sweeping branches; four-arm crossings
keep their through routes and add curved turning lanes. Both highway terminals
are Y forks. Curved cross-county alignments replace long rectangular-grid edges.

The four highway interchanges retain sixteen entrance/exit ramps. Their heights
are continuous after the curves are split, and each overpass has more than
6.5 m clearance above the highway. Shared junction elevation groups prevent
steps between adjoining roads. Turn paths and ramp rail openings are baked.

Bracken Lakeside Drive follows the lake and crosses its inlet. Mere Reservoir
Shore Road follows the south shore close to the water on graded earth. Black
Fell Ridge Road crosses a gully on a supported viaduct, with roughly 38 m of
clearance at its centre. Countryside detours connect through curved forks.
All twelve destination plans and region samples remain byte-identical.

## Checks

- Connected graph: 275 nodes, 405 road pieces, no accidental degree-one ends.
- Approximately 886.6 km of trunk, connecting roads and turn paths.
- Maximum baked road grade 6.5%; minimum turn radius approximately 82 m.
- All 132 turning movements checked for continuity at both endpoints.
- Every junction checked for duplicate pavement; every ramp checked for rail
  obstructions. Rendering and collision use the same clipped road cells.
- Both terminal forks checked for asphalt coverage beyond the trunk bounds.
- All highway overpasses checked for clearance; inlet and viaduct deck spans,
  viaduct piers, grounded reservoir road, water recovery and cache limits checked.
- Nine continuous Jolt drives cover 18.56 km: the interchange in both directions
  at 40 km/h, regional bends at 72 km/h, both terminal forks, the inlet bridge,
  viaduct, reservoir road and a countryside turn. All complete without recovery
  or emergency collision rebuilds after settling. Maximum path error: 0.47 m.
- 65 quick regression checks and the production build pass.

Logs: `artifacts/county/driving.json`, `artifacts/county/review.json`.

## Visual corrections

Actual browser captures caught two problems beyond the graph checks. Infinite
highway clipping removed asphalt beyond the new finite endpoints; the baker now
clips only where the highway exists, and paint respects the same boundary.
The first viaduct profile followed the gully too closely; its vertical alignment
now carries the road above the valley with supporting piers. Shore roads use
ground grading, with bridge decks reserved for actual water crossings.

The ImageGen study was made and inspected before geometry work. It is stored
separately at `docs/art-direction/references/scenic-roads-reference.png`.
The public review uses actual game frames at 1200 × 750, not generated images.
Elevated/side views are diagnostic cameras. The weather is frozen to a wet,
overcast phase for review; production weather rules are unchanged.

## Performance and limits

Road design and polygon clipping remain offline. Runtime junction grading is
spatially indexed. The existing 121-chunk resident budget and 4,096-cell LRU
remain unchanged. Atlas transfer grows from approximately 3.3 to 4.14 MB gzip.

This is a geometry and gameplay validation, not a hardware frame-rate benchmark.
Captures use Chromium SwiftShader. Warm collision preparation still had slices
up to 67 ms in the shared CPU environment, so this does not establish hitch-free
driving. The existing Vite large-chunk warning remains. Full visual inspection
of every kilometre and every driving direction has not been performed.
