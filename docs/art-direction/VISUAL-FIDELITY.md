# Desktop visual fidelity pass

This records the initial pass. The subsequent
[browser realism revision](BROWSER-REALISM.md) replaces the highway maps and
lighting probe and implements bounded road-only screen-space reflections.

Preserve the existing driving camera, physics, world seed and road geometry. The
user's wet-highway reference and `artifacts/visual-fidelity/reference.png` guide
the materials. The latter is ImageGen concept art, created before implementation
(original `exec-0f217a89-1a30-4178-a9af-94dc0523b665.png`), not gameplay evidence.

## Inspection and implementation order

1. **Road:** existing stochastic albedo lacks a dedicated aggregate normal and
   roughness map; patch coverage is extremely sparse. Reuse the shared pavement
   maps, make dampness/depressions coherent in world metres, soften normals only
   inside pooled water, and give painted lines the same weather response.
2. **Lighting/vehicle:** retain the one-time 256px sky PMREM, bounded physical
   lights, shadow atlas and contact AO. Add a weathered paint clearcoat to the
   existing sedan, retain its atlas, and calibrate overcast ambient/specular energy.
3. **Post:** switch the single output transform to AgX. Reduce grain, fringe,
   halation and vignette, retaining a restrained highlight-only bloom and FXAA.
4. **Weather/vegetation:** move rain streak motion off the CPU; stable world-space
   particles and water-normal ripples share weather time. Fill roadside woodland
   gaps through the existing instanced undergrowth, preserving fields/clearances.
5. **Atmosphere/reflections:** preserve the shared, continuous height volume and
   the existing cloud cache. Assess selective reflections against draw-call,
   screen-edge and depth artifacts before enabling them; PMREM remains fallback.
6. **Review:** capture matched wet, dry and night third-person scenes; inspect
   actual browser pixels, check shader errors and resource counts, then iterate.

## Performance constraints

Target 1080p/60 FPS on a capable desktop. No additional scene renders, per-frame
PMREM bake, shadow maps or per-chunk material maps. Existing instancing, streamed
chunk scheduling and LOD coverage remain authoritative. Software-rendered browser
timings are not evidence of desktop GPU FPS. Hardware profiling remains required.

## Implementation

- Main highway and flyover asphalt share the existing pavement normal/roughness
  textures; stochastic albedo retains the original cracks. Two additional map
  samples reuse resident textures. Noise in world metres controls shallow water
  independently of the aggregate. Filled depressions flatten normals gradually;
  exposed stone stays rough. Wetness and snow remain continuous shared uniforms.
- Painted lines use the same depression field, derivative-filtered wear, and wet
  roughness. Tiny animated ripple normals are restricted to rain-filled puddles.
- Original vehicle atlas, normal maps, metal/rough maps and mesh proportions are
  retained. The physical paint coat excludes dark rubber, exposed metal and dirty
  sills. Window tint is neutralized; existing glass refraction and wipers remain.
- AgX is the single display tone mapper. Sky PMREM and hemisphere fill are
  calibrated together. Exposure is fixed at the output; the weather grade no
  longer multiplies a separate changing exposure. Headlamp source positions,
  physical inverse-square falloff, contact AO and sun-shadow budgets are retained.
- Film grain, fringe, halation, lens dirt, motion blur and vignette are reduced.
  Gameplay stays sharp; depth of field remains confined to photography mode.
- Rain uses 2,400 GPU-animated line segments with static position/motion buffers,
  seeded length/opacity/speed, soft volume edges and a cabin exclusion. World-space
  wrapping prevents drops from following the car. Wind is integrated, so changes
  in velocity cannot teleport the field. Snow retains its independent slow field;
  seasonal transitions continue to blend both rather than swap buffers.
- Twenty-four bounded roadside placement candidates per chunk fill woodland
  gaps using existing instanced shrub/grass forms. Chunk ownership and all road,
  water, building, sign and access exclusions are preserved. Leaf tint variation
  is tied to the existing tree seed, with less self-illumination.

## Reflection and atmosphere decisions

The existing 256px PMREM is a one-time sky convolution, not a per-frame cube
capture. It supplies angle- and roughness-dependent reflections; native lights
provide local specular response. Screen-space reflections are **not enabled**:
there is no admitted normal/material G-buffer, and an unmasked depth-only trace
would incorrectly reflect car roofs, walls and foliage. A selective SSR pass needs
dedicated GPU profiling and edge/disocclusion review before adding that cost.

The existing shared cloud/height-fog volume is retained, including continuous
near-to-far integration, six-light budget, depth-aware filtering and analytical
mirror fallback. No new fog planes, competing haze layers, temporal history,
full-scene reflection renders or WebGPU dependency are added. Existing adaptive
pixel ratio and capped AO/fog/bloom targets remain active.

## Screenshot-driven corrections

The first real capture showed too much shadow lift after switching to AgX, plus
overly broad pale puddles. The second pass lowered exposure, added finer
depression noise, retained more aggregate in water normals and reduced coat
energy. Final sky fill is lower to preserve tree/ground contrast alongside the
existing PMREM, without removing the soft mist. Generated artwork is never used
as evidence of the implemented result.

Commands:

```sh
npm test
node tests/night-scene.mjs
node tests/fidelity-render.cjs
GAME_URL=http://127.0.0.1:5441 STAGE=after FULL_HD=1 PROFILE=1 node tools/capture-visual-fidelity.cjs
```

The browser checks require the local Vite/preview server and installed Chromium
and Playwright. Captures and raw reports live in `artifacts/visual-fidelity/`.
The reported software GPU timings are diagnostic, not a 60 FPS claim. This pass
adds no new scene draw or texture allocation in the matched opening scene.

Final capture results, review limitations and measured workload are recorded in
[the verification report](../qa/VISUAL-FIDELITY.md).
