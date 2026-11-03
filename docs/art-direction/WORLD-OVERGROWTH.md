# Reclaimed fields and grounds

The user's direction is a deserted, neglected world: flat-looking ground should
be reclaimed by irregular grass, ferns and shrub colonies. The ImageGen
[reference](references/world-overgrowth-reference.png) was generated and inspected
before implementation (`exec-34896700-86e7-4a5b-9f85-525afb2f8b32.png`). It is concept
art, not a gameplay image. Existing procedural plants recreate its layered growth;
this pass does not add the reference's wall vines or replace building models.

## Changes

- The continuous grass layer uses near-complete root occupancy, overlapping wide
  footprints, more height variation, taller colonies and less of a short, maintained strip at the road edge. The existing
  traveling wind, terrain alignment, snow response and distance fade remain.
- Abandoned farmland and barren fields no longer suppress grass at all. Every
  eligible dry-soil cell receives overlapping cover; steep rock stays exposed.
  Old cultivation is a faint, broken soil trace under recolonising plants.
- A seeded field of colonies populates open pasture and discovery grounds as well
  as forests. Each mixes curved grasses, folded ferns and occasional shrubs.
  Roots belong to exactly one chunk, including colonies that cross tile borders.
- Low plants no longer inherit the broad exclusions intended for tree crowns
  around monumental buildings. Actual driving routes and site footprints still
  exclude them.
- Ordinary building grading feathers no longer create broad empty lawns. Masks
  follow solid footprints, paths, parking, driveways, pools and ground fixtures.
  Grass can reach foundations, garden boundaries and unused soil margins.
- Steep faces reject ground plants. Water, highway lanes, flyovers, destination
  access/return roads, doors and parking remain usable.

## Budgets and checks

The grass grid remains 96 × 96 roots maximum per 64 m tile, using the same pooled
buffers, geometry and material. Undergrowth is capped at 192 planned roots per
tile, generated cooperatively. Two of the six shrub forms are selected per tile; all six remain represented
across the world. At most six shrub roots per tile keep the remainder as less
expensive ferns and grasses. Close leaves remain intact; native reduced twigs and
distant three-view stand-ins reduce shrub geometry. Full-sized trees are unchanged.

Scene-wide pools share each botanical form and LOD across all tiles, with at most
30 fixed instanced batches of 2,048 entries. Buffers refresh after movement or chunk
membership changes, respect staged publication and retire released roots before
rendering. Existing full/far distances remain. One shared, offline-rendered shrub atlas replaces the distant shrub meshes.
There are no new lights, shadow passes, render passes, runtime bakes or per-frame
terrain queries. Footprint
descriptors use a WeakMap keyed by the existing bounded lot cache.

`tests/overgrowth.mjs` checks repeatable planting, chunk ownership, instance bounds,
mixed open-country growth, dry low-elevation ground, water exclusion, rotated
property masks, and access lanes at all ten discoveries. The 59-check quick suite
passes. The meadow relief regression also passes: 20 sites over two seeds, 3,093
road support samples and 90 foundations. Road geometry and physics are unchanged.

`tools/capture-overgrowth.cjs` captures actual game images with the same world seed,
cameras and overcast lighting. Seasonal time is set to avoid snow hiding the ground
cover under review. Software WebGL captures and resource counts are visual evidence,
not a hardware frame-rate benchmark.

The first visual candidate was rejected: the observatory view added 47% triangles
and 72% draw calls. The shared-batch revision follows that measured regression,
and the user’s follow-up removes all sparse-soil exceptions.

## Continuous-cover comparison before stand-ins

| View | Draw calls before → after | Triangles before → after |
| --- | ---: | ---: |
| observatory | 377 → 437 | 2,645,108 → 3,142,512 |
| field | 343 → 413 | 2,862,844 → 3,415,148 |

Both captures use matching camera poses and weather (under 0.004 mm of physics
settling difference in the pasture). There are no shader/runtime errors or
overflowing plant batches. Dense coverage costs more GPU work than the old sparse
world; the resource counts do not establish desktop FPS. The rejected first
candidate had 649 draw calls and 3,886,586 triangles at the observatory.

[Actual before/after images](../../public/review/overgrowth.html) and
[validation data](../qa/WORLD-OVERGROWTH.json) accompany this change.

## Mixed stand-ins

Following the user's request, distant shrubs now use an offline atlas of all six
existing seeded models, with three views per shrub. Three crossed, bent cards
provide a 12-triangle silhouette from any direction. Full close leaves blend into
these cards over the existing 22–38 m range, with the same root, dimensions, wind
and seed. Dense grass already uses shared photograph cards; nearer accent grasses
and ferns retain curved geometry. Distant tree stand-ins remain in use too.

`tools/bake-shrub-standins.cjs` generates the atlas ahead of deployment. Albedo and
canopy occlusion are captured without baking directional light, so the cards still
respond to the game's lighting and weather. No atlas generation runs in the game.
`tests/understory-batches.mjs` verifies every matching crown fits the recorded atlas
bounds, all six card meshes have 12 triangles and UVs remain within atlas bounds.

## Final stand-in comparison

| View | Draw calls: original → final | Triangles: original → final | Triangles saved versus dense 3D shrubs |
| --- | ---: | ---: | ---: |
| observatory | 377 → 437 | 2,645,108 → 3,060,600 | 81,912 |
| field | 343 → 413 | 2,862,844 → 3,358,236 | 56,912 |

The stand-in revision passes the extended pool/atlas tests and production build.
Both actual-game captures report no shader/runtime errors and no pool overflow.
The shared atlas costs one texture; replacing distant shrubs adds no draw calls
compared with the pooled dense version. Total scene geometry remains 15.7–17.3%
above the original sparse world; these counts do not measure hardware frame time.
