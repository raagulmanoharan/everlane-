# World architecture and extension guide

The production game loads **Mere County**, a 76.8 × 80 km atlas.
`src/county-release.js` selects the release and `src/county-config.js` defines its bounds. The atlas loader
reads checked-in roads, terrain, regional descriptors and twelve landmark plans
from the selected directory in `public/world/releases/`. Only this directory
ships in either build. The old `mere-v2` folder and earlier releases remain
available to the offline tools and regression tests. A URL seed cannot generate a different world.

See [the fixed-world workflow](FIXED-WORLD.md) before editing geography. The old
route and destination-siting functions are retained as offline authoring tools
and regression fixtures. Production never falls back to a random map if atlas
loading fails. Foliage, ordinary building geometry and material variation still
use a fixed art seed within bounded resident tiles.

## Where things live

| Layer | Starting points | Responsibility |
| --- | --- | --- |
| Game loop and vehicle | `src/main.js`, `src/physics.js`, `src/vehicle-jolt.js` | Frame updates, Jolt vehicle and recovery. |
| World and streaming | `src/world.js`, `src/world-streaming.js`, `src/world-resources.js`, `src/world-state.js` | Chunk creation, scheduling, publication, eviction, resource ownership and status. |
| Roads and terrain | `src/county-atlas.js`, `src/county-route.js`, `src/county-boundary.js`, `src/destination-road-network.js`, `src/authored-road-surfaces.js` | Baked county graph and terrain, connected destination roads, shared render/collision stations. |
| Procedural places | `src/place-modules.js`, `src/settlements.js`, `src/buildings.js` | Stable place plans, lots and their rendered geometry. |
| Authored destinations | `src/authored-discovery-plans.js`, `src/authored-sites.js`, `src/authored-journey-layouts.js`, `src/authored-journeys.js`, `src/authored-discovery-renderer.js` | Destination definitions, placement, road networks and rendering. |
| Vegetation | `src/botanical-plan.js`, `src/vegetation.js`, `src/forest-impostors.js` | Seeded tree appearance, worker generation, LOD and impostors. |
| Lighting and weather | `src/night-lighting.js`, `src/light-fixtures.js`, `src/environment.js`, `src/storm.js` | Pooled local lights, weather and time. |

Planning and rendering are separate in several systems, but `World` currently
orchestrates many of them. Do not assume that adding a name to a plan alone adds
a complete location: some journey and rendering paths explicitly switch on IDs.

## Adding or changing a place

1. Identify whether it belongs in the repeatable place planner or is a finite
   authored destination. Start with an existing type and trace its plan through
   placement, rendering, collision, terrain and discovery code.
2. Derive random choices from the world seed and stable IDs, not frame order or
   `Math.random()`. Keep caching bounded and ensure the same place is generated
   when chunks are requested in another order.
3. Use the same plan for visible geometry and physical clearances. Keep the road,
   approaches and turning areas usable; consider water, slopes, nearby objects
   and both travel directions.
4. Reuse shared materials and geometry where practical. Chunk-owned geometry
   must be released on eviction; shared resources must remain valid for other
   chunks and be disposed by their owner. Keep light sources within existing
   bounded pools, and avoid unbounded worker queues or allocations per frame.
5. Run `npm test` and `npm run test:world`, plus the subsystem's existing tests.
   Check the baked county, boundary cases and actual gameplay captures. Legacy multi-seed checks exercise the offline authoring algorithms. Measure
   performance on the target device for changes to rendering or streaming.

Authored destinations currently share versioned journey directions and have
specialized layout logic. Main approach control points and ordinary turnouts are
registered in `authored-journey-layouts.js`; styles and specialized secondary
roads remain in `authored-journeys.js`. `tests/journey-registry.mjs` checks that
each destination has both a style and a route. New destination kinds require
coordinated updates to definitions, journeys, renderer, wayfinding and related
tests; review compatibility with saved or shared directions when changing their
layout.

Destination layout version 4 adds explicit connected road graphs, campus streets
and separate highway exits. `authored-campus-layouts.js` supplies shared vehicle
corridors, hall portals, foundations, arrival volumes and photographic stops.
`destination-road-network.js` supplies world-space road cells and height-aware
surface candidates. Ground corridors grade terrain; elevated cells retain an
independent top, underside and support structure. Geometry and Jolt collision
consume the same cells, including at chunk boundaries.

Large destination instances have extent-aware residency in
`world.authoredSiteInstances`, independent of the terrain tile containing their
centre. They share template buffers and feed their fixture descriptions into the
existing light pools. Retirement removes their garden instances and owned water
geometry before shared renderer/asset kits are disposed. Recovery stores the
last safe road, surface level, pose and arc length; it can return the car to a
campus street or elevated connector rather than always to the highway.

Run `node tools/run-checks.mjs roads` for the bounded road/campus acceptance
suite. It includes actual continuous Jolt itineraries, upper/lower crossings,
full pavement overlap checks, direction markers, camera clearance and independent
site residency. See [the connected-sector art direction](art-direction/CONNECTED-RESEARCH-SECTORS.md).

New visual assets follow [the reference-first workflow](../AGENTS.md), and all
third-party material needs provenance and license records. The performance
reports in `docs/performance/` describe the current measurements and their limits.
