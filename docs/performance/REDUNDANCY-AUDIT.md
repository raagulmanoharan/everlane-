# Redundancy audit — 8 November 2026

This pass removes repeated work while preserving the current lighting, wet
materials, atmospheric effects, geometry, shadows and texture budgets. The
comparison baseline is `a46da7c`; `origin/main` was refreshed and remains
`4f48ad3128f854b47d32e725ceb72a70e4d2981f`. Work stays on
`codex/performance-frame-pacing`, without merging or deployment.

The design rule is to reuse a result until its actual inputs change. Public
diagnostic snapshots remain fresh; private synchronous consumers can reuse
smaller inputs. Visually different effects retain their separate responsibilities.

| Area | Work removed | Preservation evidence |
| --- | --- | --- |
| Weather | Normal gameplay makes one public weather snapshot instead of three; dust receives five existing live values. | 480 real weather updates retain identical fog, sunlight, dust texture and particle data; standalone photo/QA calls retain fresh fallback snapshots. |
| Dashboard | Redraw/upload notifications occur only when displayed content changes. Radio power queries avoid complete snapshots; notifications reuse their existing snapshot. | Exact browser Canvas pixels across 18 cases, including tiny fractional tuning changes. In 120 unchanged calls, each screen's dirty notifications fall from 120 to 1. Plain frame repaints still read live tuning progress. |
| Driver | Strictly identical steering under rigid cabin motion reuses the solved arm pose. Bone matrices, grip diagnostics and head visibility still update. | Real shipped 52-bone rig, 60 rigid cases, non-rigid fallbacks and visibility checks. Worst matrix-element difference from the old solver is 0.00000057; positional rounding is below one micrometre. Steering is never quantized. |
| Fog lights | Reuse each source position already computed for ranking. | Four reference cases preserve exact selections/uniforms and two fog draws; world-position queries fall from 51 to 33. |
| Shared code | One dirty-prefix upload helper serves forest/understory buffers; five identical optical functions have one source implementation with separate stage bindings. | Vegetation upload semantics remain intact. Native optical PNG/HDR output, draws and resource budgets match the baseline. |

The dashboard measurement counts Canvas redraws and texture dirty notifications,
not GPU bytes transferred. The steady-steering Node diagnostic measured
0.0478 → 0.0127 ms per driver update, about 0.035 ms saved for that component.
Changing steering still uses the original solver. Neither measurement is a
whole-game FPS result.

Three unreferenced legacy GLSL modules were removed: `light-scattering.js`,
`sky-radiance.js` and `wet-surface.js` (7,433 source bytes). Their filename and
export-symbol searches found no consumers across source, tests, tools, public
pages, experiments or docs. They were already outside the production graph,
so their deletion has no claimed runtime gain. The audit also removed 28 unused
import bindings and manually verified uncalled private helpers.

`npm run audit:source` now derives the production roots from the current Vite
HTML inputs and reports lexical import use and module reachability. Its scope
analysis has 20 fixtures. Current result: 306 source modules, 300 production
reachable, zero unused imports and zero unsupported dynamic imports. The six
remaining independent modules are retained for QA, bake tools, experiments or
vendor provenance. All package dependencies retain consumers. Reachability is
a review aid, never an automatic deletion instruction.

The native check also reproduced an existing error when exiting photo mode:
mutating a compiled material's `fragmentNode` rebuilt cached TSL function code
with stale uniform names. The optical stage now retains one material per graph
and switches between them on its existing quad/target. This adds one bounded
material, with no additional draw, target or texture. Both materials and their
single target retire exactly once. Three repeated finder/focus/print/exit cycles
restore exact driving output; live focus changes remain visible and each graph
builds once.

A native 320×240 → 480×360 → 320×240 photo cycle also exports and decodes a
480×360 JPEG. After restoring the camera and size, PNG and raw scene/optics HDR
match their pre-export hashes exactly. Target identities, live focus uniforms
and draw budgets remain intact throughout.

Validation passed: production build, 39 targeted correctness checks (including
the 20-fixture audit self-check), exact Canvas comparisons, eight paired native
optical cases and a separate exact hardware-finder comparison. AO, reflection,
volume, motion and photo controls visibly exercise different paths. Normal
primitive rendering retains 31 draws, AO 2 / reflection 1 / volume 2, and four
main color targets plus one depth target. These are controlled primitive scenes,
not full-world gameplay captures. The native browser uses a software adapter.

The final source SHA256 is
`b59fad1c390a369cc4e4cecbaebed8fcd8cf01e5a0569267f46fc68b8294cf07`
over 332 files. Hashing walks `src` in sorted directory order and appends each
relative path, NUL, byte length, NUL, then file bytes. The hash stayed unchanged
through the final correctness run.

Production JavaScript remains 19 chunks: 6,009,236 → 6,008,642 bytes.
Consistent gzip level 9 totals are 1,725,293 → 1,735,421 bytes (+10,128, about
0.59%). Consolidation and cache logic therefore provide no download-size win.
Vite's existing large-chunk warning remains.

Compact measurements and reproducible check names are saved in
`redundancy-audit-evidence.json`. Raw local evidence is under
`artifacts/performance/redundancy/`,
`artifacts/performance/redundancy-dashboard/canvas-proof-utf8/`,
`artifacts/performance/driver-redundancy/` and
`artifacts/redundancy/renderer/`. These ignored artifacts are not required to
build the project; the source audit, dashboard gate and native fixture are
checked in. The failed initial Canvas harness run is retained: it decoded
inline Unicode as Windows-1252. Explicit UTF-8 fixed the harness; production
pixels needed no change. The baseline photo-exit failure is also retained.

Hardware 50+ FPS remains unverified on the user's 2025 MacBook Pro. The earlier
cold authored-template hitch also remains unresolved. Use the in-game FPS
setting and the repeatable town route in `MAC-PROFILING.md` to measure CPU/GPU
frame time on that machine before making further quality or scheduling choices.
