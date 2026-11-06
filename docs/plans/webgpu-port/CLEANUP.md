# Cleanup and rollback policy

Cleanup is part of each migration stage, but deletion follows evidence. The end state is a smaller native WebGPU runtime, not two permanent renderers and a growing pile of toggles.

## During the port

1. Extract renderer ownership from `main.js` only at useful seams: boot/capabilities, frame state, materials, passes, resources and capture. Keep input, Jolt, world identity and audio behavior stable.
2. Replace shader-string patches with named TSL functions and semantic material definitions. Preserve compound behavior when multiple hooks were chained. Record the old hook → new function → regression capture mapping.
3. Centralize weather/wetness/wind uniforms, texture admission, disposal ownership and pass state. Do not introduce a universal object that owns unrelated simulation systems.
4. Keep pure road/terrain/ecology builders usable in offline tools. Use `three` core math/geometry or explicit data structures there; importing browser WebGPU machinery into a Node bake is unnecessary.
5. Isolate the meshlet addon/version assumptions behind a narrow adapter. Remove rejected experimental alternatives after recording their results, rather than leave unused code in the shipping path.
6. Separate structural refactors, renderer parity and fidelity changes into reviewable commits. An attractive material iteration is not a reason to rewrite saved-world or physics code.

## Deletion gate

For each proposed deletion, record the original file/symbol, callers and replacements, evidence that behavior survives, asset/license implications and rollback commit. Check these consumers:

- Both HTML entries and dynamic imports (`entry.js`, game, phone controller).
- Workers and worker URLs, loader callbacks, runtime material factories, generated data references.
- Node/offline authoring, candidate bake/selection/rollback, fixtures and map generation.
- Tests, diagnostic capture/profile scripts, documentation reproduction recipes and packaged reviews.
- Build inputs, static files, GLTF embedded assets, CSS/DOM IDs, saved metadata and externally shared links.

Static unused-import tools or an import graph are leads, not proof. `route.js`, old procedural fixtures and legacy-named world builders can remain necessary to offline fixed-world authoring and regression tests. Do not delete them because production geography is now fixed.

Remove WebGL-only runtime material hooks, global `ShaderChunk` edits, old render targets/composer passes and raw GL capability/timer/readback calls **after their replacements pass**. Audit copied legacy code inside dependencies, not just `src`. Canvas2D generators, native DOM UI and WebAudio are not WebGL remnants.

Port useful renderer-specific tests to observable behavior; retain historical test/capture evidence without bundling it in the game unnecessarily. Keep third-party licenses and provenance even if the new renderer uses only part of an asset/library.

## Experiment consolidation

The isolated `experiments/webgpu-sector` code is a reference and testing source, not the production architecture. Reuse validated node math/materials and capture lessons selectively. Do not copy its partial cockpit, candidate visual-only terrain, finite scenery residency or diagnostic cameras into the full game as replacements.

Once production equivalents pass, remove duplicate runtime implementations from the shipping dependency graph. Historical screenshots/reports can remain as documentation. The experiment's own dependency lock may remain for reproducibility outside the game build; that does not justify duplicate Three copies in the game bundle.

## Rollback and deployment safety

- Preserve the current baseline commit `75c9e704699eb09df1521a049850396ad37bf71b`, latest main comparison and a git bundle before implementation. Keep a reproducible original production build, dependency lock and canonical asset/atlas hashes.
- Save test-profile fixtures separately. Never clear live player storage or change origin to claim save compatibility. Restore/reload tests must use the same storage identity as the app under test.
- Prepare a feature branch from the preserved work, not a reset to old main. Add a Vercel Git deployment suppression rule before pushing a new migration branch. Existing `feature/webgpu-mere-court` is already suppressed.
- Keep the old reference build separately runnable while the candidate is tested. Do not mutate a live renderer between APIs mid-frame.
- Version all derived meshlet/texture caches by source content and generator/library version. Invalidate only derived caches on rollback; keep atlas IDs and player data intact.
- Each major checkpoint must restore the baseline build and open existing photos/discoveries successfully. Never count a failed migration as a reason to regenerate the county.
- Final WG35 produces a clean committed/pushed candidate, evidence, support policy and explicit rollback instructions. **No merge or deployment is authorized by this plan.** A later production switch can select a known build without rebuilding geography.

## Clean implementation acceptance

The candidate game bundle has one pinned Three dependency, one rendering owner, explicit resource ownership, reusable node surface logic, bounded optional effects and no production WebGL renderer/string-hook path. Ordinary WebGPU draws and meshlet draws share that renderer and its material contracts. Quality options reflect measured costs; abandoned variants, duplicate helpers and unreachable runtime code are removed only with the caller and validation record above.

## Verified cleanup in the native compatibility checkpoint

| Removed/replaced | Caller review and replacement | Evidence / limit |
| --- | --- | --- |
| `src/gpu-timing.js` | Only remaining caller was the old raw-GL timer section of `tests/realism-completion.mjs`. Main already uses `render/frame-timing.js`. Retained rain/contact checks; moved timing coverage to `webgpu-frame-timing.mjs` in the quick suite. | Bounded async unit checks and actual native query readback. New adapter also excludes stale inactive-pool timestamps. Hardware timing is unqualified. |
| `src/postprocessing-shaders.js` | No game caller. Native pass modules replace it. `tools/material-closeout-probe.cjs` now runs the native wall/reflection/grade diagnostic; tone-manifest inspection supports both historical and current shader paths. | Actual native wall/grade and surface-channel tests, full game captures. Historical grade notes explicitly labelled; old screenshots retained. |
| Unused named imports in `src/render` | AST identifier walk outside import declarations removed 137 unused bindings. All module side effects are retained. Collapsed transpiler blank-line runs. | Build passed; conservative pruning does not remove declarations with possible side effects. No runtime speed claim. |
| Six one-off transpilers | Earlier checkpoint removed migration-only scripts with machine-specific paths. | Generated native TSL modules are maintained directly, not translated at runtime. |

No canonical assets, atlas data, licenses, physics, photograph store or discovery implementation were removed or changed. Restore the original implementation from `a341afa`; `be5744d` retains the first native compatibility checkpoint. Vendor EZ Tree GLSL hooks remain generator/offline-only, with its original license, while shipping foliage uses owned native materials. Other legacy constants/offline fixtures remain until their callers are reviewed.
