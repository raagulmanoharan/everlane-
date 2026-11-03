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
compensated distant sprays reduce shrub geometry. Full-sized trees are unchanged.

Scene-wide pools share each botanical form and LOD across all tiles, with at most
30 fixed instanced batches of 2,048 entries. Buffers refresh after movement or chunk
membership changes, respect staged publication and retire released roots before
rendering. Existing full/far distances remain. No new lights, textures, shadow
passes, render passes or per-frame terrain queries are introduced. Footprint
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

## Final game comparison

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
