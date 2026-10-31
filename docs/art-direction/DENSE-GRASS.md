# Dense grass and ground cover

The ImageGen reference is `artifacts/dense-grass-reference.png`. It was created before this implementation and depicts connected, fine-bladed roadside, meadow, hillside and woodland cover. It is an art reference, not gameplay. The reality-checker audit and actual captures are in `artifacts/grass-reality-audit.md` and `artifacts/grass-*.jpg`.

## Visual corrections

The previous scatter left large accidental spaces between nearly black tufts. Its distance fade shrank width as well as height, exposing more empty ground. The first implementation filled those spaces, but real close-up captures revealed a second issue: the original demo's broad textured tussocks looked like flattened fern cushions in a short basal layer.

The revised cover retains the EZ Tree demo's three fixed crossing cards, subdivided once vertically so the middle bends independently of the tips. A single procedural 1024 × 256 alpha atlas supplies four fine, curved blade variants. The texture contains individual strands without an opaque root block. The atlas uses deterministic generation, mipmaps and anisotropic filtering; no per-plant texture or material is created.

Each 64 m terrain tile has a jittered 96 × 96 candidate grid. Coverage is normally 85–99%, with lower growth beneath trees, taller accents in meadows and local color variation shared with the ground material. Basal growth fills the spaces between taller plants. Height, width, atlas variant and yaw vary independently. Deliberate farmland, barren land, cliffs, water, paths, driveways and buildings retain their exclusions.

Blade roots follow the actual rendered triangle and its normal. The sampler reads the already-generated terrain buffer rather than repeatedly evaluating procedural heights and normals. Wind acts on the upper spans, scales with blade height, and leaves roots stationary. Fixed card curvature provides lean between gusts.

Grass keeps its width while its height settles into the ground from 78–132 m. Whole-chunk culling includes the tile's corner radius, so it does not remove a still-visible edge early. Ground soil patches are more restrained, retaining contextual exposed earth rather than a repeated field of bare holes.

## Resource limits

- One shared geometry (12 triangles), atlas and material; instancing per terrain tile.
- One capacity class of 9,216 instances, reusing released buffers; the spare pool is capped at eight.
- Existing bounded terrain streaming remains: 81 target chunks and at most 121 retained chunks. Grass generation is limited to the road landscape's 192 m lateral band.
- Grass generation yields every eight candidates inside the existing 2 ms terrain streaming budget. It is prepared ahead of the driver, not regenerated when the camera turns.
- More coverage necessarily adds submitted triangles. First-pass matched captures added roughly 1.1 million triangles in the roadside view, while geometry/texture resource counts stayed unchanged. This is not a claim of equal frame rate; software-rendered browser captures cannot establish discrete-GPU performance.

## Verification

`tests/grass-cover.mjs` checks production placement in moor, meadow and forest, exact terrain grounding, slope alignment, road/building/water/branch clearance, height diversity, deterministic revisits and buffer reuse. Sampled tiles contain about 8,700 tufts (2.1/m²). A separate flat meadow coverage check puts 99.67% of test points within 0.65 m of a root, with no accidental metre-wide planting gaps.

`tests/botanical-grounding.mjs`, `tests/streaming-pool.mjs` and `tests/scenery-streaming.mjs` check visible triangle grounding, bounded reuse and a 13 km streaming/revisit drive. `tests/grass-scenes.cjs` captures real matched views for the independent reality checker. The audit records the visual revision and any remaining limitations. No screen-space ambient occlusion was added.

Final visual review passed on 31 October 2026 across nine views. The first seven third-pass captures and two current-build meadow/forest-floor captures are assembled in `public/review/grass-density.html`. Narrow blade outlines resolved the previous ribbon/cushion defect. The snow scene still has high-contrast stubble and distant snowy tree blobs; the latter is a wider landscape limitation. The user authorized production deployment on 31 October 2026; deployment status is recorded separately in `artifacts/grass-publication-status.json`.

Production release verified on 31 October 2026: `dpl_6Dm1yTo9EQPuRyfYLm1D8PP8BdZt`. The live HTML and 21 bundle/gallery/atlas files match the reviewed build. Gallery: https://everwild-exploration.vercel.app/review/grass-density.html.
