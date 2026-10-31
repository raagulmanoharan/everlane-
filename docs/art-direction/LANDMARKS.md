# Large Building Tools landmarks

This is a selective offline asset pipeline, not a replacement for every house. Ordinary buildings continue to use the existing generator. Larger destinations use four original compositions made with the MIT Blender add-on `ranjian0/building_tools`, pinned to commit `0216534645b15b3f8aac0bd1d7e6674e2972b9b3`.

## Reference and authoring

ImageGen reference: `public/review/landmarks-reference.jpg`. Original: `/workspace/generated_images/exec-15b5b90c-c0eb-4aa3-8c3c-0203533d6ff0.png`. This was generated before modeling and is an art-direction concept, not a game screenshot. The exported geometry follows its massing and facade rhythm at a smaller detail budget; it does not reproduce the photograph-level texture and reflection fidelity.

`tools/generate-landmarks.py` runs in Blender 4.3.2. Actual Building Tools operations create floorplans, floors, window and door openings, roofs and apartment balcony slabs. The Python composition adds canopies, trim, railings, rooftop plant and fixtures. Three.js creates the shared-material forecourts, parking markings, signs and lights. Neither Blender nor the add-on ships in the browser.

- Mall: two brick retail wings around a recessed glazed entrance, projecting canopy and roof plant.
- Church: steep nave, side aisle, porch, buttresses and an asymmetrical bell tower.
- Apartments: stepped five- and six-storey wings, a projecting stair core, balconies and lobby.
- Records building: octagonal public rotunda, vestibule and a tall archive tower; an eccentric civic silhouette rather than a random roadside sculpture.

The four exterior meshes are reusable archetypes. Site side, placement, label and plant distribution vary by seed; every encounter does not get unique exterior geometry. Interiors are closed and collision-solid.

## Context and terrain

The planner permits one landmark per settlement, approximately 205–230 m along a town approach. Churches belong to rural village edges; malls, apartment blocks and archives belong to the existing urban district classification. Both approaches and both sides are tested. Wet ground, bridges, branches, steep gradients, tight bends and excessive cut/fill are rejected.

The same site plan supplies terrain grading, physics, roadside openings, foliage exclusions and compound landscaping. Main structural volumes have colliders; ornamental details do not each add physics bodies. The entrance axis stays clear. This preserves the deserted world and leaves the carriageway unobstructed.

## Cost and limits

| Model | Near triangles | Far triangles |
| --- | ---: | ---: |
| Mall | 7,966 | 5,667 |
| Church | 7,522 | 3,950 |
| Apartments | 14,762 | 10,010 |
| Records | 5,548 | 3,520 |

Eight GLBs total 3,702,956 bytes raw; local gzip totals 694,480 bytes. The compressed figure describes file compressibility, not a measured CDN transfer. They preload once behind the existing loading screen. This adds startup work and memory; it avoids generating or fetching a new building while the player approaches.

Meshes batch by shared material, with 48 resident shared geometries across all eight models. Near/far detail switches at 165 m with 14% hysteresis. Only one level renders. Model plus site renders in 15–16 material batches in the isolated review (including its floor). The two frontage lights are reused; no per-landmark shadow map or new lighting pool is added. The planner cache is capped at 24. Chunk retirement disposes site meshes but retains shared landmark geometry.

## Verification

- `node tests/landmarks.mjs`: deterministic contextual placement over 65 km, all four types, dry foundations, road clearance, open access, rejected steep/wet sites, asset hashes and geometry budget. Thirteen accepted sites; measured foundation height error zero at sampled points.
- `node tests/housing.mjs`: 329 existing residential properties still pass.
- `node tests/scenery-streaming.mjs`: 12.98 km of streaming, 21,152 retained tree identity checks; resident chunks remain bounded (maximum 96, limit 121).
- `tools/capture-landmark-models.cjs`: both detail levels render, only one visible, distance levels have fewer triangles while preserving wall silhouettes, no browser errors. Shared geometry count stays constant across the four captures.
- `tools/capture-landmarks.cjs`: captures the actual streamed world, not composited backgrounds. See `artifacts/landmark-game-review.json` and `/review/landmarks.html`.

Visual review corrected crosshatched apartment balcony rails and moved the church sign from the entrance to its forecourt wall. The older `tests/procedural-buildings.mjs` has an unrelated stale assertion equating terrain height with road height under a bridge at z=-56236. The difference remains exactly -5.634 m with landmark planning disabled; this is not a landmark grading regression. The dedicated landmark tests check carriageway preservation on accepted sites.

Captures run in Chromium with software WebGL. Geometry, resource, placement and browser error checks are meaningful; this environment cannot establish real desktop GPU frame rate or prove zero frame-time regression. No claim of performance parity is made.
