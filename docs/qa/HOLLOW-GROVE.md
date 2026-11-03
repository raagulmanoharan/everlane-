# Old-Growth Grove verification

NS-11 now uses native EZ Tree forest planting around the road. The bespoke
hollow trunk, giant roots, collision arch and separate distant tree shell have
been removed. The `hollow_grove` destination ID remains compatible with old
links and discoveries.

## Automated checks

- `npm test`: all 63 quick checks passed. Production Vite build passed.

- `tests/old-growth-grove.mjs`: seeds 42, 1 and -379914100 produce 229–246
  grounded native trees, with varied 19–45 m heights and three tree species.
  Root identities and terrain heights are stable across tile loading order and
  revisits. Road shoulders, stopping bays and entrances stay clear. Actual
  low native branch vertices are checked for driver/chase-camera clearance.
  Only the photo bay retains a grading foundation.
- The small authored fixtures total 292 triangles and five material batches;
  the trees use the existing separate botanical worker/batching system. The
  fixture-only number is not the total forest rendering cost.
- `tests/tree-groves.mjs`: ordinary forest and residential grove grouping,
  deterministic ownership and bounded caches remain intact.
- `tests/discovery-silhouettes.mjs`: ten architectural recognition shells;
  NS-11 has no duplicate sculpted shell. Native forest impostors handle its
  distant trees through the same placement generator used by close geometry.
- `tests/authored-discovery-renderer.mjs`: shared templates and disposal pass.
  Authored static geometry falls from 28,252,972 to 20,920,752 bytes; additional
  native trees are accounted for in the separate vegetation system.
- `tests/connected-campus-driving.mjs`, `DESTINATION_SITE=hollow_grove`, seed
  42: production physics completes the 1.88 km highway/main/campus/exit course
  in both directions. Maximum tracking error remains below 0.60 m.

## Browser review

`tools/capture-hollow-grove.cjs` captures the production Vite build in Chromium
WebGL at 960 × 600. It uses actual native tree geometry, textures, production
lighting and terrain. The QA hook settles the car and positions the camera;
no scene assets are substituted for the screenshots. All three captures completed
with zero runtime or shader errors. The approach, inner drive and stopping-bay
views show normal solid trunks, full overlapping crowns and dense undergrowth;
the car and road remain readable beneath the taller forest.

The new [generated reference](../art-direction/references/old-growth-forest-concept.png)
preceded the change. It is art direction, not a gameplay screenshot. The
[public review](../../public/review/hollow-grove.html) contains actual captures.

Hardware FPS was not measured. This adds native trees rather than an extra
renderer or a custom volumetric pass. The existing two workers, bounded upload
queue, instanced understory, tree LODs and distant stand-ins limit the active
work; they do not make the additional foliage free.

Machine-readable results: [hollow-grove-verification.json](hollow-grove-verification.json).
