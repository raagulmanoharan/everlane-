# Sad Hill Cemetery verification — initial version

This records the 3 November 2026 version. The later overgrowth/entrance revision is covered by [Sad Hill naturalisation verification](SAD-HILL-NATURAL.md).

The change adds NS-12 without replacing or reordering the existing eleven destinations. See [art direction and research](../art-direction/SAD-HILL.md) for references, design estimates and asset provenance.

## Automated checks

- `npm test`: **64 checks passed** after the valley, native tree, material and gravel-track integration. The final proportional turf/material adjustments were followed by the focused cemetery, overgrowth and renderer checks and a fresh production build/browser run.
- `node tests/sad-hill.mjs`: 5,000 unique markers; 33 rings; ordinary cross dimensions; central circle and route clearances; reproducible terrain/addresses across seeds 42, 1 and evergreen; 67 native valley trees with correct ground contact and deterministic chunk ownership; texture hashes; instancing; shared geometry and bounded buffer ownership.
- `node tests/authored-discovery-renderer.mjs`: all 12 destinations and their two-sided billboards meet their individual geometry, draw and collider budgets. Revisit templates share geometry and material resources.
- `node tests/authored-sites.mjs`: 36 site/seed combinations retain supported roads and correct reservation/entrance behaviour.
- `node tests/discovery-journeys.mjs`: unique connected routes, valid grades, physical surfaces and fixture clearances across three seeds.
- `node tests/connected-destination-roads.mjs`: no graph gaps, road overlap failures or unprotected invalid highway joins across the expanded destination set. Rural tracks retain their declared 7.2-metre width and gravel surface; institutional roads retain the existing asphalt contract.
- `node tests/meadow-relief.mjs`: native ground triangles still support the roads and existing foundations after the wider valley grading.
- `DESTINATION_SITE=sad_hill DESTINATION_SEED=42 node tests/connected-campus-driving.mjs`: the production Jolt car drives the complete 3.90 km highway/approach/campus/exit itinerary in both directions. Maximum lateral tracking error was approximately 0.51 m; no wall, grave or road-end blocks the route.
- `tests/discovery-journal.cjs` in Chromium: all 12 discoveries persist across reload, including Sad Hill's shareable seed and destination URL.
- `node tests/discovery-silhouettes.mjs`: existing ten architectural far representations remain valid. Native forest trees and the low cemetery field use their own geometry instead of invented building silhouettes.

## Real browser inspection

`tools/capture-sad-hill.cjs` launches the production Vite build in Chromium with SwiftShader and visits the actual evergreen destination. It exercises loading, texture upload/shader precompilation, native vegetation, local weather, instanced grave meshes, central paving, terrain and the driving surface. No generated image replaces scene geometry.

The final views cover the ground-level approach, elevated overview, grave materials and stone circle. The wide and close-up views use explicit QA camera positions. Two earlier passes were compared with the real aerial/ground photographs and generated concept, then corrected: valley transition, perimeter vegetation, mist, stone colour, gravel edges, short-grass proportions and wood/soil visibility.

The final screenshots and browser error report are published under `/review/sad-hill.html` and retained with the review data. Inspect those actual captures when assessing fidelity; the separate generated concept is not gameplay. The result is a photo-informed interpretation adapted to the game's existing mountainous, gloomy world, rather than an exact terrain survey of Burgos.

## Bounded rendering cost

The grave-scene template contains 40,691 static instances in 19 draw calls, 828,620 instanced triangles, 34,136 bytes of shared geometry and 3,092,516 bytes of instance matrices/colours. The 67 surrounding native trees use the existing worker/LOD/upload system, outside those prop-only figures. Eight new scanned maps add 5,282,482 bytes of compressed downloads; compressed download size is not GPU memory usage.

The template is generated once during loading (approximately 0.4–0.6 seconds in the local checks), its textures are uploaded, and its material programs are compiled before driving. Revisit clones reuse the template and dispose their own instance buffers when released. There are no new dynamic lights or 5,000 individual rigid bodies. Small graves are visual scenery outside the cleared driving lanes.

Software rendering validates appearance and shader correctness; it does not establish desktop GPU frame rate. The recorded triangle/draw/byte counts describe the actual implementation, without a hardware performance claim.
