# Native WebGPU review 01 — compatibility checkpoint

These are **actual game renders** from the production cockpit and chase cameras. QA positioned the car on the Keeper Pier approach; this is not evidence of a completed driving journey. Images use the same address, camera mode, nonwinter weather/time inputs and 960 × 540 viewport. The baseline is JPEG, the native capture PNG. Exact pose/weather differences are available in the capture records; do not interpret compression differences as material improvements.

[Open local before/after sliders](evidence/review-01/index.html). This file is not deployed. [WebGL metadata](evidence/review-01/baseline-capture.json) · [WebGPU metadata](evidence/review-01/native-capture.json).

Both runs use software rendering. Native WebGPU is confirmed by the actual backend and SwiftShader adapter, not inferred from the renderer class. These are not hardware speed comparisons.

| View | Preserved | Critique and next action |
| --- | --- | --- |
| [Cockpit before](evidence/review-01/webgl-day.jpg) / [after](evidence/review-01/webgpu-day.png) | Dashboard, driver, bonnet, mirrors, road, cloud field, wet climate, native perspective | Overall scene is still muted and lacks the reference's tactile close detail. Compare fixed-exposure material/light ablations before changing contrast. Inspect windshield, mirror orientation, road aggregate and markings in motion and at night. |
| [Chase before](evidence/review-01/webgl-chase.jpg) / [after](evidence/review-01/webgpu-chase.png) | Actual vehicle and existing site geography, native chase framing, vegetation and atmosphere | Missing white mountain faces from the first native attempt are repaired. Hills still have simple silhouettes; copying the isolated study's visual-only terrain would break collision parity. Validate terrain/water/surface families first, then improve geometry and matching physics separately if warranted. |

The r3 capture gate passes: native backend, no reported shader/device validation errors, populated image and unchanged source during capture. **Visual realism acceptance remains open.** This review does not establish whole-world coverage, foliage wind/shadow parity, day/dusk/night correctness, complete journeys, photo persistence or memory/frame-time parity. It does not meet an Unreal-quality claim.

The review images predate the later post-target reduction. The latter passes an isolated native shader render, but must be checked again in gameplay.

## City follow-up — native-city-r1

The [Mere City cockpit comparison](evidence/review-01/index.html) is now available. The buildings, warm practicals and actual cabin render, with no reported GPU shader errors at capture time. The new post chain reports four full-resolution color targets, one depth target and 18,662,400 estimated main-chain bytes at 960 × 540. Renderer-tracked allocations total 922,167,116 bytes for this resident scene; this is **not total device VRAM** and not a matched baseline memory result.

Visual review found softer paving and a suspect mirror orientation. Source inspection then demonstrated two concrete omissions to repair: the additional paving bump layer over the normal map, and the upstream off-axis mirror utility's hard-coded WebGL depth matrix. A new mirror test fails on the WebGPU near plane. The render-target texture's vertical convention also needs a diagnostic orientation check. The missing bump layer and off-axis depth are now repaired in source, and a native four-colour target proves corrected mirror orientation. This city image predates those repairs; integrated recapture remains open.

Camera switching, look controls, pause/notebook/map and radio power/next/previous have passed in the active browser UI run. Photo capture/reload subsequently passed: a 3840 × 2880 sensor image was saved and opened in the actual gallery, and its SHA-256 survived reload. See [the actual album screenshot](evidence/review-01/city-native-photo-gallery.png) and [UI evidence](evidence/review-01/city-native-ui.json). Its backend label is a helper metadata bug; [the parent capture](evidence/review-01/city-capture.json) verifies WebGPU. The helper is now fixed. External radio HTTPS returned the intentional offline 503; station availability is not tested by this run.

## Meshlet experiment

`artifacts/webgpu-port/meshlet-eligibility-r2/report.json` records actual upstream pipeline admission: one record, 5,849 clusters and 374,336 triangles. The paired ordinary-instance diagnostic uses the same EZ Tree genome and twelve instances. The experimental version freezes wind, duplicates reverse leaf faces and uses simplified standard shading. It **does not qualify for the production forest**. Preparation took 199.4ms in that diagnostic; preparation cannot be inserted into a driving frame. No performance benefit is claimed.

## Review gates still required

1. Finish native city/coast day, dusk and night comparisons; inspect materials, fog, lights, water, shadows, mirrors and photo optics.
2. Complete the continuous ordinary-control pilot journeys in both directions. Placement captures are not substitutes.
3. Verify high-resolution shutter, existing and new photo persistence, camera, map, radio UI, phone and storage failure handling.
4. Repeat streaming loops, measure resource plateau and qualify actual desktop GPU frame pacing. Software timing cannot pass this gate.
5. Admit meshlet foliage only after wind, cutout, two-sided appearance, shadows, bounds, upload/eviction and measured benefit pass.

County expansion, merge and deployment have not been performed.
