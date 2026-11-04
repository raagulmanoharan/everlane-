# Named county districts and roadwork diversions

Date: 2026-11-04. Builds on the sweeping forks and scenic crossings pass.

## Implementation

The fixed county now includes Mere City, Dunwich, Bracken Village, Alder Village,
Millstead, Blackwater Forest, Pine Reach Forest, North Fell Countryside, Mere
Downs, Bracken Lakes, Mere Reservoir and Ash Basin Desert. The two cities and
three villages contain 1,423 fixed parcels, with varied heights, foundation
grading, shared weathered facades, lamps and entry signs. These are populated
street districts along the existing network, not new dense city street grids.

Two detours and their turning connectors are genuinely unpaved: Blackwater uses
dirt, Ash Basin uses gravel. Ash Basin also has terraced terrain, sparse scrub,
earth/rock material blending and instanced stones. The wet, gloomy weather stays
global. Existing iconic locations, photographs and discovered-place IDs remain.

Three abandoned roadwork sections have 100 m approach/exit tapers, concrete
dividers, reflective details, warning signs from both directions and temporary
yellow lane markings. Old white markings are suppressed inside the works.
Visible barrier bounds and physical collider dimensions agree.

## Validation

- All 405 road pieces and 275 nodes remain connected; all 132 turning movements
  retain tangent continuity. Maximum baked grade remains 6.5%.
- Every building perimeter is checked against actual road segments, and every
  foundation is checked against the runtime terrain. Village populations,
  skyline variation, foliage exclusions and spatial district lookups are tested.
- Dirt/gravel wheel contact sound classifications are checked on actual tracks.
- All three roadwork corridors stay on the paved carriageway; taper continuity,
  opposing-lane clearance and warning-sign approach space are checked.
- Nine original route drives cover approximately 18.63 km. Ten additional Jolt
  drives cover 7.30 km: each diversion in both directions at 30 km/h, city and
  village streets, and both unpaved tracks. No recoveries or emergency collision
  builds after settling. Maximum error in the added drives is 0.84 m, occurring
  during initial slope settling; steady driving remains close to the lane path.
- 66 quick regression checks pass. Production Vite build passes with its existing
  large-bundle warning. Targeted road/contact checks cover the final material and
  rock-collision changes.

Reproduce with `npm test`, `npm run test:county` and `npm run build`.
Reports: `artifacts/county/driving.json`, `district-driving.json`, and the browser
capture reports. `tools/plan-district-captures.mjs` selects review viewpoints.

## Visual review and corrections

The ImageGen sheet in `docs/art-direction/references/county-districts-reference.png`
was inspected before asset work. The public gallery contains actual game frames.
The first forest capture looked too much like pale gravel; its dirt surface now
uses the existing forest-floor map with darker tyre ruts. The desert first lacked
stone detail; shared instanced rocks now interrupt the sparse scrub and earth.
No added textures are downloaded for these corrections.

Offline checking caught a badlands elevation offset being applied after junction
grading. Moving it before grading restored level junctions without weakening the
duplicate-pavement test. Parcel checking also caught corners missed by point-only
road clearance; the baker now tests full segments against expanded oriented plots.
Legacy highway-only driveway and foliage logic excludes remote district lots.

## Performance limits

The atlas is 11.04 MB raw / 4.40 MB gzip. District and parcel lookups are spatially
indexed. Resident chunk, foliage instance and light budgets remain unchanged.
Road design, settlement placement and junction clipping happen offline.

Captured city view: 54 nearby buildings, 81 resident chunks and approximately
486 draw calls in the captured render state. This is not a hardware FPS result.
Chromium uses SwiftShader here, and physics preparation in the shared environment
still sometimes exceeds a frame budget. Do not interpret passing drive tests as
proof of hitch-free performance on every desktop. Every kilometre has not been
visually inspected.
