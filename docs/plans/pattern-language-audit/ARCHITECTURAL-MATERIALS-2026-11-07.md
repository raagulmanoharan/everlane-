# Architectural surface pass — 7 November 2026

Request: buildings and other structures should have credible textured materials, comparable in care to roads and foliage.

Baseline: `788748aa56ece2cf34c7d22020df5c35fb79ddbf`, clean branch `feature/architectural-pbr-materials`. Main verified at `9c3e639d6a157f8b3a5051f06b19e5a581987283`; existing regional relocation preserved. No atlas, address, route, collision, discovery or photograph migration. No merge/deploy.

## Reference and observations

[Generated material concept](../../art-direction/references/architectural-materials-concept-2026-11-07.png) is art direction, **not gameplay**. Generated and inspected before adding assets. Actual fresh baseline captures are under `artifacts/architectural-materials-2026-11-07/before`, with frame settings and provenance in `capture.json`. These are native cockpit/third-person stills at QA initial placements, not completed driving journeys.

Fresh code observations: building surfaces used 128–256 pixel painted tiles or colour photographs as bump maps; many landmark metals reused concrete aggregate maps. Authored weathering blended 48% of the mapped albedo back to a flat tint. Scanned roads, foliage, cemetery wood/stone and benches already exist and should be reused/preserved.

## Implementation and acceptance

1. Save matched before captures. Complete.
2. Verify and package CC0 source maps, with hashes, dimensions, physical scale and resource budget. Complete. `game-dev` CLI is unavailable; the existing repository packaging approach and integrity test substitute for its verification/admission commands. No game-dev receipt claimed.
3. Shared, preloaded native WebGPU material library; coherent colour/normal/roughness/metalness sampling; sensible metre scale; no noise phase shifts through brick courses, slate or wood grain. Preserve weather and clone composition.
4. Apply appropriate families across town/commercial/landmark buildings, authored discoveries, structural concrete, masonry walls and metal props. Skip obsolete canvas map generation where scanned maps are supplied. Preserve sign artwork and shared asset ownership.
5. Native diagnostic render gate, targeted material/ownership regressions, build, and four matched gameplay comparisons. Inspect every capture and record shortcomings honestly. Software GPU readback timings are not hardware FPS measurements.
6. Save evidence and Git branch. Do not merge or deploy.

## Asset source

Powered by [Poly Haven](https://polyhaven.com), [CC0 license](https://polyhaven.com/license). Five original 1K sets: concrete_wall_005, worn_plaster_wall, red_bricks_04, rusty_metal_02, roof_slates_02. All 15 maps verified against provider MD5 and local SHA-256 before admission. ARM channels: AO/roughness/metalness. Normal maps are OpenGL +Y, linear. Colour maps use sRGB.

Reuse existing weathered_planks and rock_face_03 maps from Sad Hill. The new package adds 6,938,008 transfer bytes (6.62 MiB; 7 MiB transfer budget) and at most 80 MiB of decoded RGBA texture data including mipmaps, before subtracting replaced procedural maps. It adds no geometry, lights, scene passes, per-chunk texture loads or per-frame JavaScript work. GPU sampling cost still requires measurement; no hardware performance parity claim.

## Review iteration

The first actual gameplay pass was rejected: Concrete Wall 003 had prominent stains that repeated across the long Lido retaining wall, and the rusty metal scan overwhelmed the authored cool paint/copper palette. The replacement Concrete Wall 005 keeps fine pores/trowel relief at its real 1.15 m scan scale. Metal uses coherent stochastic samples, reduced colour saturation and restrained additional procedural rust. Normal, roughness and metalness channels retain the same sampling coordinates. A second gameplay comparison exposed underexposed concrete; a material-local 2.2× linear albedo correction restores readable grey concrete without changing scene lights, fog, exposure or post-processing. The architectural albedo is capped below unit reflectance. Both rejected Lido frames are retained in evidence. The final package is about 0.89 MB larger in transfer than the first candidate; map count and decoded-memory ceiling are unchanged.

Brick/slate/timber retain continuous courses and grain. Nonperiodic metre-scale runoff, damp bases, pits and colour variation break up the larger façades; stochastic sampling blends the amorphous finish maps using matching coordinates for every channel. This suppresses visible tiling; it does not make a finite texture infinitely unique. No geometry displacement/tessellation was added. Relief comes from matched normal maps and derivative bump detail.

## Validation and evidence

- 14 targeted checks pass: asset integrity/ownership/scale, structural mapping, authored weathering, relief, road materials, county lighting, world lifecycle, photography framing, driving cameras, camera transitions, vehicle controls, radio synthesis/state, pavement driving contacts and growth clearance. See checks.json in evidence.
- Native WebGPU diagnostic gate passes dry/wet/snow and four 10 m surface panels. These primitives are diagnostic images, **not gameplay**. Rotated objects, nonuniformly scaled instances and a material clone are included.
- Production build passes; existing Vite large-chunk warning remains.
- Existing snow-material test fails on its old WebGL uniform assertion. Existing landmark-fidelity test fails on `keeper_pier:main road support 0.050354655921580616` versus a 0.05 m limit. Both failures were reproduced in an isolated archive of unchanged baseline 788748a. They are not new material regressions and are not silently marked passed.
- Photo storage browser test passes: reload, original JPEG bytes, 6 MB print, corrupt/full localStorage, atomic duplicate rollback, deletion and unavailable-storage handling. Four matched native gameplay captures pass with zero renderer/local-asset errors, unchanged source during capture, no pending chunks and no recovery. Cameras, weather and lighting match the baseline exactly. Four core material checks were rerun successfully after the final albedo calibration.


## Actual gameplay comparisons

Additional candidate-only detail view, using the native cockpit from the Lido service street. No matching before capture was taken at this closer position. Brick courses, concrete trim, mortar relief and varied wetness are visible; glazing and geometric detail remain separate limitations.

![Actual gameplay: Lido façade from the cockpit](evidence/architectural-materials-2026-11-07/closeup/lido-brick-closeup-canvas.png)


[Interactive before/after sliders](evidence/architectural-materials-2026-11-07/compare.html) (open from the repository/local file server; GitHub displays HTML source). The images below open directly on GitHub. All are unchanged native 960 × 540 captures. No camera/light/exposure changes were used to make the after images look better.

| Location | Before | After |
| --- | --- | --- |
| Observatory / cockpit | ![Before: Observatory / cockpit](evidence/architectural-materials-2026-11-07/before/observatory-masonry-canvas.png) | ![After: Observatory / cockpit](evidence/architectural-materials-2026-11-07/after/observatory-masonry-canvas.png) |
| Lido / third person | ![Before: Lido / third person](evidence/architectural-materials-2026-11-07/before/lido-facade-canvas.png) | ![After: Lido / third person](evidence/architectural-materials-2026-11-07/after/lido-facade-canvas.png) |
| Relay Garden / night cockpit | ![Before: Relay Garden / night cockpit](evidence/architectural-materials-2026-11-07/before/relay-metal-night-canvas.png) | ![After: Relay Garden / night cockpit](evidence/architectural-materials-2026-11-07/after/relay-metal-night-canvas.png) |
| Conservatory / nonwinter third person | ![Before: Conservatory / nonwinter third person](evidence/architectural-materials-2026-11-07/before/conservatory-walls-canvas.png) | ![After: Conservatory / nonwinter third person](evidence/architectural-materials-2026-11-07/after/conservatory-walls-canvas.png) |

Visual review: the Observatory keeps its blue-grey dome instead of the rejected orange rust; Lido concrete has finer subdued marks without the rejected giant repeated stains; relay metal responds to the unchanged red/warm practical lights; the Conservatory's annex walls and roof now read as distinct masonry/slate instead of dark untextured slabs. Fine relief necessarily resolves less at long driving distances. Geometric detailing, glazing depth and the existing scene lighting still limit realism; this pass does not claim a photorealistic finished world.

## Measured resource change

Renderer-tracked device allocations, not total VRAM. Same 960 × 540 views and production passes. [Raw comparison](evidence/architectural-materials-2026-11-07/comparison.json).

| View | Draw calls before → after | Triangles before → after | Extra tracked textures | Total tracked MiB before → after |
| --- | --- | --- | --- | --- |
| observatory-masonry | 420 → 420 | 4,416,845 → 4,416,845 | 53.82 MiB | 455.16 → 509.79 |
| lido-facade | 267 → 267 | 1,325,323 → 1,325,323 | 69.48 MiB | 583.36 → 653.92 |
| relay-metal-night | 421 → 421 | 3,954,554 → 3,954,554 | 69.48 MiB | 445.27 → 516.60 |
| conservatory-walls | 297 → 297 | 1,649,197 → 1,649,197 | 69.48 MiB | 603.94 → 676.22 |

The 53.82–69.48 MiB additional tracked texture residency fits the explicit 80 MiB package cap. No mesh, instance, worker, light or rendering-pass budgets were increased. Shader sampling is more expensive than a flat colour; no hardware FPS parity is claimed. Source JPEGs total 6.94 MB; shared maps preload once rather than on each chunk arrival.

External radio requests were intentionally disabled by the screenshot harness. The radio synthesis/state regression passes; live station reachability was not tested and is not classified as an application defect.

No atlas/site/save/collision changes. The comparison viewer also passed image loading, keyboard slider controls and a 390px mobile layout without horizontal overflow. No merge or deployment. Feature branch: `feature/architectural-pbr-materials`.
