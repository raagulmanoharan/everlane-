# World architecture and extension guide

The game creates a repeatable world from a seed. Changing planning or random
number usage can change existing worlds and shared directions, so compare fixed
seeds and consider compatibility before changing their output. There is no
general third-party plug-in API yet: new world content currently requires code
changes and tests across the relevant layers.

## Where things live

| Layer | Starting points | Responsibility |
| --- | --- | --- |
| Game loop and vehicle | `src/main.js`, `src/physics.js`, `src/vehicle-jolt.js` | Frame updates, Jolt vehicle and recovery. |
| World and streaming | `src/world.js`, `src/world-streaming.js`, `src/world-resources.js`, `src/world-state.js` | Chunk creation, scheduling, publication, eviction, resource ownership and status. |
| Roads and terrain | `src/route.js`, `src/regions.js`, `src/landscape.js` | Seeded road, terrain and region queries used by planning and geometry. |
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
   Check multiple seeds, boundary cases and actual gameplay captures. Measure
   performance on the target device for changes to rendering or streaming.

Authored destinations currently share versioned journey directions and have
specialized layout logic. Main approach control points and ordinary turnouts are
registered in `authored-journey-layouts.js`; styles and specialized secondary
roads remain in `authored-journeys.js`. `tests/journey-registry.mjs` checks that
each destination has both a style and a route. New destination kinds require
coordinated updates to definitions, journeys, renderer, wayfinding and related
tests; review compatibility with saved or shared directions when changing their
layout.

New visual assets follow [the reference-first workflow](../AGENTS.md), and all
third-party material needs provenance and license records. The performance
reports in `docs/performance/` describe the current measurements and their limits.
