# Meshlet adoption: verified constraints and experiment

> Implementation is now active on `feature/webgpu-full-port`. The planning baseline below is historical. See [current progress](PROGRESS.md) and [the first native review](REVIEW-01.md) for fresh evidence and open gates.

Verified 6 November 2026 against the installed **Three 0.187.0** addon in `experiments/webgpu-sector/node_modules/three`, the npm version query and the official release. That planning checkpoint performed no benchmark or production integration; the separately dated experiment below records newer evidence.

## Moving foliage experiment — review 04

The [new review](REVIEW-04.md) supersedes the initial static-only diagnostic. It keeps the production botanical material subclass and full root-phased wind with opposite-normal paired leaf surfaces. A finite compute-only bound envelope handles r187's unavailable object/world matrix in the deformation fitter. The regular batched path is still the production default.

The same eight genomes render as ordinary BatchedMesh, ordinary standalone Mesh, paired ordinary Mesh and paired meshlets. The standalone comparison exposed and fixed `mat4(1)` versus `mat4()` in TSL. Paired-to-meshlet upper-crown overlap is 99.98% in the recorded fixed front view, with 3,211 clusters / 205,504 padded triangles. Wind, reverse-side and winter diagnostic views are retained. This fixture's source triangles increase from 141,982 to 205,118; it is not a performance win by itself.

A separate QA-only integrated adapter converts at most 24 resident full trees / 64 MiB extra source geometry, retains normal rendering for every other surface/new arrival and restores its borrowed resources/visibility on disposal. The r187 `prepareAsync` call is still synchronous within each geometry. Its software timing is logged, never accepted as a streaming or hardware budget pass. Integrated draw admissions, explicit culling readbacks and actual native-camera images must be distinguished from the plain diagnostic.

Moving shadows, occlusion, frustum re-entry, streaming/reveal, mirrors/photo, disposal plateau and hardware A/B remain mandatory. WG14 is experimental, and WG15 adoption remains gated. No private `node_modules` patch or automatic global meshlet switch is introduced.

## Primary sources

- [r187 release](https://github.com/mrdoob/three.js/releases/tag/r187): introduces `StandardDrawingPipeline`, `MeshletDrawingPipeline` and `VisibilityBufferDrawingPipeline`; associated example names use `webgpu_meshlets_*`.
- [Pinned MeshletDrawingPipeline implementation](https://github.com/mrdoob/three.js/blob/r187/examples/jsm/pipelines/MeshletDrawingPipeline.js): eligibility, culling, preparation, batching, draw fallback and disposal.
- [Pinned MeshletGeometryUtils](https://github.com/mrdoob/three.js/blob/r187/examples/jsm/utils/MeshletGeometryUtils.js): 64-triangle clusters, simplification, attributes and generated LOD data.
- [Migration guide](https://github.com/mrdoob/three.js/wiki/Migration-Guide): dependency changes through r187. Relevant changes include newer PMREM representation/response, disposal, soft PCF behavior, alpha composition and node APIs. Review every intervening release before implementation.
- [WebGPURenderer documentation](https://threejs.org/docs/pages/WebGPURenderer.html): the renderer can choose WebGL2 as a fallback; its class name alone is not proof of native WebGPU.

The version to use for the first implementation is **0.187.0**, not an unpinned “latest” or a package called “Three.js 5.” The addon explicitly marks its interface experimental. Recheck its source before any subsequent version upgrade.

## What it does

The addon preprocesses geometry into 64-triangle clusters, produces simplified LODs, selects LOD by projected error, uses GPU compute for object/cluster frustum culling and hierarchical-depth occlusion, then submits visible work via indirect draws to the rasterizer. This is a GPU-driven raster pipeline, not hardware mesh shaders or ray tracing.

Normal scene traversal still exists. Static `BundleGroup` capture can avoid repeatedly traversing unchanged contents, but additions/removals/transform changes require correct invalidation. Dynamic objects upload changed transforms. `prepareAsync(scene, camera)` prepares shared geometry and yields between geometry groups; that **does not mean a single expensive geometry is processed on a worker**.

The implementation handles material groups individually, carries eligible custom attributes, has paths for alpha-tested depth/shadow drawing, tracks previous transforms and falls back to normal draws for unsupported objects. Source comments are not a substitute for rendering tests: validate the exact combination of shadow mode, material nodes, transparency, auxiliary view and camera.

## Eligibility matters for this game

The following restrictions are verified in r187's `isSupportedMaterial`, `isSupportedObject`, `begin` and deformation-bound code. They are implementation facts for this pin, not permanent WebGPU limitations.

| Input or feature | r187 behavior | Consequence here |
| --- | --- | --- |
| Opaque/front-sided standard or supported node material | Candidate for meshlets | Bark, rocks and some buildings are the easiest first experiments |
| Numeric `alphaTest` with supported material nodes | Supported candidate | Cutout alone does not disqualify a surface; still measure depth/shadow alpha and overdraw |
| `DoubleSide`/`BackSide`, transparent, transmission, alpha hash or alpha-to-coverage | Rejected | Current leaf cards, grass, glass, water and many signs cannot simply be switched |
| Vertex colors, flat shading, wireframe, displacement map, polygon offset, altered depth/color-write state | Rejected | Material/geometry audit required; do not strip authored features for eligibility |
| Texture channel other than UV0, clipping planes | Rejected | Secondary-UV materials and clipped mirrors need normal WebGPU draws or separately validated alternatives |
| `vertexNode`, `geometryNode`, `depthNode`, `fragmentNode`, `outputNode`, `contextNode`, `backdropNode`, `backdropAlphaNode`, `alphaTestNode`, `castShadowNode`, `maskShadowNode` | Rejected | Existing custom effects need supported graph composition; no arbitrary shader replacement assumption |
| `positionNode` | Evaluated with deformation handling | Wind can work, but its culling bound must be verified |
| Deformation reads arbitrary attributes or vertex index | Bound fitting marks geometry unbounded | Wind may render but lose useful culling; count this explicitly rather than claim a win |
| `BatchedMesh` or `SkinnedMesh` | Rejected | Production tree pages must be restructured for the meshlet experiment; driver rig stays regular WebGPU |
| Ordinary eligible `Mesh` and CPU-managed `InstancedMesh` | Supported candidates | Preserve instance identity, transforms and per-instance variation |
| GPU storage instance matrices/colors, morphing, custom render callbacks | Rejected in the audited predicates | Avoid a simultaneous GPU-animation/storage redesign without evidence |
| Missing position/normal, changed draw ranges, negative-determinant transforms | Rejected | Attribute layout, normals, mirrored assets and groups must be audited |
| Reversed depth, logarithmic depth, clipping, array camera, cube/multilayer targets | Disable the meshlet path under audited conditions | Large-world precision and auxiliary-camera policy need early tests |
| Ordinary orthographic camera | Not the normal perspective meshlet path | Validate shadows separately; do not infer main-view eligibility from the camera class alone |

`colorNode`/`opacityNode` are not blanket-rejected, but alpha behavior, light model and generated shadow/depth variants still need rendered checks. Existing production foliage also uses discarded coverage during a 0.65-second stand-in/detail reveal. Reproducing that without an unsupported node is a test item, not a solved detail.

## Why foliage is not automatically faster

Current near trees are individually seeded, placed in fixed-size `BatchedMesh` pages and recycled without whole-page compaction. Reveal timestamps are stored through batching color data. Leaves use rounded normals, canopy exposure, cutouts, wind, weather and vehicle interaction. Grass has its own bending and distant cover rules.

Meshlets do not eliminate leaf transparency overdraw, texture bandwidth, expensive shadows or volume/reflection passes. Cluster preprocessing introduces work and extra storage. Built-in LOD simplification uses permissive/pruning policies that can remove disconnected twigs and leaves. A lower triangle count can therefore produce the sparse trees the user rejected.

Replacing all unique trees with a handful of repeated instances could also change the world visibly. Preserve per-tree genomes and silhouette variety. Shared geometry is useful only where the source legitimately shares it; do not silently change the tree identity model.

## Bounded WG14 experiment

Use the same placements, weather, resolution, camera path and target appearance in each comparison. Label all changed geometry. Measure cold preparation and warm driving separately.

| Candidate | Test |
| --- | --- |
| A: faithful normal WebGPU | Full foliage features, existing unique genomes and handoff; baseline frame, memory and startup cost |
| B: eligible opaque meshlets | Bark, selected rocks and stable solid architectural groups; leaves unchanged |
| C: foliage meshlets | A separately prepared leaf representation that preserves two-sided appearance; evaluate paired opposite-winding geometry and supported cutout/reveal/wind nodes |
| D: normal WebGPU optimizations | Shared instancing where appropriate, bounded batches/static groups and existing far stand-ins; shows whether meshlets add value beyond simpler batching |

For C, opposite-winding paired cards can double leaf triangles, alter rounded normals and interact badly with simplification. They are only a candidate. Do not make them production assets without the reference-first workflow and actual close/moving captures. Small grass instances may remain on D even if bark succeeds on B.

Start with one grove of known tree IDs/species/heights, one dense grass verge, a rock patch and a simple building occluder. Then repeat on the integrated coastal pilot with headlamps, shadows, mirrors, wet reflections, fog and photography enabled. Capture cockpit, chase and close photo framing in both calm and gusting wind.

Run occlusion culling and depth prepass independently on/off. Test looking away/back, sudden reversal, foreground occlusion changes, newly admitted instances, eviction, LOD transitions, resized photo targets and camera cuts. Test high wind at frustum boundaries. Record actual meshlet eligibility and fallback counts; normal WebGPU fallback that looks correct is not evidence that meshlets are rendering that object.

Measure:

- CPU scene traversal, preprocessing per largest geometry, worker latency, upload slices, frame p50/p95/p99 and long-frame timestamps.
- GPU total and relevant pass timings where timestamp queries are available; alpha-heavy pixel cost, shadows, reflected views and culling/visibility buffers.
- Eligible/ineligible instances by reason; processed/generated vertices, source versus padded triangles, cluster budget pressure and overflow. Addon triangle counters include padding and do not by themselves represent total game work.
- CPU/GPU allocation estimates, storage-buffer limits, resource plateau after repeated visits, cache hit/miss, cold/warm load and total prepared bytes.
- Silhouette coverage, leaf fullness, branch/normal detail, motion and shadow consistency. No thinning to secure a benchmark.

## Admission and rejection gates

Adopt a material family only if it preserves required visuals/behavior and improves a measured bottleneck. Initial decision target: at least **10% improvement in its limiting measured cost**, greater than run-to-run variation, without more than **5% total p95 frame-time regression**, p99/hitch regression or exceeding the frozen memory caps. These are proposed experiment thresholds to freeze in WG02, not observed results.

If leaf wind needs unbounded culling, if paired cards cost more, if simplified crowns become patchy, or if normal instancing is faster, retain normal WebGPU foliage. Meshlets may still benefit bark or large opaque assets. Do not patch out upstream restrictions merely to claim whole-game meshlets.

Preparation must happen before assets enter view. Investigate worker/offline preprocessing only through an explicit adapter with tested serialization, attribute layout, source hash and version invalidation. The audited addon exposes preparation but does not establish a stable exported on-disk cache format. Do not promise one exists. Splitting preparation over yields does not cap the cost of the largest clusterization call.

Keep the adapter small and isolated from Jolt, ecology and save data. If a newer addon is required to support a blocking feature, record that as a separate dependency decision. Never ship a private, untracked node_modules patch.
