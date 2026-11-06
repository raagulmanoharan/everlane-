# GrassSystemThreeJS evaluation and native adaptation

**Use the blade model selectively; do not install the demo as the game's grass renderer.** This review starts from `aa966a2362b12a1173e479b540d6649ca9cc3476` on `feature/webgpu-full-port`. A fresh fetch still places main at `9c3e639d6a157f8b3a5051f06b19e5a581987283`; the feature branch contains 33 additional commits before this change. Main and the live app are unchanged.

## Verified upstream source

Inspected [GrassSystemThreeJS](https://github.com/achrefelouafi/GrassSystemThreeJS) at commit [`b236b2a38d9f35daa2ddc7b0152544b10e635d0c`](https://github.com/achrefelouafi/GrassSystemThreeJS/tree/b236b2a38d9f35daa2ddc7b0152544b10e635d0c): README, package manifest, `src/grass.js`, `src/main.js` and MIT license. The current repository describes a small Soil Studio sandbox; it is not a drop-in grass package. The pinned demo depends on Three `^0.185.0`. This game stays on its existing `0.187.0` native WebGPU stack.

| Upstream mechanism | Finding and decision |
| --- | --- |
| Circular resting arc and taper | Useful. Adapt the stable arc formula, normals and seeded blade variation into existing shared tuft meshes. Tune the taper and add low basal leaves for the game's road-height view. |
| Instanced geometry | Retain the game's three bounded near-grass pools and existing distant stand-ins. The demo's one uncullable field is not a county streaming system. |
| Wind | Keep native TSL world-space gusts, root anchoring and transformed normals. The demo injects GLSL with `onBeforeCompile`; its per-blade fast flutter does not meet the requested coherent sway. |
| Soil/root sampling | Do not import. The sandbox samples its own soil shader and uses unseeded random placement. The game must preserve actual terrain-triangle roots, exclusions, ecology and deterministic revisits. |
| Backlighting | Do not import its emissive fake sunlight. It does not follow actual lamp intensity or visibility and could glow at night. Keep the existing thin-leaf lighting approximation; physical surface normals separately control snow. This remains an approximation, not full leaf transmission. |
| Buffer layout | Its per-instance layout plus geometry uses nine vertex inputs/buffers without repacking, above WebGPU's guaranteed eight-buffer minimum. No upstream instance buffers are copied. |
| Cost | The demo defaults to about 26,000 visible five-segment blades (260,000 triangles) in a small field, with capacity for 200,000. This is not evidence of a cheaper whole-world renderer. |
| Licensing | MIT, copyright 2026 mohamedachrefelouafi. Full notice retained in `public/licenses/GrassSystemThreeJS-MIT.txt`; helper identifies the pinned adaptation. No upstream textures/models or npm dependency are added. |

## Bounded implementation

- `src/grass-blade-profile.js`: numerically stable circular arc sampling, including straight and negative-curl limits. Runs only when constructing shared geometry.
- `src/groundcover-detail.js`: eight curved meadow blades with two short basal leaves, six arching sedges and nine low broad leaves. Physical normals follow the smooth arc; one-triangle basal leaves use their chord normal. Existing rounded lighting normals are retained separately from snowfall normals.
- Exactly **42 / 42 / 45 triangles per tuft form; 264,192 maximum near triangles**, matching the baseline. Three draws, 2,048 roots per form, unchanged near/far ranges and two staging buffers per form. No added vertex input or per-frame JavaScript work, no new texture or shadow pass. This is a budget comparison, not a measured GPU speedup.
- No changes to terrain, roads, addresses, collisions, saved photographs, discoveries, radio, cameras, wind shader, distant grass atlases or meshlet admission. Small double-sided grass remains native instancing; the separate rich-tree meshlet pilot is still experimental.

The ImageGen [concept](../../art-direction/references/wet-arc-grass-concept-2026-11-06.png) preceded geometry changes. It is art direction, not an engine screenshot. Actual game and isolated diagnostic captures are kept separate in the [comparison gallery](evidence/grass-system/index.html).

## Iteration and visual scope

The first native diagnostic removed the game's lighting-normal approximation while introducing strongly curved, thin-tapered blades. It became too dark and threadlike under headlights. That revision was rejected. The next passes restored existing lighting, added basal volume, corrected the basal-plane snow normal and restored the taller sedge tier without increasing triangles.

The final isolated slope has more continuous arcs and broader low leaves than the old vertical pickets. It still shows faceting, undersampled thin tips and empty soil between isolated tufts. The fixture deliberately omits the existing distant grass/ground-cover layer and textures; it is a geometry/lighting diagnostic, not a finished environment or density acceptance. The native wind changes the blades between two simulated times. A two-frame comparison does not qualify temporal smoothness or driving frame pacing.

### Actual native cockpit comparison

Historical before, from review 04 (normal batched trees, no meshlet admission):

![Historical native cockpit before the blade change](evidence/grass-system/game-before.png)

Fresh after, using the production grass pools and native cockpit:

![Fresh native cockpit after the blade change](evidence/grass-system/game-after.png)

The [comparison receipt](evidence/grass-system/game-comparison.json) confirms identical camera position/quaternion/FOV, car pose, site, weather, headlamp state, atlas, chunks and sampled tree genomes. Both retain **5,667 grass roots / 243,564 resident detail triangles**, with no pool drops. Post settings match; only measured wet-reflection worker slice time differs. The reflection mask is still pending in both stationary QA captures, so this is not an SSR or completed-streaming gate. The fresh run reports no console/GPU errors, no recovery, and unchanged source/tool hashes. Renderer-tracked allocation is 642,909,814 bytes versus the historical 642,829,366; this single sample is neither a resource plateau nor hardware VRAM/FPS evidence.

The curved stems are visible at the verge and near the bonnet; the low coverage layer remains filled. This is a modest improvement over upright pickets, **not a match for the reference**. The headlit band is still too pale, some atlas silhouettes and repeated clump forms remain recognizable, thin tips alias, and tree/terrain fidelity is unchanged. A light-dependent thin-leaf response, better near/stand-in blending and moving-camera review remain separate work. Do not solve those by simply adding the upstream emissive glow or raising every grass pool.

This view was positioned with QA tooling off the road near the lighthouse. It uses the real native camera, renderer and existing scenery, but **does not show a completed driving journey**. The candidate atlas is the same frozen pilot atlas used in review 04. Captures are 960 × 540 software WebGPU; they do not establish hardware frame rate.

## Validation and remaining gates

Final targeted CPU checks cover arc length, stable zero curl, root anchoring, unit physical normals, geometric normal alignment, height distribution, deterministic placement, road/building exclusion behavior, streaming pool reuse and disposal. The standard height sample retains 5,488 roots, median 0.370 m, 95th percentile 0.463 m and maximum 0.686 m. No root capacity or resident triangle budget is raised.

The native WebGPU diagnostic compiles and renders dusk, a later wind phase, night and snow without reported shader/GPU errors. Both game and normal entry builds pass with the existing bundle-size/Jolt warnings. Exact commands and receipts are linked in the gallery. The new arc test is registered for the next full quick-suite run; this turn runs targeted checks, not the entire suite.

Only a software SwiftShader adapter is available. **No hardware FPS improvement, complete rendered drive, full-world visual acceptance or Unreal-quality result is claimed.** Existing photo/UI regression evidence remains historical; no storage/UI behavior is changed here. External radio is deliberately unavailable to offline capture and is not classified as an application defect. WG13 remains in progress; WG28's complete rendered journeys and hardware gates remain open, and WG29 county expansion has not started. No merge or deployment.
