# Procedural places along the road

`src/regions.js` provides a repeatable place plan, separate from the road's safe centreline and elevation. The plan is a succession of countryside, abandoned-village and mountain anchors. Each anchor is spaced nominally 1,450 metres from the next, with its own seeded ±220 metre offset. Actual spacing is 1,010–1,890 metres. Later anchors select types independently; adjacent matching types create naturally longer stretches. The scenery is not a fixed three-scene cycle.

The first three anchors establish the intended journey promptly: the starting location at z180 is fully countryside, the first village is around z−1,450, and a mountain region follows around z−2,900. The opening 3 km contains all three dominant types across seeds. Beyond that opening, the seed chooses the order.

Every boundary has a seeded 300–600 metre transition. A quintic blend gives continuous values and continuous first/second derivatives at its ends. The three region weights sum to one. Vegetation density, rockiness, openness and the mountain's preferred ridge side blend with the same curve. Terrain and scenery code can consume those continuous fields; `type`, `name` and `regionId` are descriptive labels and change at the dominant-region boundary.

## API

```js
import { createRegions, REGION_LIMITS } from './regions.js';
const places = createRegions(worldSeed);
const state = places.sample(worldZ);
// state.weights = { countryside, village, mountain }
// state.type, state.name, state.regionId
// state.vegetation, state.rockiness, state.openness: [0,1]
// state.mountainSide: [-1,1]

const villages = places.villageCentersNear(worldZ, queryRadius);
// [{ id, index, z, radius, extent, seed, name }]
```

Village queries return every developed cluster whose radius overlaps the requested interval. `radius` is 180–260 metres and `extent` is its full diameter. Each cluster is constrained to fit entirely within the fully weighted village core; it does not straddle a region transition. Settlement generation can use a narrower cluster, leaving empty approaches around the outermost cottages. Negative indices and arbitrary revisit order are supported.

`anchor(index)` and `transition(index)` expose deterministic diagnostics. Anchors are cached with a 96-entry limit, exact-coordinate samples with a 512-entry limit. Returned samples/descriptors are frozen. Eviction changes performance only: Alea is seeded independently by world seed, channel and anchor index.

This module does not alter road grade, choose routes around obstacles, or provide geometry by itself. The world consumes its continuous fields to shape terrain, thin vegetation, vary roadside treatment and position settlement clusters. Keeping the place planner separate lets rendered geometry and physical colliders use the same decisions.

## Verification

`node tests/regions.mjs` samples 100 km at 1 metre intervals, checking normalized bounded weights, maximum blend speed, bounded caches, continuous joins, varied lengths/order, repeatability after eviction, and safe village extents. It also checks the opening 3 km for multiple numeric/string seeds. The report is saved to `artifacts/regions-results.json`. Browser/physics integration is verified separately by the main task.


## Runtime integration

World terrain, ground texture blending, vegetation, settlements, roadside structures and collision now consume the same regional plan. Mountain terrain creates an asymmetric road shelf, a lower valley on one side and higher ridges on the other, blended with the countryside. The safe road centre/elevation itself remains unchanged. The terrain shader reads mountain weights alongside the road centre from the shared lookup texture. Natural rock uses CC0 Rock Face03 from Poly Haven.

Village descriptors produce the cottages/shop/barn lots via `createSettlementLots`; all active lots share one foundation/vegetation-exclusion/driveway/collider path. Legacy cafés and service stops are sparse outside villages and omitted from mountain cores. Region, lot and roadside caches are bounded.

`createRoadsidePlanner` chooses long independent boundary runs on each side using region and actual roadside drop. The visible mesh and physics both consume `getBarrierCells`, a shared2m grid, so gaps cannot leave invisible constant walls. Steel rails have a folded cross-section, posts, reflectors and flared terminals; stone walls retain capstones.
