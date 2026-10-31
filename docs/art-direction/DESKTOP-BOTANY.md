# Desktop botanical replacement

Reference first: `public/review/botany-reference.jpg`, generated before this iteration's asset work. The original ImageGen image is preserved at `/workspace/generated_images/exec-88eef481-a27e-439f-925d-5b0e4979c7ea.png`. It is a concept sheet, not a gameplay capture.

## Source and scope
The old runtime loaded two pre-exported oak meshes and one pine mesh. Those exports reduced bark geometry, used the same silhouettes throughout the world, and forced small garden trees onto their lower-detail crowns.

The new runtime uses the EZ Tree 1.1.0 generation code, vendored from the installed MIT-licensed package. See `src/vendor/ez-tree/PROVENANCE.json` and its `LICENSE`. Geometry runs in two web workers. A small texture adapter avoids DOM image loading in workers; the renderer loads the original 1024px bark color/normal/roughness maps and four original leaf textures separately. No third-party service is used at runtime.

Twelve tree presets are included: Ash, Aspen, Oak and Pine, each Small/Medium/Large. All three Bush presets supply the understory. Trellis is a support/training system, not a freestanding tree species; it is not scattered into woodland. EZ Tree has no cedar tree preset, despite the broader visual reference.

## Identity and appearance
Each tree's persistent placement ID and world seed generate its own branch seed, age/preset, height, crown proportion, lean, branch lengths, angles, gnarliness and leaf-size variation. Preset branching recursion and leaf density remain intact nearby. Species placement respects the existing biome conifer weights. Open pasture and meadow exclusions remain unchanged.

EZ Tree's leaf assets are alpha-cutout photographic sprays, not individually modeled leaves. Nearby sprays are folded into shallow 3D surfaces and keep their full-resolution textures. Whole trees never become flat billboards. Distant crowns use a subset of the exact same seeded spray layout; bark skeletons remain intact. The full-detail range is now 115–160 metres rather than 25–42, and applies to small trees too. The 3D distance fade runs at 245–285 metres.

Full tree geometry is generated off the main thread in the all-direction reserve. Initial loading waits for foliage so the first view is complete. Rendering uses continuous dither transitions, retains deterministic identities outside the view, and releases geometry with retired world chunks. A bounded resident-tree ceiling remains necessary for an infinite world. Unique geometries are grouped with Three.js BatchedMesh multi-draw by material; each tree still has its own topology and transform. A tree shares one complete bark skeleton across both crown levels. Normal attributes use normalized signed 16-bit storage; positions retain full float precision. Retired geometry slots are recycled and fragmented buffers compact before growing.

## Understory
Three bush presets, each with two generated structures, replace the old sparse leaf triangles. Every placement varies proportions, orientation and continuous stem deformation. Three lower groundcover forms reuse the full native ash/evergreen bush structures. They replace the untextured custom fern approximation after close-up review; the legacy placement kind remains `fern` for deterministic compatibility. Three curved grass forms fill gardens and forest edges, with 96 blades clustered into each nearby tuft and 40 in its distant form. Groundcover scales are bounded separately from hedge placement sizes. These are shared instanced prototypes, not a claim of a separate generated topology for every blade or shrub.

Nearby bushes retain full EZ Tree geometry; distant small bushes retain their leafy volume without rendering hidden stems. Instance lists are culled by distance before draw submission, rather than processing every shrub's full geometry and discarding its pixels. Instanced plants use ground normals and sampled ground height. The existing seeded clearances for roads, access, water and buildings remain in force.

## Wind and seasons
The shared traveling gust field drives crown sway, branch movement, leaf flutter and understory. Roots remain anchored. Low plants bend near the vehicle. Wind deformation is also present in shadow materials. Existing autumn hue, deciduous leaf retention and directional winter snow remain active. No screen-space AO pass was added.

## Validation
- All 12 tree presets and 3 bush presets generate finite, correctly indexed geometry.
- 1,000 placement IDs produce 1,000 seed values in the tested sample; all tree presets occur.
- Re-generating the same seed yields matching geometry; different seeds alter branching and foliage.
- The detailed and distant forms have identical bark geometry.
- Small nearby garden trees use full-detail geometry.
- Actual gameplay captures, wind image comparisons and browser errors are recorded separately from this concept reference.

The matched neighborhood survey sequence reduced renderer-reported draw calls from 2,447 to 1,244 in the batching comparison. These accumulated counters include the car-view render and survey render, plus their shadow and postprocessing passes; they are not a single-frame or GPU-time measurement. This is a software WebGL capture, not a desktop FPS benchmark. The initial sample reserves roughly 534 MiB of tree geometry buffers; this is a desktop fidelity setting, not a low-memory profile.
