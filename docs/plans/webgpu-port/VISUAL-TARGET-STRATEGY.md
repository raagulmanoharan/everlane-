# Wet-highway visual target: production strategy

**Original planning checkpoint: 6 November 2026.** The subsequent [implementation review and actual before/after](VISUAL-TARGET-REVIEW.md) record partial material/foliage work. The plan below remains the target, not a completion claim.

The target is the user's latest wet-highway image: granular black asphalt, irregular water films, worn markings, a grounded weathered car, dark full vegetation, layered mountain silhouettes and a continuous overcast sky. Its production method is unknown. It is an art-direction target, not evidence of an achieved browser frame or a promised frame rate.

The strategy is to make one existing playable corridor convincing at ordinary driving height, qualify it in motion, then extend the same material and lighting rules through the existing pilots. Adding a rendering library is useful only when it improves a demonstrated gap. Most of the immediate gap is surface authoring, vegetation structure, scale and lighting coherence.

## Baseline and evidence

- Planning base: `461c7a2ab7fb748fcd8452dd6181e4f83f4750f5`, `feature/webgpu-full-port`. Fresh fetch: `origin/main` is `9c3e639d6a157f8b3a5051f06b19e5a581987283`; feature is 35 commits ahead, zero behind. Checkout was clean. Existing work remains intact; no merge/deployment.
- **Fresh observations in this checkpoint:** source/dependency review, asset provenance review and inspection of the saved images below. No new browser run, drive or benchmark was performed.
- **Historical actual gameplay evidence:** [current fog candidate, native chase](evidence/xzfog/after-chase.png), [native cockpit](evidence/xzfog/after-cockpit.png), [earlier grove/grass candidate](evidence/grass-system/game-after.png). These are native-camera stationary QA placements at 960 × 540 on SwiftShader, not complete drives. The grass image predates the horizontal-fog change. Different locations/framing prevent a pixel-matched comparison with the user's target.
- [Review 03](REVIEW-03.md), [review 04](REVIEW-04.md), [grass review](GRASS-SYSTEM-REVIEW.md) and [fog review](XZFOG-REVIEW.md) retain successes, rejected variants and failures. There is no complete rendered pilot journey or real-hardware performance pass yet.
- This supplements [the migration plan](PLAN.md), [WG backlog](BACKLOG.json) and [acceptance requirements](VALIDATION.md). It does not reset their status. [The visual work queue](VISUAL-TARGET-BACKLOG.json) maps each proposal to existing WG tasks. WG28 still gates WG29; pattern-language A19–A22 remain gated by the original pilots.

### What is actually missing

| Target cue | Saved candidate observation | Intervention and evidence needed |
| --- | --- | --- |
| Fine asphalt aggregate beneath coherent broad sky reflections | Fine texture exists, but large soft grey patches dominate the approach road | Inspect albedo/normal/roughness/water/reflection channels independently; correct water placement, normal filtering and reflected radiance before changing exposure |
| Full, dark vegetation with individual leaf scale | Grove crowns show obvious leaf clusters; headlit grass looks pale and wiry; distant grouping is weak | Species-scale leaf geometry/atlases, fuller clump profiles, light-dependent leaf response and coverage-preserving LODs |
| Distinct ground, forest, ridge and sky layers | Coast hills read as broad smooth masses; sparse intermediate woodland gives little depth | Multi-scale terrain forms, slope-aware rock/soil, irregular forest masses and valley mist; preserve appropriate coastal openness |
| Car and structures feel embedded in the scene | Car paint is comparatively uniform; roadside barriers have repetitive simple profiles | Material-specific wear, bevels/edge normals, contact shading and coherent nearby light |
| Overcast sky with large connected weather systems | Clouds still have conspicuous repeated-looking soft patches | Broad stratus structure, restrained small detail and shared sky/environment lighting |
| Fine detail remains believable while moving | Still captures cannot establish this | Continuous native-camera clips; foliage, wet specular, fog, shadows and streaming tested together |

These are observations and hypotheses, not claims that every cause is proven. For example, a grey puddle may come from reflection, material response or grade. V01's channel captures decide which.

## 1. Freeze the look and the measurement conditions

Use a **400–800 m section within the existing coastal forest/Keeper Pier pilot journey** as the first reference corridor. Select the exact start/end from the frozen atlas during V01; do not invent addresses or rebuild the approach to resemble a straight reference road. Use the same car, native chase/cockpit FOV, weather and camera offsets throughout comparisons. Keep the full pilot journey as the eventual acceptance route.

Create a compact look specification: blue-grey overcast illumination, dark non-black foliage, restrained warm headlamps, wet but non-mirror asphalt, readable shadow detail, and silhouettes separated by distance. Maintain wetness when rain pauses. Night remains naturally blue with warm/red practicals. No inhabitants, animals or crowd ambience.

Lock exposure while authoring materials. Capture final output plus albedo, normals, roughness, wetness mask, lighting-only, shadow/AO, reflection and atmosphere ablations. Inspect 100% crops of road, leaves and car at actual 1080p output; a downscaled beauty image hides defects. Do not tune the whole world to one camera.

Before creating or materially redesigning visual assets, follow [AGENTS.md](../../../AGENTS.md) and [reference-first direction](../../art-direction/REFERENCE-FIRST.md): generate a focused ImageGen reference, label it concept, then compare the actual game against it. The supplied target remains the controlling brief. Generated images must never be presented as gameplay or treated as physically calibrated PBR maps.

## 2. Material and asset contract

Every admitted surface set records source/license/hash, real-world coverage, color space, normal convention, channel packing, mip policy and compressed/uncompressed size. Use sRGB for base color and emissive artwork; normals, roughness, metalness, height and masks are linear data. Check UV orientation, handedness and tangent/world-space normal conversion under nonuniform instance scaling. Do not assume every packed texture is ORM: the existing road texture is **R=height, G=roughness, B=unused**.

Use `MeshStandardNodeMaterial` for ordinary porous surfaces and cutout plants. Reserve `MeshPhysicalNodeMaterial` for materials that benefit from a separate coating/specular response: car paint, glass, wet road/water film. Wet stone, foliage and mud must not all acquire the same glossy coat. Stone, paint, water, asphalt and rubber are dielectrics; exposed metal needs its own mask. Use geometry where silhouette or contact changes, normals for small relief, and bounded close-range height effects only where they survive movement.

Author at three scales: **large form** (road crown, embankment, rock face, tree canopy), **wear pattern** (repairs, drainage, bark ridges, stains), **microstructure** (aggregate, pores, leaf veins, paint texture). Noise alone at all three scales produces the current synthetic look.

### Concrete asset choices

| Family | Reuse/first candidate | Required preparation |
| --- | --- | --- |
| Asphalt | Existing CC0 [Poly Haven Asphalt 02](https://polyhaven.com/a/asphalt_02), 2K, 3 × 3 m | Preserve measured scale and matching normal/roughness/height; author road-specific repair/drainage masks rather than replacing it with a larger generic texture |
| Sky lighting | Existing CC0 [Kloofendal Overcast](https://polyhaven.com/a/kloofendal_overcast) | Calibrate brightness/color against visible procedural sky; PMREM once per admitted probe, no per-frame environment rebake |
| Soil, litter, gravel | Admitted `brown_mud_leaves_01`, `gravelly_sand`, `Grass004` color assets | Audit complete channels; current scenery manifest lists color-only files. Retrieve matching source normals/roughness/height where available and verified, or author clearly labelled approximations; do not imply a color image is a scanned PBR set |
| Cliff/stone | Admitted [Rock Face 03](https://polyhaven.com/a/rock_face_03); matching rock maps also recorded in Sad Hill manifest | Unify duplicate ownership, validate alignment/resolution, use slope-aware projection and large geometric strata |
| Bark and trees | Vendored EZ Tree `release/v2.0.0`, commit `9c4428c`, existing ambientCG Bark001–003 sets | Preserve seeds and species; improve leaf scale/branch hierarchy and atlas cutouts; regenerate stand-ins from approved full trees |
| Grass/ferns/shrubs | Current curved-blade grass and EZ Tree shrubs; selected properly licensed low plants if needed | A few distinct botanical families with genuine volume and rooted soil contact; no bright flat repeated stamps |
| Walls/boards/civil structures | Existing structural materials, CC0 weathered planks, admitted rock/prop assets | Build a small coordinated concrete/plaster/wood/corroded-metal palette with matching surface channels, local wear masks and bevelled forms |
| Hero car | Existing vehicle mesh and separated materials | Inspect UVs/normals; add panel-specific wear, seals and varied glass/paint/rubber response without replacing the vehicle identity |

Existing provenance: [road](../../../public/assets/road-pbr/manifest.json), [ground](../../../public/assets/SCENERY-SURFACES-LICENSE.txt), [rock](../../../public/assets/ROCK-FACE-LICENSE.txt), [EZ Tree](../../../src/vendor/ez-tree/PROVENANCE.json), [Sad Hill](../../../public/assets/sad-hill/manifest.json). New catalog access to Poly Haven's asset API returned HTTP 403 during planning. New asset candidates are therefore **not downloaded or admitted**; this is an external service limitation, not a game defect.

Start with shared 1K/2K sets; allow 4K only where native camera/photo crops demonstrate need. Record physical texel density rather than simply choosing bigger files. Use world-anchored variation and coherent material transitions to break repetition, while preserving texture derivatives. Correct normal rotation when rotating texture samples. Prefer mask/vertex blends and sparse geometry over many transparent decals. Compress tested assets with KTX2/Basis Universal: UASTC is a candidate for normal/alpha-sensitive data; compare alternatives for color. Inspect foliage mip coverage and normal/specular stability after compression. WebP disk size does not describe GPU residency.

## 3. Road, verge and ground: the first visual gate

Retain the existing scanned road material and existing physical cross-section. First verify its crown, taper, shoulder and collision against the actual route. Repair demonstrated discontinuities only. Preserve frozen junctions, ramp levels and destination entrances.

Derive large wet areas from stable drainage, crown, low points, wheel wear and edge accumulation. Use independent small scan-height detail for water between aggregate. The current `pooledWater`/scan-height combination is a starting point, not proof of physical pooling. Avoid a noise threshold that paints equally sized islands everywhere. A puddle has a smoother water normal and stronger grazing reflection; the surrounding saturated asphalt still exposes coarse aggregate and darker diffuse response. Keep tar seams and repairs distinct. Headlight reflections must follow view angle and normal roughness, not a painted highlight.

Road markings share the road's relief and wetness but retain their own paint roughness, chipped coverage and dirt in recesses. They must not float, z-fight, look freshly printed or disappear at distance. Road edges meet irregular gravel, dark soil and shallow drainage before rooted grass. Plants emerge from soil-filled cracks and margins, not intact traffic lanes. Low-frequency ground bumps must agree with the collider; millimetre-scale shader relief need not alter physics.

**Gate:** at native chase/cockpit height, aggregate, water film and road paint read as different materials; the close road has fine detail while the horizon filters cleanly. No repeating puddle stamp, bright grey camouflage patches, crawling grain, abrupt shoulder seam or vehicle snag. Capture wet/raining and wet/rain-paused states, a full corner and a bridge/deck transition.

## 4. Vegetation: fullness, darkness and stable motion

Retain EZ Tree as the seeded structure source; do not assume turning every tree to full LOD fixes its silhouette. Calibrate leaf size, branch taper, canopy layers and species proportions against the target. Reduce obvious flat leaf sprays and exposed repeated branch fans. Use alpha-tested cards with appropriate normals for volume, correct reverse-face lighting and bounded thin-leaf transmission. Transmission responds to incident sky/lamp light; it must not be an emissive brightness hack. Preserve leaf detail and dark interior occlusion without turning crowns into black blobs.

Build communities, not uniform scatter: upper canopy, irregular smaller trees, sparse shrubs, broad low plants and grasses over a dark litter/soil base. Preserve existing tree identities; any approved supplementary plants get deterministic derived identities instead of reseeding the existing world. Cluster by moisture, slope and exposure; retain entrances, sight lines, stopping areas and structural access. Mountains need woodland patches on suitable slopes and valleys, not a row crowning every ridge.

Near groundcover combines several blade widths, curved clumps, broad leaves and occasional ferns. Use the existing GrassSystemThreeJS-inspired resting arcs and coherent GPU wind; improve pale headlight response and thin-tip aliasing before raising counts. Mid-distance volume comes from economical clumps, then coverage-preserving stand-ins. Far representation must match silhouette, dark value, scale and wind phase of the full plants. Inspect all transitions in reverse as well as forward; do not expose a ring of new detail around the car.

**Meshlets:** keep the user's rich-foliage goal in WG14–15, but compare normal WebGPU batching with eligible meshlet bark/opaque geometry and a separate leaf candidate. r187 rejects the current double-sided/BatchedMesh combination; paired leaves are experimental, increase geometry and need shadow/LOD/wind checks. They do not solve transparency overdraw or shader compilation stalls. Never thin the crown to win a timing result. Small grass can remain instanced if that preserves fullness more efficiently. See [exact restrictions and admission gate](MESHLETS.md).

**Gate:** full believable silhouettes from front/back and below; no pale headlit wire field, visible card rectangles, white distant tree crowns, root hovering or sparse LOD gaps. Short calm/gust clips must show rooted bending and coordinated movement rather than shaking. Main view, mirror, shadow and photo representations agree.

## 5. Terrain, mountains and built surfaces

Use connected ridges, saddles, drainage cuts, outcrops and erosion at different scales. Existing mountain/terrain fields are the base; improve their structure rather than stacking unrelated noise. Precompute/cache any expensive erosion in authoring/worker tooling. This is derived geometry work, not a return to the rejected Cycles scene-baking experiment. Near drivable land and collision must share the same height source; distant visual meshes must not intrude into accessible areas.

Add height/slope-aware rock, wet earth, scree and litter with matching normal/roughness detail. Material strata follow the rock form; grass follows usable soil; trees thin out on exposed steep faces. Establish foreground slopes, intermediate dark forest and at least three readable ridge distances where geography supports them. Fog separates them without whitening every ridge. Keep hills and valleys around existing secret locations, not generic flattened campus pads.

Buildings, barriers, piers, lamp housings and signs need small bevels, appropriate thickness and specific weathering. Water streaks start below drainage edges; soot/rust originates at fixtures; dirt collects at bases and sheltered joints. Use trim sheets/shared scan sets with unique large wear masks. Avoid repeating the same stain pattern on every wall. Sparse modelled roots, creepers or rubble must have contact and soil, not cover errors with clutter. Keep billboard and map art legible from native driving views.

**Gate:** low sun is not required to see surface form; the overcast scene retains relief. No broad smooth untextured slopes, texture grids, stretched cliff maps, floating foundations, duplicate rails or artificial clean pavement borders.

## 6. Lighting, car and reflections

Calibrate one overcast sky/environment/ambient relationship first. Keep the visible sky and reflected environment consistent in luminance, hue and horizon direction. Use restrained broad directional lighting and bounded soft shadows; do not compensate for missing sky fill with many new point lights. Headlamps and practical fixtures illuminate nearby surfaces and have visible emitter sources. Their shadow ranges, fog scattering and wet-road reflections must line up.

Maintain tyre/underbody contact and sheltered darkness. Compare the current bounded contact AO with native GTAO only if existing AO cannot resolve a demonstrated problem. Apply occlusion to indirect illumination without dark halos across fog or direct-light patches. Do not run two AO systems together. Night should have readable blue ambient form and local warm light, not pitch-black walls next to glowing bulbs.

Car paint needs a base layer and restrained weathered clearcoat, panel-to-panel roughness variation, rain/water traces and dirt concentrated below seals and around lower panels. Glass needs plausible Fresnel reflection, slightly different roughness at clean/wiped regions, cabin visibility and correct normals. Rubber stays soft/dark, exposed metal stays local. Avoid a uniformly polished showroom car or uniformly matte toy. Preserve driver, mirrors, cockpit and native photo optics.

Keep PMREM sky reflection as the reliable baseline. Improve **selective SSR** only on eligible wet road/water surfaces, with actual surface normals/roughness, confidence falloff and offscreen fallback. The existing SSR uses a bounded custom path; compare it with r187 `SSRNode` rather than enabling both. Native SSR's default nonmetal policy is unsuitable for asphalt unless configured explicitly. Its stochastic mode also needs tested denoising, and its optional environment input is not simply the existing PMREM texture. Account for any added normal/roughness/velocity targets before adoption.

Water near the lighthouse gets world-scale waves, darker depth, coherent sky response, shoreline wetness and subtle foam only where geometry/wind justify it. Start by improving the current native water. `WaterMesh` is an alternative to evaluate, not a mandatory replacement or extra full-scene reflection pass. No global realtime cubemap updates. A local reflection probe/planar view is only a bounded site experiment if the current fallback demonstrably fails and the extra scene render fits budget.

**Gate:** reference-like separation comes from light and material response, not crushed blacks. Inspect road/car/railings under lamp toggles with exposure held. Camera rotation must not produce black SSR edges, reflections through hills, popping highlights or disconnected headlamp cones.

## 7. Atmosphere, rain and image processing

Keep the native XZ visibility rule as the player-centred distance component, alongside height-dependent dynamic mist. **XZFog is not a cloud or rolling-fog generator.** Continue with one coordinated extinction model: continuous near-car falloff, broad world-anchored advected banks, low valley accumulation and clear separation between foreground and distant ridges. Do not duplicate extinction between surface fog, local volume, sky and reflection paths. Retain blue-grey neutral air; avoid the green cast and white silhouettes previously rejected.

Rework cloud structure at the existing bounded volume budget first: connected stratus cover with large variations in thickness, a few broad light gaps and restrained high-frequency noise. Do not make the sky a field of equal blobs. Cloud and ground mist share weather/wind parameters but have different spatial scales and heights. Increase sample count only after proving that undersampling, rather than density design, is the visible defect. Noise advects continuously; camera movement must not drag the weather with it.

Rain is GPU-driven and camera-relative, with broad density variation, soft near/far fading, wind-aligned streaks and controlled opacity. Use a bounded nearby splash pool and local puddle ripples, not CPU raycasts per particle. Preserve wet surfaces after rain stops. Rain/snow transitions blend density and surface response gradually. Wind changes plants, water and mist coherently; thunder remains sparse. Droplets on car glass are localized, and the driving camera is not covered in perpetual lens dirt.

Keep one AgX output transform. Grade only after materials/lighting pass: modest contrast, protected highlights, dark but readable foliage, restrained saturation. Bloom is for headlamp/practical highlights and a little wet specular, not a fog-white wash. Halation and grain remain subtle; chromatic aberration should be almost imperceptible. No sharpening until sampling/AA is stable. Driving blur remains slight; depth of field is principally for the native camera/photo mode.

**Image stability is a first-class feature.** Current FXAA cannot establish temporal stability for fine moving foliage and wet specular. First fix overly sharp normal maps, roughness aliasing, alpha-coverage mips and texture filtering. Then compare native SMAA with a properly integrated TRAA candidate. r187 SMAA belongs before sRGB conversion; TRAA needs scene velocity and correct previous-frame motion for car, foliage and camera, plus reset on recovery, camera cut, photo resize and streamed arrivals. Test fog/SSR history and disocclusion. A ghosted smooth frame is a failure. Keep the simpler baseline if temporal reprojection is not correct.

**Gate:** a 10–20 second native driving clip shows no fog wall, cloud tiling, leaf shimmer, headlight trails, rain pop or smeared roadside detail. Still-image gains alone do not pass.

## 8. Libraries and processing decisions

| Tool | Decision | Why / condition |
| --- | --- | --- |
| Three.js `0.187.0`, WebGPURenderer, TSL, RenderPipeline | Retain exact pin | Native implementation already exists; one renderer/version and shared material contracts |
| EZ Tree vendored release | Retain and refine | Deterministic botanical structure and existing provenance; geometry/atlas quality needs art work |
| GrassSystemThreeJS | Retain the reviewed native adaptation | Do not install its WebGL `onBeforeCompile` demo or random uncullable field into this runtime |
| XZFog | Retain independently implemented TSL distance rule | Combine with lit height fog; the linked WebGL patcher is not a native volume system |
| MeshletDrawingPipeline, same Three pin | Gated experiment | Rich crowns must remain full; measure preparation, culling, total frame time and memory, not just triangle counts |
| Native SSRNode, GTAONode, SMAANode, TRAANode | Bounded A/B candidates | Sources verified in installed r187. Each replaces an equivalent path only after image/motion/budget gates |
| SSGINode | Deferred optional experiment | Adds sample/denoising cost; ambient lighting/contact/reflections come first. Not a browser Lumen substitute |
| WaterMesh | Optional water comparison | Existing native water may be cheaper and sufficient; count auxiliary scene renders |
| KTX2Loader + Basis Universal | Proposed offline texture pipeline | Capability-tested compressed formats, mip/alpha/normal validation, bounded worker/transcode/upload work |
| glTF-Transform + meshoptimizer | Proposed pinned offline tooling | Validate/simplify/pack selected models while preserving silhouettes, material groups, units and collisions; do not add another runtime engine |
| Blender authoring / cached terrain generation | Optional offline asset preparation | Bevels, normal/UV repair, heightfields and derived LODs; no full-world realtime path tracing or Cycles lighting bake |

No new library was installed in this checkpoint. New tooling versions and licenses must be pinned during admission. Native addon availability does not establish acceptable cost or integration correctness.

## 9. Performance and streaming strategy

**Provisional qualification target:** 1920 × 1080 internal resolution, 60 FPS on a measured representative desktop GPU; a separately labelled integrated-GPU tier may use lower internal resolution/effect sampling. Exact supported hardware/tier settings are frozen after V01 measurements. Do not hide a resolution drop in before/after comparisons or claim Unreal Engine parity.

Proposed high-tier budgets: full-render-callback GPU p95 ≤14 ms and main-thread game-work p95 ≤4 ms, with whole-frame p95 around 16.7 ms and p99 ≤25 ms. CPU and GPU overlap; these are separate budgets, not quantities to add. They are targets, not achieved numbers. Compare p50/p95/p99 across repeated identical cold/warm routes and reject >5% total p95 regression without a documented budget trade. Record all >50 ms long tasks and asset admission stalls. Zero repeated asset-induced >50 ms main-thread tasks is the streaming gate; first boot is reported separately, not hidden.

Preserve existing resident caps until measured reallocation is approved by the budget record. Current historical coast→city inventory reports about 530 MiB source buffers and 906 MiB renderer-tracked allocations; these overlap in meaning and are **not measured physical VRAM**. Establish per-family resident/peak caps and a repeated-trip plateau before raising vegetation counts. Post already estimates 36 bytes per output pixel for its main chain alone; added MRT/history/reflection targets must be charged explicitly. Do not describe compression or meshlets as free memory.

Prefetch ahead along the road graph, including plausible forks and reverse travel. Use maximum speed × measured high-percentile prepare/upload latency plus a safety margin to size the ready distance; ensure it exceeds the visibility distance. Fog masks distant LOD boundaries, not main-thread freezes. Bound the resident region with eviction and hysteresis; the entire 76.8 × 80 km county never needs to render at once. The existing atlas startup/index costs remain part of boot measurements, not claimed to be regional downloads already.

Decode/generate on workers where supported, pool geometry/materials, upload in small measured slices, and prewarm shader variants before visible admission. r187 meshlet preparation can block within one geometry even when called `prepareAsync`; establish worker/offline serialization and versioned cache validity before normal streaming adoption. Cache by source hash, generator/version and quality representation without changing world/save identity. Avoid per-blade CPU simulation and runtime texture baking.

Tune the measured limiting pass: foliage overdraw/shadow work, reflections, volumes, geometry, upload or JS traversal. Static object counts alone do not identify a bottleneck. Adapt resolution or effect sampling with hysteresis where acceptable; do not abruptly thin trees, erase grass or shorten fog-visible scenery. Benchmark mirrors/photo separately and verify their resource disposal. GPU readbacks used for QA must not run in the ordinary frame loop.

## 10. Delivery sequence and review gates

The detailed dependencies, source touchpoints and acceptance are in [the machine-readable queue](VISUAL-TARGET-BACKLOG.json). All entries are proposals, not completed work.

1. **V01–V02: establish evidence and material contracts.** Freeze native corridor views, channel diagnostics and hardware measurements; preserve source/baseline rollback; catalogue missing channels. No visual asset production before reference-first review.
2. **V03–V04: coherent light and the wet road.** Lock overcast lighting/exposure, then calibrate road grain, wetness/reflections, markings and edges. Review matched beauty/channel crops and native motion. This is the first visual gate.
3. **V05–V07: believable vegetation, terrain and structures.** Refine tree/grass form and shading inside existing caps, add physically grounded material layering and site-specific structural wear. No county expansion. Review the same road plus grove, low verge, cliff and civic views.
4. **V08–V12: car, water, atmosphere, rain and sampling.** Finish coherent practical lighting/reflections, native car materials, sky/mist and restrained post. Evaluate AA and other native addons one at a time with motion/auxiliary-camera checks. Iterate failures rather than masking them with grade.
5. **V13–V14: measured abundant-foliage and streaming qualification.** Meshlet A/B trials and bounded caching/prefetch optimization proceed against the accepted appearance. Budget instrumentation starts in V01; this stage verifies the fully combined scene.
6. **V15: complete both rendered pilot journeys.** Receiving road → entrance → arrival → stop/photo → exit → receiving road, both directions; appropriate civic service circulation included. Native cockpit and chase, nonwinter day/dusk/night, ordinary controls, no recovery or segment teleports. Verify photo persistence, mirrors, camera controls, map/notebook, radio controls, repeated streaming and far-coordinate stability. External radio/source availability is reported separately.
7. **V16: expand only after pilots pass.** Apply approved material/foliage/lighting families to the county inventory, then review each regional variation. Coordinate Observatory and other site journeys with the pattern-language plan. Keep saved destinations, frozen addresses, discoveries, photos and building identities. No automatic merge/deploy.

Each visual review includes matched before/after images, 100% crops and motion clips; one honest written critique per failure, changed files, actual backend/adapter/resolution, source/atlas hashes, errors, timings and resource deltas. Keep failed iterations. Concept renders and actual gameplay live in separately labelled folders. Survey views help diagnose terrain but cannot pass a player-camera gate.

This checkpoint creates the strategy and queue only. The next execution unit is **V01–V04 on the existing coastal corridor**, with the migration acceptance requirements still binding. Missing hardware prevents performance sign-off, not continued asset/source work. No completion or deployment is implied.

## Technical sources

The pinned local implementations were inspected during planning; links below identify the corresponding upstream version and relevant source contracts.

- [Three r187](https://github.com/mrdoob/three.js/releases/tag/r187), [MeshletDrawingPipeline](https://github.com/mrdoob/three.js/blob/r187/examples/jsm/pipelines/MeshletDrawingPipeline.js).
- [SSRNode](https://github.com/mrdoob/three.js/blob/r187/examples/jsm/tsl/display/SSRNode.js), [GTAONode](https://github.com/mrdoob/three.js/blob/r187/examples/jsm/tsl/display/GTAONode.js), [SSGINode](https://github.com/mrdoob/three.js/blob/r187/examples/jsm/tsl/display/SSGINode.js).
- [SMAANode](https://github.com/mrdoob/three.js/blob/r187/examples/jsm/tsl/display/SMAANode.js), [TRAANode](https://github.com/mrdoob/three.js/blob/r187/examples/jsm/tsl/display/TRAANode.js), [KTX2Loader](https://github.com/mrdoob/three.js/blob/r187/examples/jsm/loaders/KTX2Loader.js), [WaterMesh](https://github.com/mrdoob/three.js/blob/r187/examples/jsm/objects/WaterMesh.js).
- [EZ Tree source](https://github.com/dgreenheck/ez-tree/tree/9c4428c16c003a0d7619e3113ee75484bcc8794c), [GrassSystemThreeJS evaluation](GRASS-SYSTEM-REVIEW.md), [XZFog evaluation](XZFOG-REVIEW.md).
- [glTF-Transform](https://github.com/donmccurdy/glTF-Transform), [meshoptimizer](https://github.com/zeux/meshoptimizer), [Basis Universal](https://github.com/BinomialLLC/basis_universal): proposed offline tooling, not newly installed dependencies or reviewed production configurations.
