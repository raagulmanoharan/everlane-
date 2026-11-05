# Lighthouse, water and vegetation — isolated WebGPU study

This is an actual browser-rendered extension of the r187 prototype, not a generated illustration and not a production migration. Open the prototype with `?scene=coast`. The earlier Mere City scene remains its default entry.

## Scope and provenance

The lighthouse, keeper's house, pile-supported pier, quay, original roads, original tree placements and terrain come from the frozen `keeper_pier` site in the pilot-design-r2 candidate atlas. Its world address remains x=82.74539621877682, y=25.230565502937054, z=-1944, yaw=-π/2. Additional coastal planting is confined to this experimental scene; it does not alter the production world or saved discoveries.

`concept-only.png` is the ImageGen composition reference created before this work. Every image in `evidence/` is a real WebGPU canvas capture. These are diagnostic viewpoints, not native driving cameras or proof of a complete vehicle journey.

## Implementation

- Three.js 0.187.0 `WaterMesh` with a half-resolution planar reflection of the actual scene, layered moving ripple normals and the original water level. This is flat reflective water, not a fluid simulation or geometric surf.
- Shared EZ Tree geometry and leaf textures, curved grass blades, dimensional ferns and shrubs. Seeded placement and coherent vertex wind; soil and road clearance checks.
- Existing lighthouse geometry with PBR material conversion, overcast environment reflections, warm practical lights and a rotating beacon.
- Half-resolution SSGI, quarter-resolution volumetric mist, restrained bloom, SMAA and AgX. The experiment retains the original root Three.js 0.180.0 dependency.

## Visual iteration

The first actual frames (`evidence/iteration-1/`) showed bare soil, isolated fern clumps, nearly mirror-smooth water and an overbright sky. The second pass increased close groundcover, corrected normalized packed tree normals, added a bounded coastal tree stand and strengthened the water normals. Its trees obscured the lighthouse, so the final placement moves the stand to the western shoreline and preserves the view toward the tower. A procedural cloud-dome trial was rejected after inspection because its blurred noise looked less natural than the admitted overcast HDR. The final pass also lowers foreground shrub height, raises the shoreline diagnostic camera, adds three framing pines where clear of roads/water, and uses eight-blade grass beyond the close inspection area instead of twenty blades everywhere.

## Remaining limits

This does not yet reach the photorealism of the generated concept. The inherited lighthouse silhouette remains simple; distant terrain and sky need more structure, and the foliage still exposes its game geometry at close range. The beacon is a real spotlight, but visible atmospheric scattering depends on camera, mist density and beam direction. It is not painted into the captures.

Planar water reflections draw the scene again. Instancing limits draw calls, but increased foliage still increases triangles and alpha overdraw. This environment uses Google SwiftShader software WebGPU; no desktop hardware FPS or whole-game performance parity is claimed. The full game's driving, radio, photos, controller and streaming were not revalidated by these static scene captures.

Validation results and final capture/resource counts are recorded below after the built artifact check.

## Final validation

- Isolated production build passed (Vite's existing large-chunk and Jolt node-module externalization warnings remain). Twenty-one admitted original asset files were packaged; no production source/dependency changes.
- Existing court data/material validation and new frozen lighthouse/terrain validation passed. The new snapshot contains 579 road polygons, 663 source tree records and 60,826 terrain samples.
- Five 1280×720 captures from the built artifact were inspected: shore, vegetation, pier, water and dusk. Zero page errors, GPU errors or failed scene asset requests. The unused favicon 404 is excluded.
- 185 tree instances across 12 prototype buckets; 39622 grass tufts, 3421 ferns and 665 shrubs.
- Renderer reports 148–160 draw calls and 7,520,618–14,204,158 triangles across all passes. This includes reflected/shadow geometry and is not the number of unique triangles. Foliage is still expensive; this is a fidelity experiment, not a verified production budget.
- Reported renderer allocation: 329.9 MiB. Three repeated camera/animation renders showed 0 bytes growth in that counter. This short check is not a long-running leak or streaming test.
- Adapter: Google SwiftShader, fallback=true. Hardware FPS and full-game behaviour remain unverified.

Full machine-readable evidence: `evidence/capture.json`, `validation-summary.json`, `data-validation.json`, `shared-validation.json` and `source-hashes.json`.
