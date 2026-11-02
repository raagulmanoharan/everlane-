# Full desktop tree canopies

Reference: `artifacts/full-canopy/reference.png`, generated and inspected before
the geometry and material changes (ImageGen original
`exec-1420e1b9-b14f-4383-aa67-18702ccd8b06.png`). It is a concept, not gameplay.
The target is overlapping leaf sprays, readable small leaves and inner branches,
full crowns through the middle distance, and natural irregular silhouettes.

## Why the trees looked patchy

Full native EZ Tree geometry was already present close to the viewer. It began
transitioning at 70 m and disappeared at 100 m. The reduced mesh retained every
third leaf spray at only 1.15 times its original size: approximately 44% of the
unoccluded projected leaf area. Matched real WebGL views measured only 70–80%
of the full crown's visible coverage after overlapping leaves were accounted for.

The common .43 alpha cutoff also clipped fine pine needles; the native pine
presets use .30. Finally, even a lightly blended snowy season removed broadleaf
foliage. The captured misty neighborhood retained only 76.9% of broadleaf coverage
before the LOD transition. Full detail alone could not solve those material and
seasonal losses.

## Changes

- Full native detail extends to 110 m and blends through 150 m. Native geometry
  now fades into the existing forest reserve at 170–210 m. Prefetch and retirement
  thresholds derive from the detail range, with hysteresis to avoid recreating
  trees at the same boundary.
- The reduced mesh keeps half the native leaf sprays with 1.3 size compensation,
  retaining the library's crossed sprays and shared seeded skeleton. Branch
  simplification remains. The sampled reduced crowns retain approximately the
  same screen coverage as their full counterparts without expanding the silhouette
  excessively; this does not mean they contain every original leaf.
- Full tree sprays overlap a little more and retain the preset's size variance.
  Full geometry has the same leaf count, vertices and triangles as before. All
  twelve tree presets, seeded branches, height variation and rounded normals stay.
- Pine color and shadow materials both use the native .30 alpha cutoff.
- Gloomy mist and light frost retain the complete broadleaf canopy. Leaf loss
  eases in over a .45–.95 snow blend; genuine winter still exposes bare limbs.
  Evergreen retention, snow shading and wind remain active.

This improves canopy fullness; it does not fill intentional open grassland with
additional trees. Placements, access clearances and tree identities are unchanged.
The existing distant atlas remains a coarse approximation, not a unique full mesh
for every tree on the horizon.

## Cost and verification

Full-detail tree topology is unchanged. The reduced tree samples use roughly
one-third of full-detail triangles, versus roughly one-quarter before; more trees
also remain at full detail in the middle distance. This is an intentional GPU and
memory tradeoff, not a claim that added detail is free. Generation still uses two
workers, one completed level is installed per driving frame, and the existing
backpressure and reusable batch slots remain. No texture or lighting pool was added.

`tests/canopy-render.cjs` renders four actual native species from two directions
using the game materials. It checks shader compilation, crown coverage and
oversized LOD silhouettes. `tests/tree-detail-policy.mjs` verifies prefetch,
retirement, bounded retention and continuous winter leaf loss. Native geometry,
15-preset diversity, paired generation, upload backpressure, batch recycling,
forest reserve, reveal transitions and shadow shader checks cover integration.

`tools/capture-canopy.cjs` saves actual game views of oak, pine and the road under
the same seed, camera and weather. `artifacts/full-canopy/before-*` and `after-*`
are gameplay; the isolated species renders are diagnostic views. Resource
comparisons are recorded in `docs/qa/full-canopy-verification.json`. The local
browser uses SwiftShader, so its elapsed capture time is not desktop GPU FPS.

In the matched neighborhood captures, resident tree buffers increased from
421–425 MB to 486–520 MB (15.5–22.4%). Full-detail tree instances roughly doubled;
total submitted scene triangles increased 15–18%. The eight-tree paired-generation
fixture grew by 9.0% in packed data. CPU timing samples were noisy and are recorded
without claiming a speedup. These costs are why the distant forest still uses
simplified representations instead of full-detail geometry to the horizon.
