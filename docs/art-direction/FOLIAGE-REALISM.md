# Foliage material and understory revision

Reference: the user's rainy highway image, plus the concept sheet generated
before this revision at `artifacts/foliage-realism/reference.png` (original
`generated_images/exec-ebc9b4ca-d4c0-4720-a622-829d40be3bc9.png`). The concept is
not gameplay evidence. Actual captures use the existing world and driving camera.

The target is overlapping shaded crowns, readable leaf sprays, a continuous
short sward with irregular tall clumps, and a layered verge of grasses, ferns
and shrubs. Open fields and access clearances remain part of the world.

Implementation:

- Retain native EZ Tree meshes, seeds, species, worker generation and LODs.
  Bake approximate canopy sky visibility from the complete leaf-spray density
  into one normalized byte per foliage vertex. Both LODs sample the same field.
  It changes ambient shading only, preserving direct lights and real shadows.
- Map bark along real branch arc length. Previously a narrow strip of the bark
  texture was stretched and mirrored over every branch section; surviving rings
  now retain the same texture coordinates across LODs.
- Give the main grass a physical material and enable receiving existing sun
  shadows. The previous Lambert material did not use the HDR environment.
  Wetness now changes roughness; root occlusion adds depth without self-emission.
- Restore the original photographic grass cutout already bundled in the admitted
  EZ Tree GLB. Four mirrored/tilted/height-varied 512-pixel clumps share one atlas.
  It retains the scan's folded blades and seed heads instead of generated lines.
  The atlas is created at startup, not per chunk or frame; no download is added.
- Vary the sward height with coherent ecological patches rather than a uniform
  short/tall mix. Preserve the same instance capacity and root placements.
- Replace miniature-tree 'ferns' with actual arched fronds and fine compound
  leaflets in one shared 768 × 512 atlas. Three forms have 112/40 triangles per
  full/far plant rather than thousands in the former shrub substitutes. The
  atlas is owned and disposed by the understory renderer.
- Use 24 curved geometric blades per near grass accent, then alpha cards farther
  away through the existing complementary LOD fade. Cluster more accents along
  wooded verges, interleaving taller shrubs. Existing plot, water, road, sign and
  approach exclusions remain authoritative.

All additional canopy processing occurs once in the existing tree workers.
No new shadow map, reflection pass, per-frame canopy calculation, external
asset download or runtime dependency is introduced. Hardware GPU performance
still requires measurement; software captures cannot establish 1080p/60 FPS.

The first real close-up exposed overly bright grass reflections and angular
fern leaflets. The revision reduced vegetation specular energy, kept wet grass
rough, and switched the fern to curved ribbons with fine compound leaflets.
The following close-up still showed an unnatural lattice in the procedural grass
cutouts, so the admitted photographic grass source was restored. It did not add
another effect or light to hide those issues.

All 51 quick checks passed. After bark UV and fern refinements, the focused
foliage and resource-lifecycle checks passed again. Native geometry, paired
full/far generation, tree upload backpressure, meadow coverage and root/terrain
contact checks also passed. Meadow placement sample coverage remained 99.67%, with the
same 9,216-instance chunk capacity and less than 0.00001 m root error.
That coverage measures planted footprints, not the percentage of opaque pixels.

The canopy CPU diagnostic is in `artifacts/foliage-realism/canopy-cpu.json`.
After warmup, this host spent roughly 4–14 ms per 21,760-vertex crown on the
bake/sampling; a cold first call cost about 100 ms. This work is done in the
two existing workers during preparation, never on every render frame. These
are CPU diagnostics, not GPU timings or a frame-rate claim.

Final actual-browser review: `artifacts/foliage-realism/native-road.png` and
`native-ground.png`, captured at 1440 × 810 with the admitted photographic grass.
`final-tree.png` shows the unchanged final canopy/bark revision. The road view
uses the normal driving camera; the ground and tree views are diagnostic close-ups.
The close-up now reads as folded grass blades and fine arched fern fronds rather
than the previous wire lattice. Tree interiors have more depth and bark no longer
stretches into vertical bands. This remains less intricate than the photographic
target, especially in the repeating leaf sprays and ground-cover silhouettes.

The final browser report (`native.json`) records no page or shader errors.
The driving frame reports 352 draw calls and 3,096,410 triangles; the close-up
reports 567 calls and 5,999,975 triangles across the fixture's rendered views.
These are renderer counters, not timing measurements. The revised grass uses
more fragment lighting work than Lambert, and the atlas is now 2048 × 512;
the simplified fern meshes save geometry. No hardware frame-rate conclusion is
drawn from those tradeoffs.
