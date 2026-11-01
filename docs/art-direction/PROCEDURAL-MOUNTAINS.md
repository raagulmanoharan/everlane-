# Connected procedural mountain ranges

The latest crest, weathering-map and woodland refinement is documented in
[MOUNTAIN-DETAIL.md](MOUNTAIN-DETAIL.md).

The old distant terrain added four Gaussian belts beside the road. Changing
their heights still produced similar smooth humps, while a coarse middle grid
and repeated rock projections exaggerated the artificial shape.

## Reference and method

`artifacts/mountains/reference.png` is the ImageGen concept created and inspected
before implementation (original `exec-34fa355d-ee7f-4fb2-b820-bb15e0f4ceea.png`).
It guides asymmetric interlocking ridges, dark forested lower slopes, exposed
rock, gullies and irregular snow. It is not gameplay or a runtime texture.

Technical references:

- [Rune Skovbo Johansen: Fast and Gorgeous Erosion Filter](https://blog.runevision.com/2026/03/fast-and-gorgeous-erosion-filter.html): point-evaluable, slope-directed erosion detail; continuity near flat slopes and cellular kernels.
- [Ryan Geiss, GPU Gems 3: Generating Complex Procedural Terrains Using the GPU](https://developer.nvidia.com/gpugems/gpugems3/part-i-geometry/chapter-1-generating-complex-procedural-terrains-using-gpu): world-space procedural fields, domain warping and separating geometric from shading detail.

`mountain-field.js` implements a compact original procedure using quintic
gradient noise and analytic derivatives. Warped, rotated ridged octaves create
connected ranges. A seed-dependent coordinate offset prevents lattice-corner
peaks from always lining up with the world origin. The rise from the protected
road corridor is spread over two kilometres. Three cellular erosion octaves cut tributary-like gullies
along the broad slope direction. Regularized directions prevent abrupt flips
near summits. This is an erosion **appearance filter**, not simulated water
transport or a claim of geologically accurate sediment deposition.

A finite heightmap library would need a separate solution for shared physics,
chunk borders and repeatable arbitrary-coordinate queries. The analytic field
fits the existing endless world without a new package, growing cache or
runtime water-droplet simulation. Returning to a seed and coordinate gives the
same height regardless of query order. Lake basins, coastlines, the near-road
grading corridor and the outer exploration boundary keep their existing rules.

## Geometry and materials

Three preallocated double-buffered grids cover 8,192, 24,576 and 65,536 metres.
Their spacing is approximately 43, 128 and 341 metres. Finer edges converge to
the coarser world lattice; a 25 cm lift and half-metre overlap cover tiny Float32
cracks. Completed tiles replace old tiles atomically. Superseded work returns
its buffer to the pool. Normal and height work yield during construction.

Smooth triplanar rock weights replace abrupt face-axis switches. Two rotated
and differently scaled samples, coordinate warping, mineral variation and
irregular strata break up texture repetition. Concavity darkens gullies and
helps place scree and snow. Snow favours high, sheltered, upward-facing surfaces;
steep faces retain exposed rock. A shared packed procedural map now supplies normals, height relief and
roughness at two scales. Continuous warped canopy shading replaces a visible
grid of circular forest crowns. Existing nearby 3D trees are unchanged.

The existing soft neutral fog, moving mist, volumetric sky cache, film grade
and night lighting remain in use. High terrain and its trees now share a smooth
shadowed-overcast tint, so remote peaks do not turn into pale cut-outs against
the cloud bank. Fog density and the valley mist falloff remain unchanged.

## Budget and verification

Visible mountain vertices rise from 82,690 to 111,747 (about 35%); terrain draws
rise from two to three. Six geometry buffers replace four. There are no new
texture files, shadow maps, light sources or individual distant trees. The
ordinary generation loop retains its nominal 0.8 ms slice budget, now yielding
every 16 height samples. This is cooperative scheduling, not a hard real-time
guarantee; garbage collection or OS scheduling can exceed the slice target.

Five warmed CPU runs of 50,000 boundary-height queries measured median 45.7 ms
for the previous field and 61.2 ms for this field on the shared Node runner.
The richer field costs more to generate; it is evaluated on staged terrain
rebuilds, not recomputed for every visible vertex each frame. The isolated
browser probe measured initial terrain construction at 278 ms versus 154 ms
previously; that synchronous initial work remains behind the loading screen.
These measurements do not predict desktop FPS.

- `npm test` includes analytic-gradient finite-difference checks, seeded
  variation, order independence, erosion continuity and the protected corridor.
- `tests/world-boundary.mjs` exercises lakes, height continuity, bounded caching,
  collision recovery and the off-corridor vegetation limit.
- `tests/backdrop-pool.mjs` checks repeated movement, six-buffer reuse, finite
  vertices, joined LOD edges, stale-job replacement and cooperative completion.
- `tests/mountains-render.cjs` renders the real terrain modules in WebGL2 from
  road, elevated-ridge and snowy-alpine views. These isolated probes deliberately
  omit the rest of the game; they are not presented as gameplay screenshots.
- `tools/capture-mountains.cjs` captures the complete game at a fixed seed,
  clock and weather from west/east mountain views and the road. Actual captures
  and console results are saved under `artifacts/mountains/`. The accepted full
  game captures use the `final-` prefix; `after-` and `review-` are earlier
  iterations. The matched baseline is `before-road.png` versus `final-west.png`.

The render environment uses Chromium/SwiftShader, not desktop GPU hardware.
Resource bounds and correctness are verified here; desktop frame rate still
depends on the GPU and the rest of the scene.
