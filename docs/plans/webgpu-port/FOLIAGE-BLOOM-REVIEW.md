# Foliage colour and light bloom — 6 November 2026

Follow-up to the approved material pass at `f026c609669e0b0ae09d15fed3aab46223c63129`. Branch `feature/webgpu-full-port`; main remains `9c3e639d6a157f8b3a5051f06b19e5a581987283`. No merge or deployment.

[Actual before/after gallery](evidence/foliage-bloom/README.md) · [local HTML sliders](evidence/foliage-bloom/index.html).

The user's reference calls for dark, coloured vegetation with readable leaf layers and restrained glow around practical lights. This tunes the existing assets against that reference and the previously generated [coastal concept](../../art-direction/references/coastal-visual-target-concept-2026-11-06.png). No new visual asset was generated; the concept remains separate from actual game captures.

## Implementation

- **Coloured lights were being suppressed by bloom.** A red emitter at linear RGB `(4, 0, 0)` had luminance `0.85`, below the old `1.15` threshold. The new filter considers both luminance and a weighted peak channel, so bright red/warm lamps contribute without whitening their colour. A softer threshold shoulder and slightly broader existing blur pyramid soften the glow.
- **The old highlight compression discarded most brightness differences.** Its radiance ceiling was approximately `1.18`. A hue-preserving shoulder now stays below `6`, with finite input clamping; brighter sources retain distinct optical energy. Ordinary grey fog and surfaces at or below RGB `1` remain outside the bloom mask. This is bounded bloom, not a new lighting or volumetric pass.
- **Foliage has a shared colour response.** Leaves, understory, grass, ground turf and distant tree stand-ins use the same muted olive treatment. Texture variation remains, green separation increases and luminance falls slightly. Bark, soil, road, sky and fog are not recoloured. Seasonal/snow layers remain subsequent treatments.
- **Canopy interiors and plant roots have more depth.** Existing baked canopy exposure deepens indirect shading within crowns while retaining exposed tips. Reduced interior specular fill and restrained leaf transmission prevent a uniform pale wash. Root occlusion changes the existing botanical lighting model; no extra AO pass, rays or shadow maps are added. Ordinary and experimental meshlet tree materials share this implementation.

Exposure, global saturation, fog density/colour, lighting powers, tree genomes, root positions, grass forms, LOD distances, geometry and resident caps are unchanged. No texture was added, reloaded or rebaked. Bloom retains its existing target pyramid and maximum 640 × 360 processing resolution. These bounds do not prove equal hardware frame time; the shader arithmetic and optical response changed.

## Evidence and provenance

The baseline combines one **fresh** native headlamp view with three **historical, previously approved** captures from the preceding material review. Their complete runtime-source hashes, capture-tool hashes and shipping-atlas hashes match exactly. Each reused frame retains its original source report and commit provenance in the comparison metadata. The recoverable baseline is also preserved in `/workspace/everwild-bloom-baseline`.

The candidate uses the real native cockpit/chase/orbit cameras at 1280 × 720. Before/after framing, FOV, climate and resolution are checked; tiny physics-settling rounding is recorded. A third-person orbit facing the front of the car is available through ordinary mouse look; its QA placement is not a survey camera. All images are unretouched. These are stationary placements, not completed drives.

All four candidate views completed without reported GPU errors or recovery; source and tool hashes remained frozen. The final native pairs were inspected at full size. The camera positions and orientations match exactly, as do FOV, climate, resolution and near-grass populations. The first coast-day candidate carried 70 extra grass instances from the preceding front camera's incremental publication; it was rejected as a comparison and retaken from a fresh scene. Both original reports and the rejected frame remain in the evidence directory. No production code changed for that retake.

| View | Matched near-grass instances | Matched near-grass triangles |
| --- | ---: | ---: |
| Headlamps, night | 4,676 | 201,159 |
| Coastal arrival, day | 4,676 | 201,159 |
| Woodland, cockpit | 5,667 | 243,564 |
| Coastal arrival, night | 4,676 | 201,159 |

The native detail cap remains 264,192 triangles and the sampled bloom resolution remains 448 × 251. The fresh headlamp pair has identical geometry/attribute and texture allocations; shader-program reporting increases by 25,981 bytes. Other cache counts differ with capture history. These snapshots are neither total VRAM nor repeated-trip resource-plateau evidence.

[Baseline report](evidence/foliage-bloom/before-capture.json) · [final candidate report](evidence/foliage-bloom/after-capture.json) · [retake record](evidence/foliage-bloom/coast-retake.json). Runtime hashes: baseline `a9c5650789d287a513f0874aa2c96cd769eb4f4da3dbaecbd5118f53cfd564c9`; candidate `970f18078df2f24a76bf001011e8567e463a83d9376f2fe5d63179e26a2f371b`.

## Visual review

- **Coast, day:** green separates more clearly from grey air, the shrubs read deeper olive and the root layer sits more firmly against the turf. The distant fog stays neutral. The difference is restrained, not a new canopy or terrain model.
- **Woodland, cockpit:** interior leaves are darker and exposed leaves retain colour/detail; the same trunks and branches remain visible. Grass immediately under the headlights still has pale, angular silhouettes. This pass improves the material response but does not resolve that remaining shape/lighting defect.
- **Front headlamps, night:** the cores gain a broader soft halo while the blue distant layers remain dark. The foreground wet-road light pools are still very strong, as in the approved baseline; a wider headlight/roughness calibration remains a separate visual gate.
- **Coast, night:** the red entry lamps retain colour and have a more visible soft halo. The warm headlight pool remains local, with the blue sky and dark ridge silhouettes preserved. Night foreground foliage is still very dark; this is not evidence of full night readability across the world.

## Verification

- Thirteen relevant existing checks pass: post-processing, grass coverage/profile, foliage structure, paired geometry, meshlet foliage contracts, county materials/lighting, local/practical lighting, relief, photography, headlamps and XZ fog.
- The standalone night-scene check initially failed on the **unchanged baseline as well**: it expected the obsolete `0.4–0.6` daytime hemisphere intensity. Updated its expectation for the existing native HDR probe plus small hemisphere fill; application lighting was not altered to satisfy the test. Night colour, smooth dusk transitions and light-pool/disposal checks now pass. Fourteen targeted checks pass in total.
- Both game and entry builds pass, with existing bundle-size and Jolt browser warnings.
- Actual GPU channel checks verify non-blooming ordinary fog, finite/bounded highlights, monotonic emitter response, red/warm colour preservation, retained black and richer green separation without a pale luminance lift. The accompanying two-light image is a **diagnostic**, not gameplay.
- Four native grass diagnostic states—dusk, wind phase, night and snow—render successfully without reported GPU errors. Dusk/snow images were inspected: foliage retains colour and snow stays neutral. These sparse blade fixtures validate shader response, not natural scenery density or complete wind-motion acceptance. [Data](evidence/foliage-bloom/grass-states.json) · [dusk](evidence/foliage-bloom/grass-dusk.png) · [snow](evidence/foliage-bloom/grass-winter.png).
- The local comparison page loads all eight original images, handles all four sliders and has no horizontal overflow at 390 × 844 and 1440 × 1000. [Gallery UI check](evidence/foliage-bloom/gallery-ui.json). GitHub renders the Markdown gallery; HTML sliders need a local HTTP server. The repository is private, so GitHub links require sign-in.

[Targeted checks](evidence/foliage-bloom/checks.log) · [corrected night check](evidence/foliage-bloom/night-scene.log) · [initial failure](evidence/foliage-bloom/initial-check.log) · [unchanged baseline reproduction](evidence/foliage-bloom/baseline-night-failure.log) · [game build](evidence/foliage-bloom/build-game.log) · [entry build](evidence/foliage-bloom/build-entry.log) · [GPU diagnostic data](evidence/foliage-bloom/gpu-diagnostic.json) · [diagnostic image](evidence/foliage-bloom/gpu-diagnostic.png) · [unchanged asset/world and behavior source](evidence/foliage-bloom/preservation.json).

Only SwiftShader is available here. No hardware FPS, frame-pacing, repeated-streaming residency or full journey acceptance is claimed. External radio requests are intentionally disabled by the capture harness; that is separate from application correctness. Atlas, physics, native controls and photo/save behavior are unchanged by this rendering-only revision.

## Remaining gates

This addresses the requested bloom and faded-foliage response. It does not establish a complete match to the reference: canopy geometry, headlit blade silhouettes, terrain forms and wider lighting/material authoring remain part of the visual strategy. Temporal stability still requires ordinary rendered journeys and representative desktop hardware. WG28 remains open; WG29 and pattern-language A19–A22 remain gated.
