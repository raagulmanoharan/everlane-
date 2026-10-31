# Fog depth correction

This pass addresses the user's screenshot of pale trees against a dark hillside. It adjusts existing atmosphere rendering only. The baseline and revised deterministic views are `artifacts/fog-before-{drive,slopes}.png` and `artifacts/fog-fixed-{drive,slopes}.png`; all are actual gameplay, with the same seed, weather and cameras.

The initial material/transform probe did not reproduce a difference between standard and batched fog at identical positions. The correction therefore targets the overly strong near/middle-distance veil and narrow vertical falloff, rather than recoloring trees or inventing a second fog model.

The height-density scale broadens from 80 to 160 metres. The height-weighted extinction contribution decreases while a weak background aerosol component retains distance haze on upper ridges. A smooth 0–40 m onset preserves near driving contrast without introducing a clipping plane. The two existing drifting bank amplitudes are reduced so density variation does not read as a separate wall. Terrain, native trees and impostors continue using one world-space field. Streaming coverage remains separate from atmospheric color.

No lighting, grading, vegetation appearance, rain, geometry, textures, render targets or passes were changed. The shader retains the same two moving sine fields and analytic height integration; this is not a new volumetric ray march.

Validation: production build, matched gameplay views, and the existing `tests/mist-shaders.cjs` GPU readback suite, expanded to include real BatchedMesh instances and a translated/pitched driving camera. The probe verifies foreground clarity, continuous depth rolloff, height layering, matching standard/custom/batched paths, shared moving uniforms and independent streaming coverage. In the test fixture, batch culling is disabled to isolate fog from stale bounds after moving an instance. `GAME_URL=http://127.0.0.1:5402 node tests/mist-shaders.cjs` targets the development server required by its source-module imports.

`node tools/check-fog-game.cjs` captures the revised drive/slope views against a production preview on port 5403. `GAME_URL` and `FOG_PREFIX` override its origin and artifact prefix. Both captures completed without page or shader errors. The comparison changes fog, not terrain/tree resource budgets. Hardware frame rate was not profiled.
