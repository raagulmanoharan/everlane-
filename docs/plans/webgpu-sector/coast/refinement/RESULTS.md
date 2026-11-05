# Material and terrain iteration

Baseline: `c18ef52`. This remains an isolated WebGPU visual prototype. The production game, frozen destination address, source atlas and source terrain snapshot are unchanged. No merge or deployment.

## Evidence

`before/` contains fresh 1600×900 captures of the previous built prototype. `after/` uses the identical camera positions, targets, field of view and day/dusk selection. Views cover the pier, keeper entrance, waterline, forest floor, coastal rise and water; the entrance also has a dusk shot. These are diagnostic camera views, not native driving journeys. Water movement and temporal lighting samples are not bit-identical between runs.

`concept-only.png` is the ImageGen reference created before this work. It is not the result. `iteration-1/` records the first material pass that was softened after inspection.

## Changes

- Architecture now uses world-space, metre-scale texture projection with normal and roughness detail. A separate projection-aware normal calculation avoids stretching the tangent frame across merged curved walls and irregular rocks. Subtle runoff, damp bases, varied wetness and metal oxidation replace uniform response. Signs, emissive surfaces and smooth glass retain their own materials.
- Shoreline rocks reuse the existing placements but have a more resolved, irregular smooth silhouette and the admitted Poly Haven Rock Face 03 colour, normal and roughness set. Small shared rock instances break up the shoreline soil; ferns and grass remain excluded from pavement and water. Part of the existing close-grass placement allocation moves to the eastern approach instead of increasing that allocation.
- Candidate terrain adds bounded deterministic soil relief and ridged hill detail. The far visual mesh samples the original broad landform at 16m instead of 32m. Soil and rock vary with slope and height. At distance, photographic micro-detail fades into broader soil/rock colour variation to avoid a repeated texture grid. This is a noise-based visual landform study, not a geological erosion simulation.
- Roads have an 8m protected margin, with a smooth transition outside it. Quay, pier, island foundations and underwater beds are protected. Trees and new groundcover sample the candidate height field. No candidate collision mesh is introduced; these images do not establish driving parity.
- Lower-hill trees occur in sparse slope-qualified groups, with a separate far cutout threshold to retain silhouettes through texture mip levels. EZ Tree canopy-exposure shading darkens inner foliage. Close foliage uses alpha-to-coverage with the renderer's existing multisampling; distant trees retain ordinary alpha testing so their crowns do not disappear. No higher multisample count was added.
- Neutral cool distance fog is less opaque so hills remain visible; the existing quarter-resolution mist is retained with lower additive scattering. The original photographic HDR sky remains.
- Close inspection revealed a see-through gap beneath the keeper's roof. The prototype now has closed wall gables and an underside beneath the roof overhang.

## Iteration findings

The first close material render made wall runoff too striped and distant relief too angular. The second pass reduced stain contrast, reduced ridge amplitude, refined distant sampling and made the shore rocks darker/cooler. Inspection of the forest view then caught a leaf-alpha regression from the canopy colour override; retaining texture alpha in the colour node restores cutouts. The wider coastal shot prompted two-scale terrain texture blending and a distance fade for normal detail to reduce visible repetition and shimmer. A glass-preservation correction keeps smooth windows out of the concrete material branch.

Two implementation errors were caught before final captures: a brittle material-colour lookup and a scalar packed byte vertex attribute unsupported by WebGPU. The material selection now uses surface properties; canopy exposure is decoded to a supported float attribute.

## Limits

The lighthouse and keeper building remain simple authored geometry. This is an improvement study, not a claim of photorealism. Distant ground still lacks the diversity of a fully authored landscape, vegetation remains repeated procedural prototypes, and the water is a flat reflected surface with animated normals rather than geometric surf. Further progress needs better asset geometry and composition as well as shading.

The captures run on Google SwiftShader software WebGPU. No desktop FPS, full-world streaming, long-running leak or continuous driving claim is made. Shader complexity and additional geometry have costs; final counters are reported below.

## Final checks

- Isolated build passed. Existing Vite large-chunk and Jolt browser-externalization warnings remain.
- Existing court and lighthouse data validations passed; admitted stone normal/roughness hashes match their CC0 provenance manifest.
- Terrain validation: 2,845 road samples had exactly zero height delta. Source snapshot unchanged; candidate relief deterministic and finite. Maximum visual relief is 16.27m on hills, with protected foundations and underwater beds unchanged.
- Seven matched 1600×900 before/after pairs: camera transforms, FOV, destination metadata and day/dusk selection match. No page errors, GPU errors or failed scene asset requests in the final runs. The unused favicon 404 is excluded.
- Reported renderer memory at the same resolution: 370.96 MiB before, 383.56 MiB after. Three repeated final renders showed 0 bytes growth in that counter. This is a short renderer allocation check, not a long-running leak or streaming test.
- Per-view draw and triangle counters are in `validation-summary.json`. Counts include reflection and shadow passes. They are not hardware frame-time measurements.
- Production `src/`, `public/`, root package files and frozen `coast.json` are unchanged. No new driving/physics or saved-photo compatibility claim is made for candidate terrain; this remains a separate visual study.

## Visual conclusion

Close material response, shoreline rocks and the roof closure improved more than the distant landscape. The hills remain visibly synthetic and still need coherent large landforms, a less uniform shore transition and better distributed ecological detail. The eastern approach has more growth but remains less resolved than the forest floor. The sky and simple architecture remain important limits. These issues are retained in the gallery, rather than hidden by selecting only the close views.
