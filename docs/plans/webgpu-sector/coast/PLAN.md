# Lighthouse / water / vegetation WebGPU study

Continue the isolated r187 experiment on `feature/webgpu-mere-court`; no merge or deployment. Preserve the previous court and its evidence.

1. Export the existing `keeper_pier` address, roads, terrain, shoreline/island contract and seeded tree placements from the same candidate atlas. Keep the authored lighthouse, keeper house, pile-supported pier and revetment.
2. Generate a concept before new visual work; use it for composition/material targets only. Actual evidence must come from the running renderer.
3. Use the official r187 **WaterMesh** (native TSL planar reflection, bounded half-resolution target), an animated ripple normal field, restrained colour and shore contact. Do not fake the lighthouse reflection with painted scenery.
4. Reuse EZ Tree v2 near/far geometry, dark varied crowns, root-weighted wind, soil-only grass and curved ferns. Use shared instanced prototypes and fixed placement counts. Preserve road, quay and pier clearances; no plants floating in water.
5. Reuse exact lighthouse geometry with weathered PBR concrete and tide stains. Warm practicals, a moving beacon and cool overcast light; softly taper the mist and preserve the hills.
6. Capture shoreline vegetation, the complete lighthouse across water, a closer pier/water view and dusk. Inspect actual frames, correct clipping/flat water/foliage artifacts, and report resource counts and limitations. Historical baseline is clearly labelled; diagnostic views are not claimed as complete native driving journeys.
7. Build and validate the isolated entry, verify finite terrain and frozen address, run repeated-render checks and commit/push the branch only. Software WebGPU does not establish desktop GPU FPS.

Concept: `concept-only.png`, ImageGen `exec-b4033d2a-9814-45a1-953d-5ce44d4bcc6a.png`, generated from the historical `keeper-photo-day.jpg` before visual work. The concept is not an implementation screenshot.
