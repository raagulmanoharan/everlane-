# Complete WebGPU migration plan

> Implementation is now active on `feature/webgpu-full-port`. The planning baseline below is historical. See [current progress](PROGRESS.md) and [the first native review](REVIEW-01.md) for fresh evidence and open gates.

Prepared **6 November 2026**. Status: **planning complete; full-game implementation not started by this change**.

The goal is a complete native WebGPU rendering path for the existing game, preserving its world, controls and saves while improving material response, foliage and atmosphere within measured resource limits. This is a rendering migration, not a new world generator or a replacement of the driving simulation. WebGPU alone does not make the game photorealistic or guarantee a higher frame rate.

[Executable backlog](BACKLOG.json) · [File coverage](INVENTORY.json) · [Meshlet feasibility](MESHLETS.md) · [Acceptance and measurements](VALIDATION.md) · [Cleanup and rollback](CLEANUP.md)

## 1. Verified starting point

- Feature baseline: `75c9e704699eb09df1521a049850396ad37bf71b` on `feature/webgpu-mere-court`; clean before this planning work.
- Fetched `origin/main`: `9c3e639d6a157f8b3a5051f06b19e5a581987283`. Main has **0** commits missing from this branch; the branch has **27** additional commits at this baseline. Preserve those changes. Refresh this comparison before implementation and do not overwrite intervening work.
- Production uses `three ^0.180.0`, currently installed at **0.180.0**, with `WebGLRenderer` in `src/main.js`. The independent sector experiment pins **0.187.0**. The npm latest version was verified as **0.187.0** on the audit date. This plan pins that release; later upgrades need their own compatibility check.
- The named meshlet drawing pipeline is introduced in the official **r187 release**, not a version called “Three.js 5.” It is an **experimental addon**, using compute culling, generated LODs and indirect raster draws. It is not browser hardware mesh-shader support. See [the verified source and restrictions](MESHLETS.md).
- The fixed county is **76.8 × 80 km**, including sea. Resident rendering is bounded; the world is not all drawn at once. The atlas is downloaded/indexed at startup, not regionally downloaded on demand. Retain that distinction when reporting startup improvements.
- Static coverage: **276 tracked source files, including 250 JavaScript files**, plus **153 asset/world files**, **545 tooling/test/experiment files** and **7 root entry/build files**. Every source file has a workstream in [WORKSTREAMS.json](WORKSTREAMS.json).
- Static signals occur in **35 files with `onBeforeCompile`**, **9 with `ShaderChunk`**, **11 with custom shader materials**, **7 with WebGL render targets** and **3 with `renderer.getContext()`**. These overlap, include references/comments and are not runtime material counts. Canvas2D texture generation is separately recorded; it is not an incompatibility by itself.

The inventory is reproducible:

```sh
node docs/plans/webgpu-port/audit.mjs
# After reviewing actual source changes and updating accountable workstreams:
node docs/plans/webgpu-port/audit.mjs --write
```

The checker rejects unassigned source files, stale explicit assignments, dependency cycles, missing task references and inventory drift. It **cannot** prove runtime coverage, reachability or visual correctness. WG02 adds runtime evidence before any deletion decisions.

## 2. What previous experiments establish—and what they do not

The [Mere court study](../webgpu-sector/RESULTS.md) proves a finite sector can render using native r187 WebGPU with TSL materials, depth effects and some original physics/camera code. It does not port the complete cockpit, mirrors, album, weather, streaming or full journeys. Its broad views failed the requested hyper-realism gate.

The [coast refinement](../webgpu-sector/coast/refinement/RESULTS.md) contains seven matched 1600 × 900 material/terrain comparisons. Its candidate terrain is visual-only; it has no matching candidate collision mesh. It must not be copied into the driving world as though physically validated. It also increased reported allocations from 370.96 to 383.56 MiB and increased all-pass geometry work in the recorded views. It is not evidence of an optimization.

Those browser captures used **Google SwiftShader software WebGPU**. They establish rendering behavior on that adapter, not desktop GPU frame-rate parity. Historical WebGL screenshots and earlier performance reports are reference evidence, not fresh matched measurements. No new game captures or hardware benchmark were produced for this planning change.

Useful issues already demonstrated by the experiments:

- Carrying over geometry while dropping GLSL hooks loses wind, snow, patina and other material behavior.
- Overriding foliage color without texture alpha produces opaque leaf cards. Far alpha thresholds and mip coverage can erase crowns.
- Packed normalized byte/short attributes need correct WebGPU layout and normalization; unsupported scalar layouts need decoding.
- Volume-only rendering can accidentally add the sky twice, washing out the image.
- GPU submission and screenshot/readback ordering matter; a successful render call alone does not guarantee a populated capture.
- Better shaders expose weak geometry and composition. They do not fix overly regular hills, repetitive trees or simple buildings automatically.

## 3. Nonnegotiable preservation contracts

1. Keep the county atlas, twelve destination IDs, frozen addresses, parcel identities, building appearance seeds, reserved sites, discovery journal and saved photographs. Changes to render origins or GPU caches must not change canonical coordinates.
2. Preserve Jolt 1.1.1 simulation, ordinary controls, reverse/handbrake, native cockpit/chase cameras, driver rig, recovery fade, radio, map/notebook, phone controller, pause and photo behavior. The existing player driver remains; no new world inhabitants or ambient crowds.
3. Keep wet, gloomy, deserted art direction: neutral/cool fog, blue night fill, warm/red practicals, dark layered foliage and tactile weathered surfaces. Do not make the world sunny, green-tinted, empty, excessively bloomed or uniformly black.
4. Preserve deterministic generation, placement, streaming order independence and resource caps. Do not reduce canopy coverage or render resolution invisibly to claim speed.
5. Do not rebake roads to solve a rendering bug. Road/bridge/terrain geometry and physics must share the same authoritative heights. Any later geometric fidelity change needs collision validation, separate from the port.
6. Follow [AGENTS.md](../../../AGENTS.md) and [reference-first art direction](../../art-direction/REFERENCE-FIRST.md): ImageGen reference **before** creating new visual assets, then inspect actual gameplay. Existing asset reuse and code-only conversion need no invented concept asset. Concepts, diagnostic renders and native gameplay captures are labeled separately.
7. Commit work in reversible feature-branch checkpoints. **No merge or deployment** in this plan. Preserve the branch's Vercel deployment suppression. A new implementation branch must also suppress automatic deployment before its first push.

## 4. Target implementation

Use one pinned Three.js dependency in the production candidate, `WebGPURenderer`, native TSL/node materials and r187 `RenderPipeline`. Import geometry/math from the common Three core where appropriate and node/renderer APIs from their supported exports. The production bundle must not carry the experimental alias workaround or duplicate engine instances.

Proposed module boundaries, refined while preserving public callers:

```text
game simulation / inputs / Jolt / canonical county data
       | read-only frame state, stable IDs, owned scene instances
render/runtime       init, capabilities, frame, resize, loss, diagnostics, disposal
render/materials     semantic surface registry and reusable TSL functions
render/vegetation    faithful normal draws + optional eligible meshlet draws
render/atmosphere    shared sky/cloud/fog/wind/weather inputs
render/pipeline      main view, mirrors, shadows, water, optics, output
render/resources     shared assets, streamed allocations, uploads, caches
render/capture       high-resolution photo render, readback, restore
```

These are intended responsibilities, not permission to relocate every file at once. Extract a boundary when the next task needs it. Keep pure geometry, ecology, roads, physics, navigation and audio functions independent of the renderer. Preserve the current `World` interface until tests establish an equivalent replacement.

Library choices are deliberately narrow:

| Component | Planned choice |
| --- | --- |
| Renderer and shader language | Pinned Three 0.187.0 `WebGPURenderer`, TSL, `MeshStandardNodeMaterial`/`MeshPhysicalNodeMaterial`, `RenderPipeline`; do not start new work on the deprecated `PostProcessing` alias |
| Trees | Retain the repository's vendored EZ Tree generator, presets and provenance; port its rendering rather than replace its deterministic genomes |
| Meshlets | Official same-version `MeshletDrawingPipeline` and `MeshletGeometryUtils`, behind an eligibility/performance adapter |
| Atmosphere | Native node volume techniques and existing seeded density/weather data; no separate opaque fog library with incompatible lighting |
| Water | Port existing geographical water rules; evaluate same-version `WaterMesh` for appropriate reflective surfaces without assuming it supplies river/coast topology or surf |
| Screen-space lighting | Official `GTAONode` or measured `SSGINode`, selective `SSRNode`; not every expensive option enabled together |
| Output/AA | Native bloom and TSL grade/film, `SMAANode` baseline; `TRAANode` only after reliable velocity/disocclusion tests |
| Local lighting | Existing bounded light pools first; official `ClusteredLighting` is a measured alternative |
| Geometry/transport | Preserve existing Meshopt GLTF decoding; evaluate texture compression separately; Jolt/PeerJS/audio/UI stay on their existing contracts |

`three.terrain.js` contains GLSL grass hooks even though its geometry helpers can remain useful. Audit transitive rendering helpers and reimplement only the unsupported surface logic with retained licensing. An npm version bump does not convert third-party shader hooks to TSL.

Each rendered material family gets a stable semantic ID and explicit inputs: source maps, real-world scale, alpha mode, sidedness, weather response, deformation, depth/shadow behavior, environment response and owner. Shared TSL functions implement wetness, projection, normal relief, wear and fog conventions. No global shader-string mutation and no material-color heuristic to guess what a surface represents.

The end state has **one rendering stack**, with regular WebGPU and meshlet drawing paths inside it. During migration, keep the original WebGL build as an isolated reference/recovery artifact, not two permanently maintained implementations in one shipping bundle. Unsupported desktops receive a clear compatibility screen; phones retain the existing landing/controller routes. Do not silently count Three's WebGL fallback as a native WebGPU result.

### Frame and render contracts

- Simulation/input/audio timing stays unchanged. Compile, decode, generate and upload work is bounded and cancellable. A photo or explicit loading step can wait for GPU completion; normal driving frames cannot synchronously drain the queue.
- Define color spaces once: linear HDR processing, one AgX/display conversion, separate final film treatment, ungraded DOM UI. Define depth reconstruction, normals and velocity consistently across all consumers.
- Main pipeline: geometry/depth/normal/optional velocity → restrained contact occlusion or measured SSGI → selective wet reflections → depth-aware atmospheric composition → driving motion/photo optics → bloom/grade → display transform/AA/film. Exact ordering of atmosphere and reflections is validated with transmittance, avoiding double attenuation. A full-screen effect is added only with a stated input/output and cost.
- Mirrors, reflection views, shadows and photos use explicit view policies. They restore layers, fog, viewport/scissor, exposure, render targets and temporal history. They cannot inherit a global material toggle accidentally.
- Large county precision is an early gate. Current near/far values are approximately 0.045/48000 m. r187 meshlets reject logarithmic and reversed depth. Test actual road paint, cockpit and distant silhouettes before choosing tighter per-view clipping or camera-relative render coordinates. Never change saved/Jolt coordinates just to center the renderer.
- Quality controls scale shadow/mirror/volume/reflection work independently. No blanket “ultra” switch that duplicates every expensive pass. Native physics/controls remain the same across tiers.

## 5. Complete subsystem coverage

The linked inventory lists individual files and source-line signals; this table defines what their port must preserve and improve.

| Family | Required work and realism checks | Backlog |
| --- | --- | --- |
| Engine and dependencies | Async boot, actual backend, limits, loss recovery, workers/WASM, same-version addons; audit third-party GLSL and r180–r187 changes | WG03–06 |
| Images, maps and attributes | GLTF/HDR/Canvas/data/3D maps; sRGB vs data; packed normal/canopy formats; alpha mips; compression/provenance; ownership | WG07 |
| Shared PBR | Wetness, grime, snow, roughness, bump/normal relief, metre-scale projection, variation; preserve alpha and emission | WG08 |
| Terrain and roads | Road crown and tapered soil transitions; aggregate, puddles, repaired patches, worn markings, mountains/strata, soil and verge; no collider mismatch | WG09 |
| Built world | Every wall/roof/foundation/shelter/metal/glass/wood/concrete/stone material; cards/decals/maps/signs; Sad Hill tribute; town/destination silhouettes | WG10 |
| Car and cockpit | Paint/clearcoat, glass, weathering, wheel/steering animation, driver, dashboard, native cameras, grounded contact shadows, recovery | WG11 |
| Trees | EZ Tree species/seeds/height variety, full crowns, leaf alpha/rounded normals, bark, exposure, wind, interaction, snow, LOD/reveal/depth/shadows | WG12, WG14–15 |
| Plants and grass | Dense mixed blades/shrubs/ferns/native models, stand-ins, slope/soil placement, seasonal coverage, root-pinned swaying and car disturbance | WG13–15 |
| Illumination | Environment probes, soft daylight shadows, lens glows + real headlamp throw, street/building spill, beacon, signs and bounded practical pools | WG16 |
| Air and sky | Sky radiance, cached clouds, shared advected density, natural height/depth extinction, local light scattering, dark mountain/forest layers | WG17 |
| Weather | Rain, snow, splashes, surface response, dust, gusts, sparse lightning; continuous transitions, cabin/underpass shelter, audio synchronization | WG18 |
| Water/reflections | Sea, lake, river and basin levels/ownership; bed absorption, shoreline wetness, animated normals, rough SSR and environment fallback | WG19 |
| Frame composition | HDR/depth/normal/velocity targets, AO vs SSGI, MSAA/AA, budgets and lifecycle; no double tone map or duplicate fog | WG20, WG23 |
| Secondary cameras | All mirrors, clipping, orientation, layers, lighting/fog, reflection recursion, throttling and history invalidation | WG21 |
| Photography | Driver-seat finder, focus/zoom/DOF, high-resolution detail/readback, instant film, gallery, old/new persistence and state restoration | WG22 |
| World streaming | Fixed atlas/IDs, lookahead, both-branch prefetched reserve, collider readiness, worker backpressure, compile/upload queues, resource disposal | WG24 |
| Native features | Mouse look, keys, phone controller, radio, terrain/impact/weather audio, map/notebook, discovery links, analytics, pause/tab changes | WG25 |
| Authoring and QA | Safe bake outputs, all destination registry routes, tests, native capture adapters, dependency/build packaging, honest hardware telemetry | WG02, WG29, WG31–33 |

### Material and asset strategy

Keep admitted assets and procedural geometry first. Standard PBR properties may map to node materials, but every custom hook must be explicitly ported and checked. Shader conversion must preserve existing inputs rather than merely produce a compilable material.

Photographic roughness/normal maps and meaningful surface-scale variation matter more than adding post-effects. Use coherent wear: damp bases, runoff below ledges, traffic wear, dirt at verges and vegetation rooted in soil. Keep metal/glass response distinct from masonry. Fade tiny normals with distance and provide mipmaps/anisotropy so grit does not sparkle. Stochastic/triplanar blending is selective; three-way sampling on every surface could be expensive.

Evaluate KTX2/Basis and Meshopt packing with visual and decode-cost checks. Meshopt GLTF compression is not meshlet drawing, and compressed download bytes are not GPU memory. Do not replace licensed texture sets without provenance or strip alpha to make them eligible for another renderer.

### Vegetation and meshlet strategy

First reproduce the current vegetation on regular WebGPU. The production tree renderer uses `BatchedMesh` pages, unique tree geometry and per-instance reveal timestamps; these are not drop-in meshlet inputs. Leaves and grass use double-sided/cutout/custom behavior. **Do not remove that behavior to satisfy the addon.**

The meshlet experiment then compares opaque bark/rocks and a separately prepared foliage candidate. Front-sided paired leaf geometry is one hypothesis, not an accepted change: it doubles card geometry, can harm normal shading and still pays alpha overdraw. Small grass blades may cost less as conventional instances. Meshlets should be used where the complete frame measurably benefits, with detailed WebGPU foliage retained elsewhere. [MESHLETS.md](MESHLETS.md) defines the experiment and rejection gates.

### Atmosphere and lighting strategy

Use the official volume-lighting techniques with low-resolution depth-aware local mist and shared seeded 3D density. Reuse current weather state and cloud-cache scheduling. Keep cheap continuous distant extinction for sky/mountains and auxiliary views, then integrate local scattering without fogging the same segment twice. Volumes must fade naturally at extents; their motion is GPU advection, not repeated CPU texture regeneration.

Preserve the 12-slot local lighting capacity as the starting point. ClusteredLighting is an option to measure, not permission to spawn lights across the world. Retain practical light reach, source glow, frontage illumination and bounded shadow updates. Evaluate occlusion and indirect lighting independently; do not stack SSGI, SSAO and contact shadows at full strengths.

## 6. Dependency order and gates

The 35 tasks in [BACKLOG.json](BACKLOG.json) include prerequisites, exact existing reference files, deliverables, acceptance conditions and validation. All are **planned**, including baseline tasks that require new runtime captures. Static planning evidence does not mark implementation tasks complete.

| Stage | Tasks | Exit condition |
| --- | --- | --- |
| Recover and measure | WG01–02 | Restore works; fresh source/runtime inventory and reproducible baseline measurements |
| Native foundations | WG03–08, WG20, WG24 | Native backend, coherent material/coordinate/depth/resource interfaces; unchanged simulation/data |
| Feature families | WG09–13, WG16–19, WG21–25 | Materials, foliage, atmosphere, vehicle and all native features work in candidate views |
| Meshlet and streaming pilot | WG14–15 | Supported geometry tested against normal WebGPU; no loss of foliage behavior or budget breach |
| Integrated pilots | WG26–28 | Mere City civic circuit and coastal forest/lighthouse journeys pass complete native-camera/drive/performance gates |
| County expansion | WG29 | All destination/region/road/material variants validated; no blind rollout based on one attractive screenshot |
| Fidelity and hardware | WG30–33 | Reference-led improvements and complete functional/resource/browser qualification |
| Cleanup and closeout | WG34–35 | Proven obsolete runtime removed; clean reproducible candidate; detailed evidence and rollback ready |

WG14 depends on lighting and the render pipeline: a foliage win measured without shadows or auxiliary views is insufficient. WG15 depends on world scheduling: the addon must not recreate the asset-spawn hitch. WG28 is a hard boundary before county rollout. Existing pattern-language pilot evidence is useful input but is not substituted for these migration gates; this work does not authorize new A19–A22 world expansion.

Every accepted increment is a small commit containing implementation, appropriate checks and evidence notes. Gameplay-neutral extraction, shader parity and visual enhancement should be separately reviewable. Reject or revert an experiment that breaks visual density, controls or the frozen budgets; do not accumulate inactive speculative alternatives.

## 7. Risks and explicit decisions

| Risk | Planned handling |
| --- | --- |
| Meshlet material/object restrictions | WG14 eligibility report; regular WebGPU for unsupported or slower families |
| Built-in simplification removes disconnected leaves/twigs | Compare silhouettes, disable harmful automatic reduction/use existing proven LOD for that family |
| Meshlet preprocessing stalls | Prepare ahead, measure largest single geometry; prove a worker/offline adapter before relying on it |
| Depth precision conflicts with meshlets | WG06 test before renderer choice; no silent reversed/log-depth incompatibility |
| Shader variants compile when lights/weather appear | Stable variants, bounded warmup and upload/compile queues with real telemetry |
| Dense alpha foliage remains fill-bound | Measure pixel overdraw, shadows and AA; do not assume triangle culling solves it |
| Larger GPU allocations/duplicate views | Byte accounting across geometry, textures, volumes, history, meshes and mirrors; fixed residency |
| Uncertain browser/adapter features | Actual capability matrix and loss handling; optional features never required for core gameplay |
| Renderer migration changes appearance | Matched native cameras, linear color audit and layered effect ablations |
| Cleanup removes offline/rare paths | Caller/build/worker/runtime audit, not “unimported from main” deletion |
| Real GPU unavailable in this environment | Continue source/correctness work; keep hardware acceptance explicitly open before promotion |

No path tracing, Cycles baking, hardware ray-tracing requirement, full-world resident geometry or unrelated road redesign is part of this port. More expensive rendering can remain a later measured experiment; the product needs responsive driving first.

## 8. Definition of a complete port

A successful build or a green shader compiler is insufficient. Completion requires all tracked source families reconciled with the runtime inventory; every required feature rendered on native WebGPU; unchanged addresses/saves/physics; complete ordinary-control trips; native day/dusk/night visuals and weather transitions; bounded repeated streaming; qualified hardware frame pacing; and obsolete WebGL-only runtime removed after those checks.

The final report will include actual gameplay before/after sliders, moving footage for wind/fog/LOD, measured CPU/GPU and memory data, meshlet-versus-regular outcomes, browser support, and remaining visual limits. No “hyper-realistic,” “all surfaces drivable” or “performance parity” claim without the corresponding evidence. The deliverable ends as a committed, reviewable feature branch, with no merge/deploy.
