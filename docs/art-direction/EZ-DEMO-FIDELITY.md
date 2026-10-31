# EZ Tree demo fidelity integration

Reference: the user's eztree.dev screenshot and the generated `public/review/ez-fidelity-reference.jpg` concept sheet. The latter is art direction, not a gameplay capture.

## What the demo actually uses

The live demo's source map points to EZ Tree's newer skeleton/LOD implementation. Pinned source: `dgreenheck/ez-tree`, `release/v2.0.0`, commit `9c4428c16c003a0d7619e3113ee75484bcc8794c`. Its package metadata still says 1.1.0; this is not represented as a published npm 2.0 release. Code is MIT, bark is ambientCG CC0. Vendored texture bytes were verified against the repository's Git LFS SHA-256 pointers. Full provenance is in `src/vendor/ez-tree/PROVENANCE.json`.

The important differences from our previous integration are native rounded leaf normals, the corresponding back-face normal correction, PBR bark sets, and the demo's textured grass tuft. The tuft uses three fixed crossed quads (six triangles) and a detailed alpha texture. Leaves remain texture-cut leaf sprays on real branching geometry, as in EZ Tree; they are not individually modeled solid leaves.

## Runtime changes

- Preserve the library's full native skeleton, leaf count, indices and rounded normals. Removed custom leaf folding and normal recomputation, which were making the foliage look faceted.
- Keep all 12 ash/aspen/oak/pine size presets and all three bush presets. Each tree has its own stable genome, height, width, branch angles and crown details.
- Distant leaves sample the same skeleton. Both detail levels normalize against the full crown; trunks and surviving leaf placements cannot shift when detail changes.
- Keep the existing shared wind field, leaf flutter, plant bending, weather, autumn and snow responses, and wind-aware shadow geometry.
- Native bark color/normal/roughness maps and leaf textures replace the old texture family. Neutral material tints preserve the original leaf color instead of multiplying several dark green layers.
- Reuse the demo's textured grass geometry in meadows and forest understory. Grass remains grounded, normal-aligned, independently rotated and variable in height/width. A shared seeded patch field drives both placement density and soil exposure.
- Added native dirt color and normal detail beneath groundcover. Denser grassy clusters alternate with irregular soil gaps; roads, sites, water and access routes retain their exclusion rules.
- Tree geometry still generates in two workers and uses material-based multi-draw batches. Grass geometry/texture is shared; chunk buffers recycle. No new ambient occlusion or dynamic light pool was added.

## Verification

Geometry tests cover all 15 presets, 1,000 unique deterministic genomes, preserved rounded normals, full/far skeleton alignment, valid indices, and native grass payload. Batch allocation/recycling and 12.98 km streaming identity checks pass. Actual game screenshots are published separately from the concept reference. Browser captures use software WebGL, so they validate rendering and errors, not real desktop GPU frame rate.

The capture/repair loop also fixed two integration defects: ecology weights in instance color were accidentally multiplying grass albedo, and the native GLTF uses the opposite vertical UV convention from THREE.Terrain. Grass now preserves its texture while treating instance colors only as ecology metadata; wind and root-to-tip shading use normalized geometric height, keeping roots stationary.
