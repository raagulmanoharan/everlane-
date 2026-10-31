# Ground-hugging surface mist

Concept reference: `artifacts/surface-fog-reference.png`, generated before implementation (original `exec-b5be986b-f7d2-4328-b4d0-c7f1b5a33c75.png`). It establishes low drifting bands that soften coarse terrain while leaving tree crowns and the near road readable. The concept is not gameplay.

The existing shared fog shader now has an optional low surface layer. Terrain supplies its fragment height; native trees, understory and grass supply their transformed root height; distant tree cards supply their world root. A three-metre exponential layer follows these local ground references. This is an analytic approximation using the terminal surface/root, not a full volumetric terrain ray march.

Two low-frequency sine fields move with the existing atmosphere drift, breaking the layer into soft banks. Surface extinction fades in over 10–55 metres, is capped to retain detail, and falls off above plant bases. The car and sky keep their existing air fog. Road paint participates with the road so markings do not float above its veil. The earlier air-fog correction remains intact.

The feature adds one ground-height varying and a small amount of shader arithmetic to participating materials. Root-height extraction uses transform translation columns rather than another full matrix multiplication. No terrain queries, new height map, fog mesh, particle buffer, texture, render target or render pass is introduced. Hardware frame rate has not been benchmarked.

The GPU probe in `tests/mist-shaders.cjs` measures equal results at the terrain surface, native roots, batched roots and custom tree-card roots. It checks that the crown contribution falls below 35% of the ground contribution, and that the immediate driving space is unchanged. Existing continuity, camera-transform and drifting-air checks remain active. The controlled ground test added about 21/255 blue-channel intensity; the crown test added less than 1/255.

Run `GAME_URL=http://127.0.0.1:5402 node tests/mist-shaders.cjs` against the development server. Run `FOG_PREFIX=surface-fog SURFACE_COMPARE=1 node tools/check-fog-game.cjs` against the production preview on port 5403. Matched actual gameplay captures are `artifacts/surface-fog-{drive,slopes}.png` and their `-off.png` controls. QA toggle: `__everwild.surfaceFog(false/true)`. The shared uniform uses the same object-identity approach as drifting fog, so all material paths change together.
