# County streaming audit

The roughly 150 km² GTA reference is a scale reference, not a requirement to
render a complete world at once. Mere's current 6,144 km² bounding rectangle is
far larger (and includes sea). Square kilometres do not establish comparable
content density. This performance pass preserves existing destination addresses
and geography; it does not claim that the county is densely authored throughout.

## Resident scenery

The existing renderer requests 81 nearby 64 m chunks: a 576 m square around the
car. A retention band allows up to 121 chunks during handoff. Terrain backdrop
LODs, distant vegetation, instancing, shared materials and lighting pools are
separate bounded systems. Junction and heading lookahead reorder the same local
reserve; distant regions do not gain active meshes or physics just because the
world map is large.

## Changes

- A 256 m node grid and precomputed adjacent-road targets replace repeated
  scans of 5,500 nodes and 10,034 road edges when prioritising streamed chunks.
- Building generation queries the existing two-dimensional parcel grid, rather
  than collecting a strip of buildings across the full county width. Original
  ordering, chunk ownership and parcel clearances are retained.
- The pause-menu map builds its paths on first opening. Driving startup creates
  no map paths. Subsequent selections and openings reuse the same road geometry.

## Evidence

`node tests/county-streaming.mjs` compares the indexed search with the former
full scan at 118 positions, checking all 2,238 returned branch targets and exact
chunk priorities. One local run: 261.72 ms total full-scan work versus 2.46 ms
indexed work. These are CPU microbenchmarks, not frame-rate measurements.

At all 4,177 parcel-containing chunk positions, the local search returned exactly
the expected lots in the same order. Candidate totals fell from 380,578 to 32,789
(91.4% fewer), without dropping any owning chunk's building.

`node tests/scenery-streaming.mjs` travelled 12.98 km, retained 81 steady chunks
and at most 89 resident chunks against the 121 cap, and verified 48,727 shared
tree identities. Its world harness tests scheduling and residency, not GPU FPS.

With Vite running, `node tools/capture-county-map.cjs` checks for zero paths
at startup and all twelve landmark models on opening. It checks that browsing,
scrolling and reopening reuse the road paths and keep the parked car in place.
The capture goes to `artifacts/county/district-map.png`. The reported opening
time covers synchronous setup only. Loading images and drawing the first frame
happen afterwards. Use `node tests/map-menu.cjs` to check all 16 destinations
and the route origin after driving in the full WebGPU game.

## Remaining limit

The full immutable road atlas and packed pavement data still download and
decompress at startup. That is distinct from rendering or simulating the whole
world. Spatial paging of those files would need coordinated road-render and
physics readiness, prefetch, failure handling and eviction; this pass does not
claim to have implemented it. Hardware frame-rate and cold-network loading
still need their own measurements.
