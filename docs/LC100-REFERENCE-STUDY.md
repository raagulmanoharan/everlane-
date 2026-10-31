# LC100 reference study

Reference: https://github.com/animagix77/lc100sale
Inspected revision: d650223ad34b15d7cb5898a35de6cd0c3a04727b

The public repository includes the driving game under `drive/source`. GitHub reports no project license and the inspected tree contains dependency licenses, not a general license for the game's source or models. No source, models or textures were copied into Everwild. The changes below are independent implementations of general rendering and procedural-placement techniques.

## Findings

- `environment-lighting.mjs`: startup-convolved sky lighting; a single probe on the lower tier and two precomputed probes blended with TSL on the WebGPU tier. This avoids rebuilding reflection convolution during normal driving.
- `scene-warmup.mjs`: prepares material pipelines during loading, including temporarily inactive instances and shadow passes, and restores scene state afterwards.
- `stream-lookahead.mjs`: prioritizes the nearby physical neighbourhood, then the predicted direction of travel. Everwild already prepares an offscreen reserve with directional priorities; full velocity-based lookahead is a possible refinement.
- `terrain.mjs` and `expedition.mjs`: combines spatial biome weights, graded trails, shared render/collision height and terrain deformation. The main mountain route is an authored sequence of landmarks, including specific river crossings and switchbacks. It is not a general infinite route-search algorithm.
- `ground-materials.mjs`: photographed terrain surfaces, rotated texture samples, height-driven blending, triplanar stone and derivative-based detail filtering. Everwild already has world-anchored mixed ground textures and cliff projection; derivative filtering and smoother cliff projection merit a separate measured shader pass.
- `rock-formations.mjs`: interlocking fractured solids with buried foundations. This suggests varying morphology and grouping, rather than repeating one rounded stone everywhere.
- `physics.mjs`: Rapier raycast vehicle, per-wheel terrain/contact response, drivetrain, handbrake grip transitions and suspension limits. It also uses a 120 Hz simulation and deformation systems. Everwild retains its tested 60 Hz Rapier vehicle; importing the whole off-road simulation would add unnecessary work and change handling.
- `contact-shading.mjs`: screen-space AO and denoising. This is not enabled in Everwild, respecting the existing decision to avoid AO artefacts and mobile cost.

## Applied in this pass

1. Sky reflections are convolved once at startup. Daylight and weather vary reflection intensity without runtime cube captures or PMREM allocation. This removes a known source of weather-transition work, but a single probe cannot reproduce the other project's high-tier blend of clear and overcast reflections.
2. Four shared faceted rock shapes replace the single rounded template. Each chunk selects a seeded shape, and each stone keeps its own scale, rotation and tint. Placement gathers stones into small seeded groups. The number of candidate placements and one instanced draw per occupied rock chunk remain bounded as before. Existing road/building/water exclusions remain active.

These are targeted changes, not a wholesale adoption of its engine. No mobile FPS improvement is claimed without measurement on a physical phone.
