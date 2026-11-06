# Moving meshlet foliage and rendered-journey gate

**The native port is still a candidate, not a completed realism or release pass.** This iteration replaces the earlier static-only meshlet experiment with moving, individually seeded trees that retain their actual leaf textures, canopy lighting and cutout shadows. Normal gameplay keeps the existing batched forest until the integrated visual, streaming and hardware gates pass. Main and the live deployment are unchanged.

The working baseline was `f3e3f7c980babdef4ca41edc2036db0d87a15091` on `feature/webgpu-full-port`; origin/main remains `9c3e639d6a157f8b3a5051f06b19e5a581987283`. No atlas, destination address, parcel, discovery, photo schema, vehicle physics or radio behavior was changed.

## Reference and actual images

The [wet coastal woodland reference](../../art-direction/references/webgpu-wet-grove-concept-2026-11-06.jpg) was generated with ImageGen **before** creating the paired leaf representation. It is a concept image, not gameplay. Its targets are dark wet leaves, irregular overlapping crowns, visible rough bark, a layered verge and a worn road transition. The diagnostic below is deliberately plain so foliage loss, shading and shadow differences are visible; it is not a beauty scene or a claim to match that reference.

![Original botanical materials and eight unique genomes](evidence/review-04/grove-regular.png)

![Same eight genomes using moving meshlet foliage](evidence/review-04/grove-meshlets.png)

[Open the comparisons](evidence/review-04/index.html). Both images above are real native WebGPU renders of game geometry/maps in a diagnostic fixture, at 960 × 540 on SwiftShader. The game scene captures in that review are separately labelled. No generated reference is used as an “after” screenshot.

## Actual game inspection

![Native cockpit looking into the resident coastal grove](evidence/review-04/close-grove-after.png)

This is the actual game, with the production cockpit camera, wet materials, post-processing, fog and headlamps. It is a **stationary QA placement off the road near the lighthouse approach**, not a completed drive. The gallery keeps the corresponding normal-batch view beside it. No new trees, road or terrain were planted to stage this comparison.

The first road-facing pair was a poor foliage review angle: the selected grove was largely behind the camera. It is retained as context, not accepted as close-leaf evidence. The next roadside angle has actual main-view readback of 4,647 clusters / 297,408 padded triangles and finite deformation bounds. Its shadow-frustum readback has zero submitted clusters, so shadow eligibility counters alone cannot qualify visible shadows in that view. The [close cockpit receipt](evidence/review-04/close-grove-capture.json) records 4,646 clusters / 297,344 padded triangles in the final perspective view and in the shadow record, with two additional perspective-view records (85 / 349 clusters) from the active auxiliary views. All 28 deformed batch entries have finite bounds. No GPU or console errors occurred; source and capture-tool hashes stayed unchanged throughout the run. This confirms integrated draws, not moving-shadow or reflection fidelity.

These images preserve the atmosphere, but **they do not yet meet the realism reference**:

- The close crowns are full, but several large leaf group shapes remain conspicuous. Improve the leaf-spray size/normal/detail balance through the same-genome visual gate before changing county density. Do not remove leaves to improve timings.
- Headlamps turn thin near grass into a bright wiry band. Inspect the existing grass material's normal/roughness response and the mix of sedge versus broad low growth; adding more identical stems will worsen it.
- The roadside hillside is broadly smooth and uniformly covered. It needs coherent exposed soil/rock, pockets of layered undergrowth and less regular small-scale relief, without changing the frozen road/access geometry speculatively.
- The barrier reads as a continuous flat strip, and the light across the road forms a broad uniform band. Verify the existing metal normal/material assignment and headlamp footprint in close dusk/night views before adding lights or bloom.

The paired actual frames match camera and weather. The asynchronous ground-detail publisher changes a handful of grass roots between the first two context pairs (4,764 → 4,759 and 4,764 → 4,757); they are not treated as whole-scene pixel equality tests. Tree population and near/middle counts are stable. The close cockpit pair has fully settled ground detail: 5,667 roots / 243,564 triangles on both sides, below its 264,192-triangle cap. The isolated diagnostic supplies the narrowly scoped silhouette comparison.

The first context pair records about 587 → 653 MiB of renderer-tracked allocations after 12-tree admission, including retained original batching and experimental caches. This is not total VRAM, settled memory, a leak test or matched hardware profiling. The added paired source geometry is about 19 MiB. **No memory saving or performance benefit is claimed.**

## What changed

- `src/render/meshlet-foliage.js` creates paired opposite-facing leaf surfaces. Each back vertex receives the opposite rounded normal and snow normal, with the same UV, canopy exposure and reveal timestamp. No leaf is deleted. Maps remain borrowed from the existing vegetation owner.
- `src/render/vegetation-nodes.js` shares the existing root-phased wind function between ordinary and meshlet rendering. The candidate keeps wetness, seasonal retention, snow, custom canopy lighting, alpha cutouts and coverage masks. r187 copies its `maskNode` into the meshlet depth/shadow materials; the normal batched path retains its explicit shadow mask.
- The r187 deformation fitter cannot evaluate `modelWorldMatrix` in its compute context. A finite conservative envelope is supplied **only to that fitting stage**; the visible tree still runs the full root-phased wind. At wind ≤ 1 and admitted minimum transform axis ≥ 0.4, local displacement is bounded by 2.548 m. The 2.6 m normal-probe envelope is conservative; the upstream tetrahedral fit expands rather than shrinks it. Every tested deformed entry reports `unbounded = 0`.
- The investigation exposed a real standalone-tree bug: TSL's `mat4(1)` does not mean GLSL identity. It forwards one value to the 16-component matrix constructor. `mat4()` now supplies identity. A standalone mesh and the original BatchedMesh have matching crown coverage and a mean channel difference of about 0.001/255 in the fixture.
- `tools/webgpu/meshlet-pilot.js` prepares a **bounded resident-tree review**, capped at 24 trees and 64 MiB of added source geometry; the current capture requests 12. Other surfaces, newly streamed trees, grass and stand-ins retain normal WebGPU rendering. It restores visibility and the prior pipeline on disposal. It does not claim a bounded streaming implementation for r187's synchronous per-geometry preprocessing.
- `tools/webgpu/pilot-journey.js` and `rendered-journey-check.cjs` add a continuous browser driver using ordinary analogue controls through the actual fixed-step/game render loop. There are no pose writes, recoveries, scene trimming or simulation speedups during a journey. Initial placement is allowed once; each phase must stop genuinely before continuing.

## Fresh checks and limits

The [grove GPU report](evidence/review-04/grove-report.json) records eight unique genomes across oak, ash, aspen and pine, 141,982 original triangles and 205,118 paired triangles. Pairing increases this fixture's geometry by about 44%; it is not free. The pipeline actually submits 3,211 clusters / 205,504 padded triangles in the recorded view. This is eligibility/fidelity evidence, not a speedup measurement. The `lastPassEnabled` field is false after final fullscreen presentation; the retained meshlet records, cluster submissions and finite deformation entries establish the foliage draw path.

The [pixel comparison](evidence/review-04/grove-comparison.json) explicitly rejects missing trees rather than merely accepting a nonblack ground plane. Original-to-paired upper-crown silhouette overlap is 100%; paired-to-meshlet overlap is about 99.98% in this fixed front view. Wind changes the silhouette after three simulated seconds. Reverse views and winter response render without GPU errors. Small shading/shadow differences remain visible, and these numbers do not qualify all viewing angles, moving shadows, occlusion culling, mirrors, streamed reveals or aggressive LOD simplification. The fixture uses near-full detail and occlusion culling off.

The [new browser controller's physics check](evidence/review-04/pilot-controller-physics.json) completes all four continuous pilot routes, including actual stops and the civic reverse-out, with no recovery:

| Route | Length | Result |
| --- | ---: | --- |
| Lighthouse, forward | 1,865 m | Pass, receiving road → main → court/photo stop → exit → receiving road |
| Lighthouse, reverse approach | 1,865 m | Pass, opposite sequence and stop |
| Civic photo route, forward | 249 m | Pass, arrival → stop → reverse out → return to avenue |
| Civic photo route, reverse approach | 256 m | Pass, opposite approach with the same stop/reverse requirements |

Those are **physics checks, not completed rendered journeys**. The actual [native-loop run](evidence/review-04/partial-native-journey.json) used the candidate pilot atlas, full game scene and production chase camera at 480 × 270. It exceeded its 900-second wall bound after only about 27 m / 5.68 simulated seconds of the 1,865 m course. No recovery or GPU errors occurred in that partial drive; 81 chunks remained resident within the 121 cap. The source receipt identifies the pre-standalone-identity-fix revision. Low resolution and a software adapter make this controls evidence, not full-resolution fidelity or desktop FPS evidence. **The complete rendered-journey gate failed to complete and remains open.**

The first attempt was discarded after late Vite optimization produced duplicate TSL module state. Explicit dependency prebundling removed that test-server error on the second run. External radio requests are deliberately disabled for these offline captures; their unavailability is not classified as an application defect.

109 existing quick checks pass, as do the new geometry/ownership/wind-envelope check and targeted vegetation checks. The quick suite now includes that additional check for future runs. Final game and entry builds pass; the existing large-bundle and Jolt browser-externalization warnings remain. The identity fix was checked with fresh GPU images and final builds after the broad suite's earlier vegetation checks. No hardware performance parity is claimed.

## Remaining acceptance

1. Finish actual rendered entrance/arrival/photo/exit journeys in both directions, cockpit/chase and nonwinter day/dusk/night on a hardware WebGPU adapter. The [runner instructions](VALIDATION.md#continuous-native-pilot-runner-review-04) describe the exact input format; the hardware mode itself is not yet qualified on a hardware host.
2. Qualify moving paired-leaf shadows, reverse/frustum edges, occlusion on/off, masks during reveal/eviction, auxiliary views and photo targets in the integrated game.
3. Keep the rich source genomes while bounding meshlet preparation, residency and eviction. Measure ordinary batching versus meshlets on real hardware before replacing the default forest. Paired triangles and preparation/storage overhead must be included.
4. Continue the visual corrections documented in review 03: the pale empty quay, smooth hill silhouettes, weak terrain/undergrowth layering and repeated building façades still fall short of the reference. Renderer migration alone does not supply richer environment art.
5. Repeated streaming/resource plateau, large-coordinate precision and the remaining variant matrix are still open. Previous saved-photo/gallery checks remain valid within their recorded scope; this change does not alter storage.

WG14 has stronger experimental evidence, but is not production-approved. WG15 and WG28 remain open, WG29 county expansion has not started, and no merge or deployment was performed.
