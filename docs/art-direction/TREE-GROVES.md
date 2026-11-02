# Clustered tree placement

Reference: `artifacts/groves/reference.png`, generated before implementation
(ImageGen original `exec-918905a2-124e-4a0f-b1a3-97b7a4289577.png`). This is an
art-direction concept, not gameplay. It guides overlapping crowns, mixed heights,
uneven grove outlines, planted understorey and open grass between stands.

## Placement

Natural trees previously used independent random points in each 64 m chunk.
Road, terrain and building exclusions left isolated specimens. The new shared
planner uses world-anchored stands, with irregular elliptical footprints and
independently seeded tree forms. Native stands propose 16–24 trees at 3.8 m
minimum internal spacing. Density, meadow coverage and mountain soil suitability
choose whole stands; slopes, water, roads, signs and building access still reject
individual unsafe roots. Connected groups smaller than three trees are then
removed before chunk ownership is assigned.

The distant reserve uses coarser 5–9-tree stands with the same whole-group
validation. Native impostors and detailed geometry retain identical tree IDs,
roots and appearance seeds. Existing full-detail distances, leaf density, wind,
shadow shaders and upload scheduling are unchanged. Formal authored orchards and
campus avenues retain their intentional layouts.

Backyards now fit a close companion pair or keep their lawn and shrubs if the
pair cannot fit. Residential street gaps use paired planting; the neighborhood
envelope uses irregular 2–4-tree copses. Runtime sign, slope, water and discovery
exclusions run before grouping and ownership, so they cannot cut a copse down to
one tree. The existing shrub skirts fill the ground below these groups. Roads,
driveways, play surfaces, doors and building footprints remain clear.

## Streaming and cost

Completed near and far grove plans each use a 4,096-entry LRU cache. Both caches
are released with the world. Placement yields between candidate roots; the
existing 0.75 ms reserve scheduling budget and two staging buffers remain.
Residential broad-phase checks skip groves that cannot touch the current chunk.
There are no new asset files, textures, lights, shader passes or runtime dependencies.

The seeded reserve fixture has 4,903 cards instead of 5,734. Five successive
128 m shifts needed 382 ms of aggregate placement work versus 6,680 ms before,
because retained stands are reused. The cold build was similar (3.06 vs 2.82 s).
These are CPU fixture timings, not gameplay frame rates or a hardware GPU claim.

In four wooded 576 m-wide samples, central trees previously had median nearest
neighbours 6.25–10.36 m away; the new medians are 4.17–4.28 m. No sampled central
tree now has its nearest neighbour more than 10 m away. The open-field sample
remains empty. Natural tree totals are redistributed, not universally increased.
The 25-block residential fixture has 471 filler trees versus 387 before, with
6,885 shrub/grass plantings versus 6,850.

## Verification

- `tests/tree-groves.mjs`: road/water/building cuts, complete connected groups,
  nonaligned chunk seams, no duplicate roots, reverse load order, cache eviction
  and revisits, meadow preservation, backyard pairs and residential exclusions.
- Existing forest reserve checks: capacity, shared native/impostor roots and
  heights, readiness handoff, reused buffers and off-corridor bounds.
- Property, residential block, batching, garden LOD and world lifecycle checks.
- Actual fixed-seed gameplay captures: `artifacts/groves/{before,after}-*.png`.
  The overhead neighborhood, roadside and side-facing grove views share their
  camera coordinates and climate. They are actual WebGL output, not the concept.
- `tools/profile-groves.mjs` and `tools/profile-grove-streaming.mjs` retain the
  repeatable placement and CPU-cost fixtures. Machine-readable observations are
  recorded in `docs/qa/tree-groves-verification.json`.

The two settled woodland captures use about 317–320 MB of tree geometry versus
473 MB before, and 21–22% fewer tree triangles. The overhead neighborhood capture
has pending uploads after moving its camera and is not a steady-state performance
measurement. All three captures have no reported JavaScript or shader errors.
