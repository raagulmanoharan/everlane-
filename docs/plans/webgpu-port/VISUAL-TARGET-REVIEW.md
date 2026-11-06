# Visual target implementation — material and foliage checkpoint

6 November 2026. Branch `feature/webgpu-full-port`; before commit `3cd98008369a06756357308e47b90c6047fc6a34`. Main remains `9c3e639d6a157f8b3a5051f06b19e5a581987283`. No merge or deployment.

This implements the first bounded material/foliage iteration of [the strategy](VISUAL-TARGET-STRATEGY.md). It does **not** complete the strategy, pass the full rendered-journey gates or establish Unreal Engine visual parity. The user's wet-highway image remains the target.

## Actual before and after

[Open all four comparisons](evidence/visual-target/README.md). The accompanying [HTML sliders](evidence/visual-target/index.html) work when served as static files; GitHub's Markdown review displays the images directly on phones.

These are unretouched native WebGPU game frames, at 1280 × 720, using the existing shipping atlas. Matched native camera poses and identical FOV, climate and resolution are checked by the comparison packager. It records tiny physics-settling differences and rejects camera errors above 0.1 mm or 0.00001 radians. They are stationary QA placements, **not** continuous drives. The previous feature build is the baseline; these are not captures of the live deployed game.

The [new ImageGen reference](../../art-direction/references/coastal-visual-target-concept-2026-11-06.png) was generated and inspected before implementation, following `AGENTS.md`. It is concept art, not the after image.

## What changed

| Area | Implementation | Boundaries |
| --- | --- | --- |
| Wet asphalt | Reduced exaggerated broad normal relief from 35 mm to 10 mm, retained the existing 3 m scanned aggregate, broadened irregular water patches, flattened water-coat normals inside puddles and added a derivative-based roughness floor for unresolved highlights | No road mesh, collision, lane layout or receiving-road changes. The puddle field is an approximation, not a drainage simulation |
| Reflections | Road materials and the selective reflection stage now use the same `pooledWater` definition; removed the duplicated shader helpers | No second reflection pass, extra render target or increased ray budget |
| Vegetation | Darkened wet leaf/bark response, reduced glossy leaf highlights, matched distant stand-in absorption, broadened low meadow leaves and reduced the straw-like grass palette | Same tree genomes, grass roots, instance limits and 42 / 42 / 45-triangle grass forms. Does not yet repair canopy structure or admit new botanical assets |
| Soil | Reused the admitted EZ Tree soil normal with world-space sampling rather than relying on stretched mesh UVs | Two additional texture samples, no extra texture allocation. Hardware cost is unmeasured; the full ground-channel audit remains open |
| Vehicle | Added restrained panel oxidation, lower-body deposits and filtered micro-relief over the existing atlas; varied wet paint roughness | No replacement car, geometry changes or driving/camera behavior changes. Glass and cabin-light acceptance remain open |
| Test maintenance | Updated the stale structural-material sampling test to inspect native node channels, texture ownership, shared climate uniforms, idempotence and clone behavior | The old GLSL-hook assertion also failed on the unchanged baseline; this was a test migration, not evidence of a newly introduced game defect |

Runtime changes are in `road-surface.js`, `surface-nodes.js`, `reflection-stage.js`, `ground-surface.js`, `grass-nodes.js`, `vegetation-nodes.js`, `forest-nodes.js`, `surfaces.js`, `groundcover-detail.js` and `vehicle-materials.js`. No new runtime dependency or external asset download was introduced. Existing scans and their licenses remain unchanged.

## Iteration and critique

The first rendered candidate reduced the broad road waves but made the wet surface too matte. It was rejected as the final road finish. The second restored more aggregate and water-film response, but the matched road views still read too uniformly damp. The final candidate increases irregular puddle coverage, restores dark bitumen absorption and some middle-distance relief (10 mm rather than the original 35 mm), preserving the filtering. The earlier captures and source patches are retained with the local artifacts rather than relabelled as the final result.

The review views are coastal arrival in chase camera, nearby woodland in cockpit, the town receiving road and coastal night. The tool identifier `forest-highway` predates inspection: the actual shipping location is a town street, and the image is labelled accordingly. An initial civic request used an ID present only in the earlier candidate pilot atlas; the shipping atlas correctly rejected it. That failed request is retained in the evidence log and is not a passing civic capture.

The coastal corridor is the existing Keeper Pier main approach, approximately station 473–886 m (fractions 0.48–0.90 of its 985 m main edge). This selects a roughly 414 m look-development corridor without rebuilding it. The paired coastal stills inspect its arrival end; they do not qualify the entire corridor or a drive along it.

**Remaining visible gaps:** the terrain silhouettes are still smooth; tree crowns retain obvious leaf clusters; some headlit vegetation remains pale; architecture and pavements repeat; the sky still lacks the reference's broad weather structure. Still captures cannot establish foliage shimmer, moving reflections, shadow stability or streaming smoothness. These remain explicit work rather than being hidden by additional fog or exposure changes.

## Verification and resource scope

- All 112 existing quick checks passed during the first candidate run. After the final road retune, affected targeted checks and both game/entry builds passed. Nine affected checks pass against the final source, including road, reflections, grass and structural materials. The full suite is not claimed as a fresh run against a frozen final commit.
- Native WebGPU surface-channel checks pass for road/concrete/asphalt wet roughness, coat suppression under snow and non-flat normals. Grass diagnostic renders pass at dusk, a changed wind phase, night and winter, without GPU errors. These are diagnostic panels/grass plots, not additional gameplay acceptance.
- The native structural-material sampling test passes. Existing large-bundle and Jolt browser-externalization build warnings remain.
- Physics, vehicle inputs, Jolt integration, photograph implementation and the shipping atlas/sites are hash-identical to the baseline. This complements the regression checks; it is not a fresh browser old-save/rollback test.
- The near-detail grass cap remains 264,192 triangles. No instance-count increase, additional post target or light/shadow pool was introduced. Broader leaves can increase pixel overdraw, and greater wet coverage can admit more SSR pixels within the existing ray budget; unchanged triangle counts do not establish unchanged frame time.
- Only SwiftShader is available in this environment. Allocation counters are not measured physical VRAM, and software render duration is not hardware FPS. Representative desktop frame pacing, full rendered journeys and repeated-trip residency remain unqualified.
- Capture tools intentionally disable external HTTPS, including radio streams. Their unavailability in this test is separate from an application defect. UI/audio/save contracts passing does not establish live station or phone-pairing availability.

All four final native frames pass without reported application/GPU errors or recovery, with frozen source/tool hashes. The maximum paired camera-position difference is 20.1 micrometres; FOV and climate match exactly. Full source/tool hashes, adapter, cameras, climate, atlas hashes and population/resource counts accompany the paired images. Source is frozen for each capture run. Local artifacts are retained under `artifacts/visual-target-2026-11-06/`; committed evidence is linked from the comparison review.


### Fresh capture population and allocation observations

| Tool frame ID | Near grass roots / triangles, unchanged | Tree genomes / rendered triangles, unchanged | Renderer-tracked MiB, before → after |
| --- | --- | --- | --- |
| coast-chase | 4,676 / 201,159 | 164 / 432,578 | 569.4 → 569.5 |
| grove-cockpit | 5,667 / 243,564 | 360 / 1,166,652 | 654.5 → 659.2 |
| forest-highway | 2,744 / 117,924 | 752 / 5,291,992 | 976.1 → 1007.5 |
| coast-night | 4,676 / 201,159 | 164 / 432,578 | 627.8 → 595.7 |

Every frame retains 27 render targets. These allocation samples are **not a controlled memory/performance A/B**: the baseline's town/night frames were resumed in a new browser after the initial civic-ID failure, whereas the final candidate captured all four consecutively. Worker page packing and visit history differ; equal tree/grass populations do not guarantee equal resident allocations. The town observation exceeds 1,000 MiB tracked by the renderer and still needs hardware/streaming-budget qualification. No physical VRAM or repeated-trip plateau claim is made.

### Evidence ledger

- [Capture inputs](evidence/visual-target/frames.json), [before report](evidence/visual-target/before-capture.json), [final report](evidence/visual-target/after-capture.json), [paired camera/resource metadata](evidence/visual-target/comparison.json).
- Rejected intermediate road renders: [first](evidence/visual-target/r1-coast-rejected.png), [second](evidence/visual-target/r2-coast-rejected.png); corresponding [first source diff](evidence/visual-target/r1-source.patch.gz) and [second source diff](evidence/visual-target/r2-source.patch.gz).
- [112-check run](evidence/visual-target/quick.log), [nine final targeted checks](evidence/visual-target/final-targeted.log), [game build](evidence/visual-target/build-game.log), [entry build](evidence/visual-target/build-entry.log), [unchanged protected file hashes](evidence/visual-target/preservation.json).
- [Verification summary](evidence/visual-target/verification.json) and [comparison document browser check](evidence/visual-target/report-ui.json): all eight images load, all four sliders are present, keyboard interaction works and no horizontal overflow occurs at 390 px and 1440 px viewport widths. The check serves the document locally; it is not game UI coverage.
- GPU diagnostics: [surface channels](evidence/visual-target/surface-gpu/report.json), [grass states](evidence/visual-target/grass-gpu/report.json).
- [Initial shipping-atlas civic lookup failure](evidence/visual-target/before-initial.log). Later town-road and night captures complete the baseline set; the failed civic lookup is not counted as visual coverage.

## Gates and next work

V01–V02 evidence/material work and V04–V06/V08 implementation have partial progress; none has passed its full acceptance gate. Lighting is intentionally held constant for this comparison. V03 calibration, complete channel/ablation captures, canopy/terrain/architecture work, weather/water refinement and temporal stability remain to execute or qualify. Experimental meshlet support is unchanged; it is not enabled as the general foliage path by this revision.

WG28 is still open. WG29 and pattern-language A19–A22 expansion remain gated. Full ordinary-control pilot journeys in both directions, representative hardware profiling and preservation checks are still required before acceptance. The detached before worktree at `/workspace/everwild-visual-target-baseline` preserves the recoverable baseline; the shipping atlas and save schema require no migration or rollback conversion.
