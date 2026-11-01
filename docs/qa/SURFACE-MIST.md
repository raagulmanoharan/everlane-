# Ground-hugging surface mist

Concept reference: `artifacts/surface-fog-reference.png`, generated before implementation (original `exec-b5be986b-f7d2-4328-b4d0-c7f1b5a33c75.png`). It establishes low drifting bands that soften coarse terrain while leaving tree crowns and the near road readable. The concept is not gameplay.

The existing shared fog shader now has an optional low surface layer. Terrain supplies its fragment height; native trees, understory and grass supply their transformed root height; distant tree cards supply their world root. A three-metre exponential layer follows these local ground references. This is an analytic approximation using the terminal surface/root, not a full volumetric terrain ray march.

Two low-frequency sine fields move with the existing atmosphere drift, breaking the layer into soft banks. Surface extinction fades in over 10–55 metres, is capped to retain detail, and falls off above plant bases. The car and sky keep their existing air fog. Road paint participates with the road so markings do not float above its veil. The earlier air-fog correction remains intact.

The feature adds one ground-height varying and a small amount of shader arithmetic to participating materials. Root-height extraction uses transform translation columns rather than another full matrix multiplication. No terrain queries, new height map, fog mesh, particle buffer, texture, render target or render pass is introduced. Hardware frame rate has not been benchmarked.

The GPU probe in `tests/mist-shaders.cjs` measures equal results at the terrain surface, native roots, batched roots and custom tree-card roots. It checks that the crown contribution falls below 35% of the ground contribution, and that the immediate driving space is unchanged. Existing continuity, camera-transform and drifting-air checks remain active. The controlled ground test added about 21/255 blue-channel intensity; the crown test added less than 1/255.

Run `GAME_URL=http://127.0.0.1:5402 node tests/mist-shaders.cjs` against the development server. Run `FOG_PREFIX=surface-fog SURFACE_COMPARE=1 node tools/check-fog-game.cjs` against the production preview on port 5403. Matched actual gameplay captures are `artifacts/surface-fog-{drive,slopes}.png` and their `-off.png` controls. QA toggle: `__everwild.surfaceFog(false/true)`. The shared uniform uses the same object-identity approach as drifting fog, so all material paths change together.

## Streaming visibility revision

The later visibility pass strengthens the existing mist without changing its cool grey palette. A continuous, bounded bank rises beyond the first 30 metres and veils the 150–260 metre detail-streaming interval. Its contribution decays above the camera so elevated mountain silhouettes retain separation. It follows the same slow wind drift as the other air layers. Surface mist strength rises from .018 to .022, with its near-road clearance and height falloff retained.

Terrain, trees and other fogged objects use the same bank; the existing coverage fade remains separate. At 250 metres the controlled GPU probe now approaches over 92% of its distant fog colour, while a 50-metre sample remains below 25%. The probe also verifies cool colour, continuity, matching standard/custom/batched shader paths, drifting banks and visible high ridges. The change adds shader arithmetic only: no additional fog pass, texture, particle system or shadow map. No hardware frame-rate improvement is claimed.

Matched actual game views are `artifacts/mist-before-drive.png` and `artifacts/mist-after-drive.png`; the road and car remain readable while the distant tree line is substantially obscured. This adjusts existing atmosphere and follows the user's supplied highway/mist references rather than adding a new visual asset.

## Continuous precipitation

Rain and snow no longer switch at an integer season boundary. A continuous winter weight is damped over 12 seconds, precipitation intensity over 6 seconds, and the two fields crossfade. This weight also drives foliage and ground snow coverage. Rain audio and storm charge use the rendered rain intensity instead of abruptly turning off when the season label changes.

The existing 2,400 flakes and 2,400 line drops retain fixed buffers. A second 28.8 KB position array preserves their separate fall speeds during mixed weather. Particle opacity changes smoothly rather than inserting a block of flakes. The two existing draw calls overlap during transitions; no new particle mesh or material is created. Explicit QA weather snapshots remain immediate, while normal driving and weather evolution use the gradual transitions.

`tests/precipitation-transitions.mjs` exercises the real Environment class at season entry/exit and wrap boundaries, abrupt regional moves, wet-front onset, independent falling speeds, audio continuity and buffer reuse. It is included in `npm test`. Existing climate continuity, storm budgets, wind movement and particle disposal checks remain active.
