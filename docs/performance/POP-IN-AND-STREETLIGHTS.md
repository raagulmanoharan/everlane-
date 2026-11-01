# Scenery handoff and streetlight stalls

The reported symptoms were visible scenery spawning and momentary freezes when
the car enters streetlight illumination. The target device is a Mac laptop;
this investigation used headless Chromium and SwiftShader, so it cannot prove
the result on that hardware or in Safari.

## Tree pop-in

A streamed tree's 3D detail previously replaced its impostor immediately when a
worker finished. Both representations now use the same screen-space coverage
mask to hand off over 0.65 seconds. The stand-in fills the pixels not yet taken
by the matching 3D level. Near and distant meshes have independent transition
times, and the tree's shadow uses the same reveal. Trees present at initial
load are fully visible when the loading screen clears. Tree placement, meshes,
materials, draw distance and streaming capacity are unchanged.

The `tree-reveal` WebGL test checks the beginning, midpoint and end for near and
far detail, as well as a mixed-LOD overlap. In its aligned test scene, the
stand-in and mesh covered 3,192 pixels at each stage. It also verifies that
storing the timestamp does not tint the fully revealed tree. The forest reserve
test checks that timestamps survive reserve rebuilds, and a separate WebGL
probe verifies the matching shadow shader.

A separate 700 m synthetic streaming sweep published 52 new chunks; none had a
nearest edge within 150 m, but all were within the 260 m scenery fade range.
Those chunks had trees and no buildings in that particular opening route. This
is a conservative distance check, not proof that every new object was in the
camera's view or that all prop pop-in is solved. See `tools/profile-chunk-pop.cjs`
for reproduction.

## Streetlight investigation

The neighborhood probe used the `evergreen` seed and 30 loaded street fixtures.
The light pool was fixed in size and the reported shader-program count stayed
at 76 as lights were toggled. Light selection itself measured 0.2 ms p95 and
0.3 ms p99 in one initial 1,000-update run, with a 22.3 ms maximum. These are
CPU-side measurements with coarse browser timer resolution.

The software WebGL render showed occasional multi-second stalls when lights
were toggled. A pass-level trace placed a slow call in the scene render, but
also showed a large, inconsistent delay in a run with no active spill lights;
one of the long calls drew the airborne-dust object. Therefore the evidence
**does not establish dust or a specific GPU operation as the sole cause**.
`gl.finish()` was used in this diagnostic and does not represent normal gameplay.
A fixed program count also does not rule out driver-level compilation. In a
separate run, rendering a lit warmup frame did not reliably prevent a later
slow scene-render call, so no mandatory startup warmup was added.

The following changes reduce work while preserving the existing lighting:

- Local light shaders skip BRDF evaluation when a light contributes zero.
- Fixture descriptions are collected once per chunk revision instead of being
  rebuilt every selection update. Both chunk-removal paths increment the revision.
- Airborne dust skips inactive and out-of-range sources, and submits no draw
  when neither light nor visible dust can contribute.

Ten WebGL comparisons of standard and physical materials, including point,
spot and diffuse-bounce light, were pixel-identical to the previous shader.
The dust shader also matched its original rendered pixels. Fixture-cache tests
cover addition, removal and stable ordering for equally distant beacons. These
checks demonstrate equivalence; they do not prove the Mac streetlight freeze is
fixed. Measure and reproduce the reported transition on the Mac using
`MAC-PROFILING.md` and, if it still occurs, a Safari Web Inspector or Chrome
performance trace around the affected lamp.

`tools/profile-streetlights.cjs` and `tools/profile-light-passes.cjs` reproduce
the managed Chromium diagnostics. They use an in-memory instrumented module and
write ignored reports under `artifacts/`; their exact software timings are not
hardware FPS.
