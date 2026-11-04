# Mere County conversion — validation

Date: 2026-11-04. See `docs/FIXED-WORLD.md` for architecture and bake commands.

This records the initial county conversion. Its junction layout and figures
are superseded by [the sweeping-fork and scenic-route review](SCENIC-ROUTES.md).

## Geometry and vehicle checks

- One connected graph: 76 nodes, 74 sampled regional road edges, 16 slip roads.
- Approximately 834.2 km of trunk and regional road in a 5,120 km² finite map.
- All twelve destination IDs present exactly once; original evergreen plans retained.
- Maximum new-road grade 6.5%; minimum new-road curve radius approximately 340 m.
  These values describe the new regional roads, not the older historic trunk.
- 3,076 sampled road locations checked against driving surfaces, ground grading
  and foliage reservations; sixteen sampled bridge sections clear the earth below.
- All sixteen main-highway merges checked for rails crossing the driving lane.
- Junction pavement triangles checked for duplicate coverage. Render and collision
  queries return the same road cells. All wayfinding node references resolve.
- Missing atlas assets and mixed atlas versions fail loading rather than silently
  generating another map. Published road bytes match the manifest hash.
- Road-cell cache stays within 4,096 entries after a sweep across the entire map.
- Water and perimeter recovery reasons verified; finite trunk has no geometry
  outside its specified endpoints, which reconnect to cross-county roads.

A real Jolt vehicle drove a 2.403 km route through an entrance ramp, overbridge
and exit ramp in both directions, a separate 786 m remote regional stretch,
3.15 km of regional bends at a 72 km/h target, and both highway-end turns.
All completed without recovery, with no emergency collision builds after initial
settling. Maximum path tracking error was 1.69 m at the interchange turns and
0.05 m on the remote stretches. This is actual steering/throttle integration,
not a series of teleports. Logs: `artifacts/county/driving.json`.

Warm collision preparation still measured individual slices up to 56 ms in this
shared CPU environment. The new atlas avoids runtime road design and polygon
clipping; it does not establish a hitch-free or 60 fps performance guarantee.
The renderer was tested with Chromium's SwiftShader, not a desktop hardware GPU.

## Issues caught and corrected

1. An early interchange entrance landed next to a legacy lake bridge. The graph
   was connected but existing bridge rails obstructed physical driving. The baker
   now reserves the full interchange footprint against existing bridges and
   destination entrances; the first interchange moved to a clear station.
2. Independent local junction clipping initially assigned overlapping road
   polygons inconsistently. Stable global road ordering now decides pavement
   ownership for every local clipping pass.
3. Narrow road grading left canyon-like banks in the first actual game capture.
   Broad, smoothly blended interchange valley floors replaced those cuts, and
   both the height checks and continuous driving checks were repeated.
4. Coincident trunk node aliases needed to propagate into wayfinding connections,
   not only the navigation graph. The baked manifest now resolves both.

## Render review

`tools/capture-county.cjs` captures native 1200 × 750 game frames of the interchange,
slip road, remote highway and northern terminal junction. It uses the real game
materials, vegetation, fog and post-processing. QA freezes a wet, non-snowy weather
phase to make comparisons useful; it does not alter production climate rules.
The elevated overview is a diagnostic view beyond the normal driving camera.

Generated art direction is kept separately in
`docs/art-direction/references/county-roads-reference.png`. It is not represented
as an in-game result. Hardware frame-rate and visual quality across every road
kilometre have not been measured; deterministic graph and geometry coverage are
broader than the sampled visual review.

## Browser compatibility

The production build loaded through an old random-seed lighthouse link into the
fixed county. Three recognized discoveries were merged from two old world
records; an obsolete site ID was discarded and the duplicate was coalesced.
The original photograph blob in IndexedDB remained unchanged. The Places button
opened the notebook and the county map rendered with the player's position and
only the discovered locations. No page or shader errors were recorded in the
four-route capture pass. Browser fixtures use a disposable storage context.

The 65-check quick suite and production build passed. The build retains Vite's
existing large-chunk warning; atlas integration does not resolve that separate
bundle-size issue. Review images are published at `/review/county.html`.
