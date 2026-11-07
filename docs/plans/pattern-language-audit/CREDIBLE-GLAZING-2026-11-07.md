# Architectural glazing review — 7 November 2026

Work branch: `feature/credible-glazing`. Baseline: `aa7b63eadc25c71f869ce77727fbfb54855b6376`, including the preceding architectural PBR work. Main was verified at `9c3e639d6a157f8b3a5051f06b19e5a581987283`. No merge, deployment or atlas bake is part of this change.

## Problem and intervention

The building kits treated glazing as green metal with substantial roughness. Some transparent panels used fixed opacity, which attenuated their already Fresnel-weighted specular reflections again. Other facades need to remain opaque because they have no modelled room behind them. Applying expensive transmissive glass everywhere would expose these missing interiors and introduce sorting problems.

`src/architectural-glass.js` supplies two shared native physical materials:

- **Recessed facade glazing:** a dielectric clear layer over a dark, rough backing. The facade stays opaque and preserves its existing recess/room geometry. Neutral grey-blue reflections replace the painted green-metal appearance.
- **Open panes:** a single transparent pass, IOR 1.5, zero metalness, angle-dependent Fresnel coverage and energy-preserving reflection blending. The existing framebuffer provides the view through the pane. This is a thin-pane approximation, not volume refraction.

Both reuse the world's prefiltered overcast HDR environment. Fine surface relief follows the existing wetness uniform. Grime is concentrated around seals with a small amount of irregular smearing; pane UVs are preserved so weathering does not become metre-wide bands on large sheets. No generic masonry patina is applied to glass.

The common factory replaces architectural glass in ordinary buildings, town facades, landmark kits, authored discoveries, liminal structures and roadside shelters. The conservatory's seven oversized luminous interior boxes become dark glazed service rooms, using the same room geometry and physical clearances. Existing practical fixtures remain. A gameplay review then exposed reflective floor sheets from the closed glass enclosures. Their redundant horizontal caps were removed; the separately modelled roofs and existing solid collision volumes remain.

Vehicle windows already have dielectric materials, rain, wipers and framebuffer refraction. Their implementation is unchanged. This pass does not introduce local reflection probes, modelled rooms, parallax interiors or structural damage.

## Reference and evidence provenance

[Generated glazing study](../../art-direction/references/credible-glazing-concept-2026-11-07.png) was generated and inspected before implementation. It is **concept art**, not gameplay or a promised rendering result.

The comparison baselines were captured earlier in this session for the architectural-material pass. Before this change, their source digest was verified against untouched `aa7b63e`: `fd82cf9aada6b77cdf68de99040518a0d504246a7c9b30732c3c3ecf014faa8c`. Their recorded capture commit predates that save because the same source was then uncommitted. They are **verified historical captures**, not newly recaptured baselines.

Candidate captures use the production WebGPU renderer, native cockpit/chase cameras, 960 × 540 viewport, nonwinter weather and the selected `cc617d3b…` atlas release. QA places the initial camera/vehicle; these are **actual gameplay renders, not continuous-driving evidence**. Matched views retain the same weather, camera and lighting. No post-capture retouching or image generation is used for gameplay comparisons.

## Actual gameplay comparisons

[Before/after sliders](evidence/credible-glazing-2026-11-07/compare.html) work from a local file server; GitHub displays their HTML source. The PNG pairs below open directly on GitHub.

| View | Before | After |
| --- | --- | --- |
| Lido / cockpit | ![Before Lido](evidence/architectural-materials-2026-11-07/closeup/lido-brick-closeup-canvas.png) | ![After Lido](evidence/credible-glazing-2026-11-07/after/lido-brick-closeup-canvas.png) |
| Conservatory / chase | ![Before conservatory](evidence/architectural-materials-2026-11-07/after/conservatory-walls-canvas.png) | ![After conservatory](evidence/credible-glazing-2026-11-07/after/conservatory-walls-canvas.png) |
| Relay Garden / night cockpit | ![Before night](evidence/architectural-materials-2026-11-07/after/relay-metal-night-canvas.png) | ![After night](evidence/credible-glazing-2026-11-07/after/relay-metal-night-canvas.png) |

Review: Lido windows lose the green painted-metal cast and show subdued neutral reflections. The conservatory retains its dark frames and sightlines but no longer contains giant glowing amber boxes or bright reflective floor sheets. The night cockpit remains readable under the unchanged warm/red practical lights. The effect is deliberately restrained; the shallow facade recesses and simple room volumes still limit realism.

The [first conservatory iteration](evidence/credible-glazing-2026-11-07/iteration-1/conservatory-walls-canvas.png) is retained separately: stronger reflections revealed the accidental horizontal glass faces beside the service rooms. The final candidate removes those faces, without changing the collision plan. No generated picture is used as an after image.

## Validation

- Native WebGPU diagnostic compiled and read back wet, dry and oblique glass with no shader/validation errors. The four columns are old backed, new backed, old transparent, new thin glass; these primitive optical fixtures are not gameplay. The runner's legacy `snow` slot is explicitly recorded as an oblique-view test, not a snow condition.
- Production build passed; the existing large-bundle warning remains.
- Sixteen targeted material, reflection, mirror, camera, vehicle, headlamp, photography and lifecycle checks passed, plus county settlements, authored renderer geometry/ownership and campus lighting: **19 checks**. The renderer check covers all twelve sites and shared template reuse.
- Browser photo storage check passed: reload, byte preservation, 6 MB print, full/corrupted localStorage, duplicate rollback, deletion and unavailable-storage handling.
- `procedural-buildings` fails at its carriageway-height assertion on both this candidate and a clean extraction of `aa7b63e`. The unchanged failure is recorded separately; it is not claimed fixed by a material pass.
- All three final native gameplay captures were inspected; no game asset, shader, WebGPU validation or empty-frame errors were reported. Source remained unchanged throughout capture; candidate source digest: `f647234975d10329f295ee850aa675bfe20094ac64f8da4c4736bfe521fbe196`.
- Conservatory collision data matches the clean baseline exactly: 32 solids, SHA-256 `087d11e97bb1d1581463058cec0693537eb5e215c255792191f4ce45afdad347`. Its template falls from 41,904 to 41,796 triangles, remaining at 16 draw calls. No downward-facing glass floor vertices remain. [Geometry audit](evidence/credible-glazing-2026-11-07/conservatory-geometry.json).

Full-world counters, at matched cameras and climate:

| View | Draw calls before → after | Triangles before → after | Rendering calls per frame |
| --- | --- | --- | --- |
| Lido cockpit | 539 → 539 | 4,132,782 → 4,132,782 | 28 → 28 |
| Conservatory chase | 297 → 297 | 1,649,197 → 1,649,089 | 24 → 24 |
| Night cockpit | 421 → 421 | 3,954,554 → 3,954,554 | 28 → 28 |

The matched initial Lido view retains 182 textures, exactly 471,836,482 tracked texture bytes, and 27 render targets. Four additional cached shader programs account for 85,199 tracked shader bytes; uniforms increase by 80 bytes. Total tracked allocation is 2.58 MiB higher, mostly geometry-buffer residency despite identical rendered triangles. Later views have different preceding streaming visits, so their global resident-memory differences are not an isolated material measurement. [Raw comparison](evidence/credible-glazing-2026-11-07/comparison.json) and [capture metadata](evidence/credible-glazing-2026-11-07/after/capture.json) preserve those limits. Post configuration matches within 1e-6. The conservatory grain phase and wet-reflection mask-cache state differ with capture order; these are matched material views, not bit-identical temporal-effect frames.

External radio streams were deliberately disabled by the capture harness. Station availability was not tested or classified as an application defect. This material pass does not claim new continuous-driving, dusk, wiper-animation or hardware-FPS validation.

## Scope and limits

No destination IDs, addresses, discoveries, saves, photos, roads, collision geometry or controls change. Only redundant conservatory glass faces are removed from the visual geometry. Runtime materials add no texture images, scene copies, reflection probes or transmission render targets. The physical response adds shader arithmetic; this is not a claim of zero GPU cost. Performance parity requires real hardware measurements; the available captures use software Vulkan.

Further realism would require selective room geometry and local reflections at important facades. Those should be evaluated separately against memory, streaming and render budgets rather than enabled across the county.
