# Native WebGPU review 02 — matched light and material checks

**The full game renders on native WebGPU, but the migration is not release-ready and the realism target is not met.** These are real game screenshots, not ImageGen concepts or the isolated sector experiment. Main and production remain unchanged.

[Local before/after sliders](evidence/review-02/index.html) · [Camera, commit and atlas hashes](evidence/review-02/comparison.json) · [Original WebGL run](evidence/review-02/webgl-capture.json) · [Native WebGPU run](evidence/review-02/webgpu-capture.json).

Both runs use the same **candidate pilot atlas**, not a rebaked or newly published county. The original renderer is frozen at `a341afa`; the native visual checkpoint at `be5744d`. Native cockpit/chase cameras match to less than 0.000001 metre, with equal FOV and nonwinter weather inputs. QA placed the car at each view. These are not completed drives. Both use Chromium software rendering at 960 × 540. Baseline JPEG and candidate PNG compression differ.

## Inspectable comparisons

The individual links work from GitHub on a phone; the HTML sliders require opening the downloaded report locally or serving it. No review site has been deployed.

| Actual view | Before | Native WebGPU | Assessment |
| --- | --- | --- | --- |
| Keeper Pier, day, chase | [WebGL](evidence/review-02/keeper-view-day-webgl.jpg) | [WebGPU](evidence/review-02/keeper-view-day-webgpu.png) | Overall geography, car, water, fixtures and sky survive. Pale shoreline and simple smooth hills are present in both. Neither has the target's convincing ground-to-water transition or mountain detail. |
| Keeper Pier, dusk, cockpit | [WebGL](evidence/review-02/keeper-view-dusk-webgl.jpg) | [WebGPU](evidence/review-02/keeper-view-dusk-webgpu.png) | Warm beacon and cool atmosphere remain. Native cabin and mirror render. Glass wear and road highlights still need moving, higher-resolution inspection. |
| Keeper Pier, night, cockpit | [WebGL](evidence/review-02/keeper-view-night-webgl.jpg) | [WebGPU](evidence/review-02/keeper-view-night-webgpu.png) | Blue night illumination and warm practicals retained. Headlight reach is visible, but broad pale foreground illumination does not provide enough tactile depth. |
| Mere court, dusk, chase | [WebGL](evidence/review-02/mere-court-dusk-webgl.jpg) | [WebGPU](evidence/review-02/mere-court-dusk-webgpu.png) | Practical lights reach the façades and paving. Sparse plants and flat-looking near surfaces remain visible in both. The port has not solved environmental detail merely by changing API. |
| Mere court, night, cockpit | [WebGL](evidence/review-02/mere-court-night-webgl.jpg) | [WebGPU](evidence/review-02/mere-court-night-webgpu.png) | Native mirror, interior, warm court lighting and blue sky remain. Foreground vegetation produces harsh dark shapes against the headlights; inspect caster/material response and density in motion before altering light strength. |

### Native lighthouse night

![Actual native WebGPU lighthouse night from the cockpit](evidence/review-02/keeper-view-night-webgpu.png)

### Native civic court dusk

![Actual native WebGPU civic court dusk from the chase camera](evidence/review-02/mere-court-dusk-webgpu.png)

## Demonstrated repairs and checks

- The missing additional pavement bump layer is restored alongside its normal map. The new gameplay views include that repair. Off-axis mirrors now use WebGPU's 0–1 clip depth and the correct target UV orientation; the separate native colour-quadrant and geometry tests pass.
- [GPU surface-channel checks](evidence/review-02/surface-contract.json) evaluate the production road, asphalt and concrete nodes. Wet roughness falls, wet clearcoat appears, snow attenuates it while retaining exposed damp patches, and normal/roughness channels vary spatially. These checks prove material response, not visual realism.
- [Native reflection and grade checks](evidence/review-02/component-gate.json) retain the known wall reflection after rejecting the first intersection, reject all invalid intersections, and preserve a neutral, monotonic contrast curve and black point. The ramp and wall are diagnostic primitives, not gameplay.
- The real timestamp test exposed a readback bug that mocks missed. The isolated r187 adapter now resolves the captured query pool after disabling new recording. The native test receives a nonzero sample. Its software timing is **not a hardware benchmark** or a measured full-game frame budget.
- [Device-loss diagnostic](evidence/review-02/device-lifecycle.json) exposed Three's suppression of explicit device destruction. The owner now also observes the device's loss promise, reports loss once and stops the loop; normal disposal stays silent. The real native test passes.
- [Entry checks](evidence/review-02/entry-gate.json) verify that phone landing/controller routes do not load the renderer and that an unsupported desktop receives a WebGPU notice. Pairing over an external service is not tested here.
- The earlier actual 3840 × 2880 sensor capture, gallery opening and byte-identical photo reload remain recorded in [review 01](REVIEW-01.md). Existing-save coverage is still incomplete.
- All **108 quick regression checks pass**, including current atlas, road, controls, weather, mirrors, streaming bounds and photo lifecycle checks. The game build passes. Renderer-specific tests now inspect native contracts; retired GLSL-string checks are not counted as pixel evidence.

## Review gates

| Gate | Status and next action |
| --- | --- |
| Native renderer and core material compatibility | Passes the selected scene/component checks. Rare material and weather variants still require runtime coverage. |
| Preserved mood | Selected captures retain deserted, wet, gloomy lighting. Finish the complete camera/time matrix and weather motion review. |
| Realism improvement over reference | **Open.** Improve grounding, shoreline blending, vegetation volume and near-surface light response only after matched checks identify the responsible layer. Don't hide geometry issues by increasing fog or gloss. New asset work still requires an ImageGen reference first. |
| Complete ordinary-control journeys | **Open.** QA placements and historical physics-only drives do not satisfy receiving road → entrance → arrival/photo → exit in both directions. |
| Meshlet foliage | **Experimental only.** The static upstream admission test loses production wind/shadow/two-sided shading. It cannot replace the rich native batched forest yet. |
| Frame pacing and residency | **Open.** Main post targets cost 36 bytes/pixel, more than the original composer. No memory/FPS parity claimed. Hardware GPU, repeated streaming journeys and soak checks are still required. |
| County-wide expansion / release | **Blocked by pilot acceptance.** No merge, deployment or saved-world migration. |

## Next implementation priorities

1. Complete native camera/time/weather motion coverage and the ordinary-control pilot journeys. Diagnose visible shadow, glass and shoreline differences against the retained baseline.
2. Establish precision and repeated-streaming/resource behaviour before changing vegetation representation. Keep ordinary WebGPU batching until a full-wind meshlet version passes appearance, bounds, shadow and cost checks.
3. Improve the exposed fidelity gaps with matched screenshots and measured budgets. Do not trade shader compatibility or a small attractive sector for whole-game correctness.

The renderer port is substantial progress, not an Unreal-quality result. The available machine has only SwiftShader; real desktop GPU qualification remains an external prerequisite.
