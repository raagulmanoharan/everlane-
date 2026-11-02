# Visual fidelity verification — 2026-11-02

Base: `00a0b53cdce93d70049f9cffdee90ff3de9ddd9d`.
Implementation branch: `codex/visual-fidelity`.
See [material and rendering decisions](../art-direction/VISUAL-FIDELITY.md).

## Actual browser review

Captured the existing third-person camera in Chromium/WebGL2, seed `evergreen`,
position approximately `[-0.746, 41.889, 180.006]`. Weather, mist, world time and
camera were matched across versions. Baseline captures are 1280×720; final
rainy daylight and night captures are 1920×1080. No generated image substitutes
for gameplay evidence.

Local artifacts (excluded from the application bundle and Git):

- `artifacts/visual-fidelity/before-wet.png`, `before-night.png`
- `artifacts/visual-fidelity/final-wet.png`, `final-night.png`
- `artifacts/visual-fidelity/review.html` — comparison slider
- `artifacts/visual-fidelity/before.json`, `after.json`, `final.json`
- `artifacts/visual-fidelity/shader-probe.json`

Inspected the baseline, first pass, second pass, 1080p candidate and final
screenshots. The initial AgX exposure lifted the scene too far; broad pale water
patches read poorly. Lower exposure/sky fill, finer depression noise, retained
aggregate normals and rougher water corrected the most visible problems. Final
daylight keeps the gloomy palette while separating damp aggregate and pooled
water. Night retains the practical lights and soft atmospheric depth.

The result is still less detailed than the user's reference. Reflections contain
the shared sky environment and local light response, not screen-space silhouettes
of every nearby object. The original low-poly vehicle and environment geometry
remain unchanged. This opening view is countryside; it does not visually prove
the added woodland-verge placement candidates in other streamed regions.

## Checks

- `npm test`: 49 quick checks passed.
- Production Vite build passed; existing large-chunk warning remains.
- Targeted night, road materials, post-processing, precipitation transitions,
  volumetric fog and photography checks passed.
- Actual WebGL material probe: all four shader programs compiled; GL error 0.
- Repeated static probe rendering was identical. Wetness and rain motion changed
  real framebuffer pixels. Rain position-buffer version stayed at 0 while moving.
- Probe textures/geometries remained at 5/4 across repeated frames.
- Final full-game daylight and night capture reports contain no page/shader errors.

## Workload and limits

| Opening scene | Draw calls | Triangles | Rain segments | Geometries | Textures |
| --- | ---: | ---: | ---: | ---: | ---: |
| Rainy daylight, baseline and final | 357 | 3,595,893 | 2,400 | 321 | 193 |
| Night, baseline and final | 367 | 4,497,095 | 2,400 | 321 | 193 |

Counts cover the complete existing render pipeline, including its auxiliary
passes. Counts stayed stable during four additional candidate frames. They are
resource counts, not texture-memory byte measurements or a world-wide benchmark.
Woodland filler can add instances to existing batches outside this opening view.

The host exposes ANGLE/SwiftShader, a software GPU. Four 1080p candidate frames
reported CPU submission of 14.9–27.7 ms and GPU query times of 49.45–52.62 seconds.
Those timings describe this software host and cannot establish desktop frame
rate. Profiling preceded the final exposure/roughness calibration, which retained
the same render passes and resource counts. **1080p/60 FPS remains unverified on
a capable desktop GPU.** No selective SSR was enabled without that evidence.

## Release status

This fidelity pass is saved separately from production. The preceding shared
fog/cloud update was deployed at the base commit above; these later material,
rain and grading changes have not been deployed by this verification run.
