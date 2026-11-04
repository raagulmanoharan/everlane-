# Engineered county roads

This revision follows the user's request to study actual highways, overhead
bridges, flyovers and rural entrances before modelling them. See
[the inspected references](../research/ROAD-ENGINEERING.md) and the separate
[ImageGen concept](../art-direction/references/road-engineering-reference.png).
The public `/review/road-engineering.html` page uses actual renderer captures.

## Changes and review iterations

- Sixteen highway slips have a 220 m parallel approach control on highway grade.
  They use one generous lane with shoulders and no misleading centre divider.
- Mere City and Dunwich flyovers follow the receiving four-lane avenue tangent.
  The first 85 m stay level while the pavement footprints separate, then the
  vertical curve climbs to the deck. An earlier rising-overlap candidate was
  rejected by the pavement audit and corrected geometrically.
- Slabs, three longitudinal girders, parapets, hammerhead caps, bearings and
  approach retaining walls replace the flat-plate appearance. Girders remain
  inside the existing underdeck envelope; pier caps have matching collision.
- The initial plan-view review revealed ten rural arms at Blackwater. Spacing
  109 supplemental accesses along the through alignments removes that knot
  without disconnecting routes. Rounded turns now have sensible neighbouring
  decision points instead of many branches at one anchor.
- Junction corners are filled, clipped and baked into one pavement footprint.
  Surface queries, terrain, collision and vegetation exclusion use the same
  triangular fill. Original lane coordinates are retained for paint. Parcel
  generation checks the full fill so buildings cannot occupy these corners.
- Thirty-eight mixed-surface turns use the existing wet earth transition shader.
  Open road mouths suppress both railing and edge paint. Advance signs separate
  the crosstown route from local streets.
- A zero-length triangle edge exposed unbounded clipping duplication during the
  offline bake. Polygon normalisation fixes it; a regression check verifies
  exact union area and bounded fragments. Repeated cutter geometry is stored
  once in the pavement buffer and decoded only for resident cells.
- The first forest capture exposed an overly broad paved fan. Rural access
  setbacks were reduced to 65 m (85 m for other rural junctions), preserving
  the tangent while bringing the mouth back to a plausible road scale. The
  final entrance drives have a maximum centreline deviation of 0.24 m.

## Verification

Geometry covers 25,767 road paths, 14,146 connected nodes and approximately
3,836 km of paths in the retained 6,144 km² county. Junction turning paths are
included in that length; this is not a unique lane-kilometre claim.

The atlas audit checks connectivity without unexpected dead ends, every turn's
joining tangent, grades, surface ownership, terrain grounding, bridge clearance,
main-road barrier openings and the 4,096-cell cache bound. The additional
engineering check samples 100 filled corners, all sixteen slips, both flyovers
and every mixed-surface transition.

Twelve targeted physics drives start on actual receiving avenues or approach
roads and cross the entrance/return seams. Seven masterplan drives cover both
flyovers in both directions, their lower streets and the estuary bridge. Nine
regional drives cover highway slips, bends, forks, the inlet bridge, viaduct and
reservoir shore. All 28 drives completed 33.2 km with no recoveries or emergency
collision rebuilds. Seventy quick checks passed; the six county checks were
rerun after the final radius change, followed by the filled-corner and streaming
checks after the local junction lookup optimisation. Production builds passed.
Results are published with the review page.

The uncompressed pavement buffer is 72.6 MB versus 77.4 MB in the prior live
revision. Total compressed county assets are approximately 48.5 MB versus
47.7 MB. A separate junction lookup avoids scanning ordinary road cells when
grading/excluding vegetation from filled corners. These are data-size and
functional checks, not a hardware frame-time comparison.

The software-rendered captures establish appearance and browser startup, not
hardware FPS. Geometry is authored offline; shared material batches, streamed
tiles and bounded collision windows remain. The atlas is still downloaded at
startup, rather than fetched region by region. This pass does not implement a
complete traffic simulation or claim civil-engineering certification.
