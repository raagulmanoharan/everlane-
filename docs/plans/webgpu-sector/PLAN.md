# WebGPU realism pilot — Mere City court

## Decision and evidence

Feasible as an isolated, finite renderer prototype, not a drop-in replacement for the whole game. Start from `6457f95`; preserve the completed pattern-language pilot branch and its open A18 human-review gate. No merge or game deployment is part of this experiment.

A real WebGPU compute dispatch completed in Chromium and read back 42 with no validation error. The adapter reports Google SwiftShader, `isFallbackAdapter: true`: it is the WebGPU API running on software, not WebGL, and cannot establish desktop GPU FPS. Raw capability evidence is retained separately. The optional `game-dev` CLI is unavailable; use the repository's existing local Playwright/browser capture approach, without new remote render services.

On 2026-11-05 the npm registry reports Three.js **0.187.0**, EZ Tree **1.1.0**, and three-mesh-bvh **0.9.18**. Use Three r187 and its matching official TSL effects. Keep the game's existing vendored EZ Tree v2 source and admitted textures; do not downgrade to the older npm package. BVH/path tracing is not needed for this raster prototype. A library name does not itself improve asset detail or make rendering photorealistic.

Official migration guidance says GLSL ShaderMaterial/onBeforeCompile and EffectComposer do not transfer to WebGPURenderer. Therefore custom shading and post-processing need explicit TSL ports. A fallback WebGL renderer must never be labelled a successful WebGPU run.

## Scope and identity

Use approximately 256–320 m around Mere City council court at its existing world address. Keep the municipal and café parcel IDs, dimensions, orientation, foundations, court, shelter, bay and road connections. Extract the real county road cells and sampled ground; reuse procedural building geometry and the original worn sedan. Add no new landmark or replacement town plan. Translate coordinates to a local origin for GPU precision and record the reversible transform.

The experiment owns its package/lockfile, entry point, sector snapshot, TSL materials and capture tooling. Root Three.js, production rendering, save keys, discovery IDs, radio, photography and county release pointer stay unchanged. The prototype is a visual/driving slice, not a claim that every game subsystem has been ported. Existing source geometry builders may be reused through the isolated resolver; no runtime streaming of the full county.

## Execution order and acceptance

| ID | Work | Acceptance |
| --- | --- | --- |
| W01 | Record baseline, adapter, source versions; isolate branch and dependencies | Existing pilot branch recoverable; exact package pins; compute proof; no WebGL fallback accepted |
| W02 | Freeze/export sector and matched camera poses | Original selected IDs/transforms preserved; actual road/ground source identified; finite bounds and asset manifest |
| W03 | Generate and inspect an ImageGen look reference before new visual work | Concept explicitly labelled; never used as a gameplay screenshot; original geometry governs layout |
| W04 | Build plain r187 WebGPU scene from shared source geometry/assets | Actual WebGPU backend; correct normal orientation, material channels, scale and terrain contact; shader/device errors fail capture |
| W05 | Port high-value surface shading to TSL | Metre-scaled asphalt grain, correlated albedo/normal/roughness sampling, irregular water accumulation, weathered concrete/brick, restrained car clearcoat, physical glass; no uniformly mirrored road |
| W06 | Build coherent light and atmosphere | One overcast HDR convolution; cool sky fill; warm practicals; soft shadow/contact grounding; continuous distance/height haze; moving density without a clear bubble or fog wall |
| W07 | Add official node effects incrementally | SSGI/contact AO, selective roughness-aware SSR, depth-clipped native volumetric lighting, restrained bloom and one AgX output. Each optional effect has an ablation switch and an artifact check |
| W08 | Restore local driving and native camera composition where compatible | Reuse production Jolt vehicle and camera rig if possible; W/S, steering, handbrake and camera changes exercised. Explicitly report any unported cockpit/UI systems. No scripted camera ride presented as driving |
| W09 | Actual browser captures and iteration | Matched baseline/current camera views plus street, court, material detail and dusk/night shots; identify adapter and resolution; inspect every accepted image; fix demonstrated artifacts |
| W10 | Bound resources, build, document result | Finite assets, no per-frame geometry or PMREM rebuild, stable repeated-frame/revisit counts; production build remains separate; report limitations and hardware profiling still required |

Finish the plain WebGPU pass before combining GI, reflections and volumes. If a particular effect is unstable, retain the working prototype and document the failed attempt rather than silently relabelling a fallback. If all practical WebGPU capture paths fail, deliver the plan/prototype with the exact blocker and do not substitute generated imagery for captures.

## Visual priorities

1. **Surface scale:** wet asphalt retains coarse aggregate and dry micro-islands. Puddles collect in depressions; correlated normals flatten only there. Pavement joints, damp edges and worn markings remain readable.
2. **Light transport:** shadowed shelter undersides retain cool reflected fill. Small practical sources illuminate doors and nearby walls; local GI adds restrained bounce rather than an overall exposure lift. Reflections soften with roughness and fade at screen boundaries.
3. **Architecture/car:** keep the exact silhouettes. Existing masonry maps gain independent broad dampness and fine relief. Preserve the sedan's atlas, dirt and proportions; no plastic white coat or mirror-black glass.
4. **Vegetation:** seeded full tree/plant geometry near camera, instanced ground cover in soil, darker leaves with a coherent directional wind bend. Preserve paths and vehicle clearances. Avoid identical bright plant stickers and extra vegetation on intact asphalt.
5. **Atmosphere:** deserted wet overcast day and blue dusk/night. Soft low mist with smoothly attenuated boundaries and low-frequency drift. No green fog, abrupt grey plane or enormous bloom halos.
6. **Image:** one exposure and AgX display transform. Restrained highlight bloom; film grain only after display transform if useful. Avoid chromatic fringes, blur and contrast tricks that hide a broken scene.

## Library choices and exclusions

- Three.js 0.187.0: WebGPURenderer, MeshPhysicalNodeMaterial/TSL, HDRLoader/PMREM, RenderPipeline, SSGINode, SSRNode, VolumeNodeMaterial, bloom and AA from the matching release.
- Existing EZ Tree v2 and photographed/admitted surface maps: preserve provenance and licences; do not download arbitrary models from demos.
- Existing Jolt 1.1.1: driving integration, not a physics rewrite.
- Do not import WebGL-only `realism-effects` or add a second postprocessing framework. No paid assets, provider spend, ray-traced full-world promise or automatic global renderer upgrade.

## Initial budgets (prototype limits, not measured FPS)

- One finite sector; target fewer than 1.5 million visible triangles and 300 main-pass draws. Document actual counts; keep vegetation instanced/shared.
- One 2048 directional shadow and at most two 1024 headlamp shadow maps; other practicals reuse a small fixed set and default to unshadowed.
- HDR environment computed once. No dynamic full-scene cube reflection per frame.
- Main comparison at 960×540, final captures at 1280×720 or 1920×1080 if supported. Cap interactive device pixel ratio. Optional GI/reflections/volume run at bounded fractional resolution where their APIs support it.
- Target an auditable render-target inventory under approximately 200 MiB at 1080p; this is not total VRAM. Record texture/geometry counts and dispose resources on teardown.
- Separate static high-quality capture convergence from interactive measurements. Never report software-renderer timing as desktop hardware performance or 60 FPS evidence.

## Validation and handoff

Record source/sector hashes, package versions, adapter/backend, viewport, camera/vehicle pose, lighting state, effects, browser/shader/device errors and render-resource counts for each capture. Use original WebGL screenshots as historical baselines only when their exact pose/source is known; a plain-WebGPU ablation is a different comparison and must be labelled as such.

Review road contact, shelter grounding, leaf alpha, wet reflection stability, haze falloff, excessive brightness and frame-edge artifacts. Exercise camera switches, reset within the bounded prototype, resize, repeated renders and ordinary driving controls. The experiment does not overwrite saved photographs or claim radio/pairing migration. Run an isolated build and relevant pure-data/compatibility checks, then a root production build if shared source changed. Commit on this branch; no merge or deploy.

## Sources inspected

- https://registry.npmjs.org/three/latest (release verification)
- https://threejs.org/manual/pages/webgpurenderer.html (migration boundaries)
- https://github.com/mrdoob/three.js/wiki/Migration-Guide (r186→r187 PMREM and API changes)
- https://github.com/mrdoob/three.js/blob/r187/examples/webgpu_postprocessing_ssgi.html
- https://github.com/mrdoob/three.js/blob/r187/examples/webgpu_postprocessing_ssr.html
- https://github.com/mrdoob/three.js/blob/r187/examples/webgpu_volume_lighting.html
