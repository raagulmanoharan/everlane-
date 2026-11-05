# WebGPU sector: implemented feasibility test, realism gate not passed

The **320 × 320 m Mere City court** now runs on native Three.js r187 WebGPU, independently of the production renderer. The port is feasible. The current result **does not yet meet the requested hyper-realistic look**, and is not a recommendation to migrate the whole game. The captured broad views remain too regular and sparsely planted; effects alone do not fix that.

[Plan](PLAN.md) · [Run instructions](../../../experiments/webgpu-sector/README.md) · [Capture metadata](evidence/capture.json) · [Portable comparison](comparison.html)

## What was actually implemented

- Frozen export of **25 existing parcels**, **636 road cells**, **6,561 ground samples**, the existing council/café court and nearby tree placements. Local coordinates translate back to the original address. The two pilot parcel IDs are unchanged.
- Isolated Three.js **0.187.0** with its own lockfile. Production stays **0.180.0**. Custom GLSL hooks are explicitly replaced with node materials rather than assumed compatible.
- Physically based road/ground materials, metre-scaled normal detail, noise-driven wetness, photographed CC0 brick and worn concrete maps, original weathered sedan, HDR environment, directional shadows and two shadowed headlights.
- Official r187 SSGI, roughness-aware SSR, SMAA, restrained bloom, AgX and quarter-resolution depth-clipped volumetric light. Low-frequency mist density drifts on the GPU and smoothly attenuates in height and at its outer bounds. Effects can be disabled individually.
- Existing EZ Tree geometry with full nearby crowns and simplified distant branches; instanced curved grass confined to soil. Fixed allocations rather than continuous generation.
- Production **Jolt 1.1.1 vehicle controls and native cockpit/chase rig**, using finite sector collision meshes and 57 building/shelter collider boxes. Forward, reverse and handbrake are functional.

## Actual screenshots

These are browser-rendered **1280 × 720 WebGPU captures**, not ImageGen. The concept is separately labelled `concept-only.png`.

| View | Capture |
| --- | --- |
| Matched historical cockpit pose | [Day](evidence/matched-cockpit.png) |
| Same cockpit, blue dusk | [Dusk](evidence/matched-dusk.png) |
| Shelter and practical lighting | [Night](evidence/shelter-night.png) |
| Near-ground material view | [Court surface](evidence/wet-court.png) |
| Broad court, effects enabled | [Enhanced](evidence/court-enhanced.png) |
| Identical view, effects disabled | [Ablation](evidence/court-effects-off.png) |
| Native chase after the control check | [Third person](evidence/native-chase.png) |
| Native cockpit after camera switching | [Cockpit](evidence/native-cockpit.png) |

The matched baseline is a **historical** WebGL capture from `e13aaf1`, at 960 × 540. It shares the recorded camera pose/FOV and civic geometry; lighting, renderer and material changes are deliberate. It is not a fresh production performance baseline. The two broad-court captures are the same current WebGPU scene with effects on/off, not old/new game versions.

## Validation and limits

- WebGPU compute probe returned **42**, with no validation error. The actual adapter identifies **Google SwiftShader, fallback adapter**: software WebGPU, not a WebGL fallback and not desktop GPU performance evidence.
- Isolated production build passed and was served from the packaged output for final captures. Every application resource loaded; no application/shader/device errors were recorded. Chromium made one harmless default `/favicon.ico` request before the dynamic icon was installed (404), retained in the console log rather than concealed.
- Snapshot identity/finite-data checks passed. All six new CC0 material files passed SHA-256 checks. Root Three.js remains r180.
- Ordinary browser W/handbrake/S events drove the original Jolt model **21.6 m forward**, stopped and reversed; gearbox reported `R`. No mid-test teleport or recovery. The camera switched to cockpit. This is a **local control smoke test**, not a full destination arrival/exit acceptance drive.
- After effect toggles and camera changes, four repeated renders held **298 geometries, 112 textures and 539,561,117 tracked bytes (~493 MiB)** unchanged. This demonstrates bounded reuse in that short check, not a long soak or total browser VRAM.
- Final views cost **323–424 all-pass draw calls** and roughly **5.69–5.81 million all-pass triangles**, including three shadow passes and post-processing. The whole finite scene contains approximately **2.48 million triangles**. The initial 1.5-million/300-draw target has **not been established/passed**; main-pass visibility and render-target-only memory were not separately measured. The 200 MiB target was for render targets, not total assets; no false claim is made that this was proven.
- Vite warns about the 5.58 MB uncompressed main bundle and Jolt's browser-excluded Node import. The built browser test confirms Jolt works, but bundle reduction remains worthwhile.
- No hardware frame-time/FPS comparison, device matrix or quality-tier tuning. Software capture time is not a gameplay FPS claim.
- Original photographs, discovery IDs, release pointer, radio, pairing and production renderer are untouched. No full-world streaming, animated driver/wheels, mirrors, wipers, photography or radio port is claimed. The finite prototype has edges and is not suitable for live release.

## Visual review: what still fails the target

1. **Architecture still reads as modular game geometry.** Large repeated window grids and sharp unbevelled corners dominate. Photographed brick helps at close range, but dimensional sills, recesses, roof edges, drainage and distinct facade composition need an authored asset pass.
2. **The broad court is too empty and uniform.** Paving roughness is improved close up, yet distant wet areas remain broad smooth shapes. Breakup should follow real joints, drainage and traffic wear, rather than merely increasing noise or reflections.
3. **Ground cover is still too thin.** Replacing the broken alpha cards removed the dark artifacts, but thin grass blades do not supply the layered soil/fern/shrub density of the target. Introduce a few coherent soil-rooted colonies with reliable alpha coverage and bounded LODs, not more uniformly scattered instances.
4. **The sky lacks structure from these poses.** The photographic overcast probe provides correct broad illumination, but its visible horizon is plain. A separate controlled cloud sky with matching light must be judged against native cameras, not hidden by heavier fog.
5. **Lighting remains conservative and sometimes flat.** Local practicals and headlights illuminate surfaces; GI/reflections have a modest effect in the broad view. Increasing them wholesale creates haze and bright puddles rather than better form. Tune light transport against a fixed exposure and physically detailed objects.
6. **The sedan/cockpit port is incomplete.** The original model and eye are present, but glass and mirrors are simplified, wheels are not animated and the player body is absent. The patterned bonnet highlight and plain mirror faces remain visible deficiencies.
7. **Performance needs a real GPU.** Reduce duplicated draw work, keep trees within view budgets, measure shadow costs and effects separately, and test frame pacing. Do not promote the renderer based on software screenshots.

The next decision should be based on one improved close street/court composition and a matched hardware profile. A global renderer migration is premature.

## Plan status

| ID | Status |
| --- | --- |
| W01 | Complete: recoverable isolated branch, pinned versions, real compute proof |
| W02 | Complete: finite sector and matched historical camera extracted |
| W03 | Complete: ImageGen concept produced before visual work; separate from captures |
| W04 | Complete: native WebGPU rendering, built-output smoke test |
| W05 | Implemented, visual acceptance partial: materials work; distant paving/car still weak |
| W06 | Implemented, visual acceptance partial: soft moving mist and local lights; sky/lighting need refinement |
| W07 | Complete integration/ablation; no claim that every effect improves every view |
| W08 | Partial: production physics/camera smoke test; remaining cockpit systems and full journeys unported |
| W09 | Captures and several iterations complete; hyper-realism acceptance **not passed** |
| W10 | Build/short resource reuse check complete; hardware profiling and initial budgets remain open |

## Corrections made during the experiment

Blank first screenshots were rejected: GPU queue completion plus canvas readback is required for this software backend. A second HDR background in the volume-only pass was removed to prevent double sky contribution. Headlights were moved out of the bonnet and given shadows. Dark-edged grass cards were replaced with native curved grass geometry. Full distant tree geometry was reduced. Earlier captures are retained under local `artifacts/webgpu-sector/iterations`, not mixed into final evidence.

No merge or game deployment. The feature branch disables Vercel Git auto-deployment.
