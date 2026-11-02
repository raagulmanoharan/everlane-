# Realism completion plan and evidence

Baseline: main `5707e94`, the user's wet-highway reference and the actual
`artifacts/visual-fidelity/completion-before-{wet,night}.png` captures. Driving,
camera, road/world layout and the deserted overcast mood are preserved.

The seven follow-up interventions are complete in code. The original request's
atmosphere and post-processing requirements are also tracked explicitly below.
Hardware performance acceptance remains open; it is not replaced by a software
renderer result.

| Intervention | Implemented / retained | Evidence and status |
| --- | --- | --- |
| Road | Shared scanned albedo/normal/height/roughness; smaller broken puddles; jittered asphalt repairs; gritty shoulders; filtered relief; less abrupt wet/dry roughness | Revised wet/dry/night gameplay captures and actual WebGL reflection/normal probe. Implemented and reviewed. |
| Lighting | More HDR contribution, less flat hemisphere fill, slightly stronger diffuse directional light; original physically attenuated headlamps and AgX exposure retained | Same exposure and seed; night remains readable. No new lights, shadow maps or runtime probe bakes. Implemented and reviewed. |
| Atmosphere | Existing moving, depth-clipped, height-dependent 3D fog retained; modest reduction of scattered brightness, with density and streaming concealment unchanged | Mountain/sky/road views, volume tests and existing continuous falloff checks. No new fog layer or near-camera clearing. Implemented and reviewed. |
| Vegetation | Wider seeded crown/branch architecture; irradiance-driven thin-leaf transmission; varied blade heights, bends and widths | Tree/verge close-ups, native geometry/fidelity checks and 13 km streaming checks. Native branch/leaf budgets, alpha testing, batching and LOD policy retained. Implemented and reviewed. |
| Mountains / sky | Sobel-smoothed terrain normals; physically smaller rock bump amplitude; footprint-filtered detail; connected cloud decks with lower fringes | Mountain and sky views; terrain/seam tests; cloud motion/seam/resource WebGL probe. Heights, silhouettes and world layout unchanged. Implemented and reviewed. |
| Car | Original model/atlas retained; filtered paint beads and vertical runoff; weather-dependent clearcoat; glass precipitation blends continuously; tyre-contact shadow fits actual deck/terrain contacts and visual road ribbon | Actual car/third-person images; dry/wet shader probe; tilted-deck, road-ribbon and airborne tests. Implemented and reviewed, including final contact correction. |
| Rain | Existing camera-relative GPU rain plus a bounded field of subtle ground impacts; puddle ripples retained | Actual moving pixels; dry/water/covered-area exclusions; stable buffers and disposal checks. Implemented and reviewed. |
| Post-processing | Existing single HDR → AO/SSR/volume → restrained bloom/grade → AgX/sRGB → FXAA → fine film pipeline retained | Pipeline/order/resize/transition tests; actual shader probes and gameplay images. No added sharpening, TAA history, blur or duplicate grading. Verified. |
| Performance | Fixed resource budgets, shared assets, asynchronous workers and adaptive reflection budget retained; bounded GPU timing instrument added for QA | CPU streaming and long-drive/resource checks passed. 1080p / 60 FPS on a capable GPU remains **unverified** because this host exposes only SwiftShader. |

## Reference and actual review

ImageGen reference: `artifacts/realism-completion/reference.png`, original
`/workspace/generated_images/exec-9136cc5c-7eca-4707-824a-c1d811fdf300.png`.
Generated before adding the new visual forms. It is a concept, never gameplay
or evidence of achieved fidelity.

Actual captures: `artifacts/realism-completion/first-{wet,road,tree,ground,mountain,sky,car,night}.png`.
Review found overly bright puddle patches, overly even cloud density and a buried
car-contact shadow. The second iteration reduced puddle reflectivity, retained
more aggregate relief beneath water, and restored cloud thickness variation:
`second-{wet,sky,car,night,dry}.png`. These images have no page/shader errors.

The road shadow was below the visual asphalt ribbon: ordinary tyre collision is
on terrain, while asphalt is offset slightly above it. The final correction fits
the actual four tyre contacts and makes one receiving-road query, replacing the
old per-vertex terrain sampling. It preserves deck elevation and hides the shadow
when all tyres are airborne. Final actual views: `final-{wet,car}.png`.

The capture fixture advances six seconds with the handbrake held to let the glass
acquire wetness; its previous frozen-at-start image incorrectly showed dry glass
in heavy rain. Camera/physics behavior is not changed for the capture. Close-ups
use existing QA survey cameras; wet/night/dry driving views use the actual third-
person driving camera. Final driving and car captures have no page/shader errors
and show the contact shadow above the asphalt. The second wet capture records glass wetness 0.903 and four
wheel contacts.

## Budgets and validation

- Ground impacts: 144 recycled world cells, 576 GPU points, one draw, at most eight
  surface queries per update. Stationary animation uploads no new root buffers;
  dry weather performs no surface queries. Underwater, covered-underpass and
  authored-site cells are excluded conservatively.
- Cloud budget unchanged: 32 steps, 1024 × 256 directional cache, one of 16 strips
  per moving frame, three fixed targets and a shared 512 KiB density volume.
  Mirror/photo renders reuse the completed cache.
- No additional material textures, native tree geometry budgets, lights or shadow maps.
  Car beads, repairs and runoff are procedural shader detail. All new resources
  have matching disposal paths. The matched wet-drive captures retain **198
  textures**; geometry rises from **325 to 326** for the splash field, with
  576 points. Small triangle/draw differences also reflect the seeded crown
  variation and visible LOD batches, not a second world render.
- Main-world CPU streaming run: 1,400 updates over 700 m, median **2.90 ms**,
  p95 **4.40 ms**, p99 **6.10 ms**, maximum **16.40 ms**. All inspected nearby
  chunks were present. This is CPU work without WebGL, not overall FPS.
- Long-distance scenery check: 12.98 km, at most 89 resident chunks against the
  121 cap, 48,691 shared-resource identity checks, new trees at least 255.9 m ahead.
- Isolated splash receiving-surface workload: 2,399 warm updates over 1.2 km,
  median **0.025 ms**, p95 **0.103 ms**, p99 **0.343 ms**, maximum **25.17 ms**.
  A fresh prototype's cold authored-site planning took **7.14 s**, normally
  prepared during game loading; that cost and four warm spikes are preserved in
  `rain-cpu.json`, not discarded or described as a hard frame-time guarantee.
- Actual WebGL scanned-road probe: 18 runnable programs, GL error 0, measurable
  scanned-normal and selective-reflection changes; 7 geometries / 25 textures
  remain stable. Dry and snow disable wet-road SSR.
- Actual WebGL rain/finish probe: dry/wet, moving rain and subtle ground impacts
  change rendered pixels; repeating the same state is deterministic; stationary
  rain/impact roots retain the same buffer version.
- Actual cloud probe: deterministic repeated frame, smooth one-frame motion,
  visible 60-second movement, seam difference below 0.001 / 255, four stable
  textures and no shader/GL errors. No unfinished cache strips are shown.
- Full quick suite: 52 checks (including new impact/contact/query-lifetime checks),
  plus terrain-boundary and long-distance scenery tests. Production build passes.

GPU timing is opt-in through the QA interface and measures only the main scene
and compositor command stream, excluding mirror/cloud-cache updates. Queries
never span RAF idle time, never block on readback, keep at most four pending
queries and 120 samples, discard disjoint clocks and clean up on disable/disposal.
`tools/profile-laptop.cjs` records frame intervals, long tasks, renderer identity,
GPU main-render timings when supported, draw calls, triangles and quality changes.
Its hardware-only option refuses to report software rendering as desktop FPS.

## Practical limits

This is a visual improvement, not a claim of matching the supplied reference.
The procedural tree silhouettes, atlas-based car and coarse distant geometry
remain recognizable at close range. Puddle reflections outside the screen use
the static overcast HDR probe, so they cannot reproduce every nearby object.
Ground impacts deliberately avoid authored campuses until roof coverage can be
represented cheaply. A target-GPU 1080p drive is still required before declaring
the 60 FPS performance criterion met.
