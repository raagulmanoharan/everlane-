# Coastal county expansion — 2026-11-04

The previous county's long parallel corridors did not provide enough choices or
street-level detail. The replacement adds an irregular western sea, 74 km of
coastal road, winding rural circuits, two city grids, a radial port and village
streets. The land coordinates and twelve existing destination plans are retained.

Current release: 76.8 × 80 km including sea; 10,034 drivable pieces, 5,500 connected
nodes and 2,776.97 km of road paths including turning arcs. Six settlements have
4,177 fixed building parcels. Thirteen named land-use regions retain the gloomy,
wet ecology. Thirty-two unbuilt parcels reserve space for future discoveries.

## Engineering and corrections

Delaunator 5.0.1 supplies offline regional adjacency. Cubic intersections are cut
exactly before OpenDRIVE export. Short blocks are consolidated and duplicate
local/arterial blocks removed. Rural roads curve through intermediate points;
urban turns have closer sampling and lower advisory speeds. Acute U-turn strips
are rejected, while forward merges remain connected. Original interchanges,
inlet bridge, viaduct, reservoir shore and roadwork diversions remain.

The audit caught an old flyover elevation floor extending into remote cities,
nearest-road queries retaining the first segment instead of the closest one,
coastal junction grading raising seabed terrain, and degenerate clipping triangles.
These were corrected without increasing terrain, overlap or car-path tolerances.
The 72 km/h regression route now selects an actual rural stretch by coordinates;
the former array-index range had moved into the new city streets.

Dense pavement initially produced a 134 MB JSON manifest. Clipping now uses
compressed binary data (about 6.5 MB), local coordinate origins and on-demand
cell decoding. The manifest is approximately 12 MB before HTTP compression.
Road stations are also compressed to about 10 MB. Both already-decoded HTTP gzip responses and ordinary gzip files are accepted.
This fixes the browser-only double-decompression issue found during capture.

## Validation

- Full connectivity, no paved dead ends, tangent continuity of turning paths,
  road/terrain contact, bridge clearance, barrier access and duplicate pavement.
- Every building perimeter, foundation and vegetation reservation checked.
- Coast road stays on land and above sea level; sea entry requests recovery.
- Thirty-two future parcels have road clearance and valid access references.
- Bounded 4,096-cell cache checked after querying roads across the county.
- 24 Jolt drives, approximately 28.69 km: interchanges in both directions,
  72 km/h countryside travel, trunk endings, bridges, viaduct, lakeside road,
  every diversion in both lanes, city/village streets, three urban turns, coast
  and a remote forest track. Zero recoveries and no emergency collider builds
  after settling. Maximum added-route error 0.83 m, including initial settling.
- Existing 66 quick regression checks pass; the added coastal check also passes.
- The map capture tool checks that browsing and reopening keep the county view and parked car fixed.

Physical drives validate access, not hardware FPS. Runs share the execution CPU;
individual collision-update outliers were 16–50 ms during concurrent checking.
No claim of unchanged frame times is made. Terrain, foliage, lights and collision
residency remain streamed; larger initial map download/indexing is a tradeoff.

The ImageGen contact sheet in `docs/art-direction/references/coastal-county-reference.png`
is an art direction study. Review images in `/review/coastal-county.html` are
actual Three.js frames captured with Chromium/SwiftShader, not generated scenes.

The final production-build capture reports contain zero renderer errors. The coastal shader was revised after the first frame showed repetitive distant ripples; irregular phases and derivative-based filtering reduce the pattern. Three scene frames and the actual map are included in the review gallery.
