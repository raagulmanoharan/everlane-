# Soft contact occlusion

The user requested a gentle ambient occlusion pass after reviewing the missing
contact shadows. This supersedes the earlier blanket restriction on AO in the
street-furniture notes; the restriction on a shadow map per street lamp remains.

The ImageGen reference `artifacts/soft-occlusion/reference.png` was generated and
inspected first. It guides subtle grounding beneath a parked car, at masonry
foundations and among plants. It is concept art, not gameplay or an asset used
as a game backdrop.

`SoftOcclusionPass` reconstructs nearby surface normals from the existing scene
depth. The same twelve samples now cover two scales: eight fine-contact taps
over 1.6 m and four environmental taps over 4.8 m. This gives tree groups,
foundations, retaining walls and road edges useful shelter shading alongside
small car/prop contacts. A separate nine-tap, depth-aware filter softens it. Both draws run at half resolution, capped
at 960 by 540 pixels. Two RGBA16F targets use at most 8,294,400 bytes (7.91 MiB).
There is no second geometry or normal pass, scene traversal, CPU readback,
temporal history, per-frame allocation or texture generation.

The filtered result is upsampled with depth weights inside the existing driving
focus and photography shaders. There is no extra full-resolution composite draw.
The pass does not swap the composer's colour buffers, preserving the original
scene depth for motion, light scattering and depth of field. Photo export keeps
the same fixed AO target limit.

Strength is deliberately low. Attenuation is capped at 24%, begins fading at
65 m and reaches zero at 180 m, multiplied by the current fog transmittance. The cabin's closest surfaces and sky are excluded;
bright emissive pixels are protected. The implementation has no car, material
or object-type allowlist: native/instanced trees, alpha-cutout foliage, buildings,
road geometry, terrain and props all participate wherever they write scene depth.
Open flat road does not need blanket darkening; only nearby occluders create AO.
Wider depth derivatives reduce precision noise on distant flat ground.

Fog, exposure, practical lights, colour
grading and the existing car contact shadow are unchanged. This remains a
screen-space approximation: it cannot see hidden objects or separate direct
from indirect illumination exactly, and it does not add headlamp cast shadows.

Verification:

- `tests/postprocessing.mjs`: effect toggles, resolution cap and integration.
- `tests/photography.mjs`: repeated photo entry/export/exit with fixed resources.
- `tests/soft-occlusion.cjs`: real WebGL rendering, measurable contact shading,
  bounded darkening, unchanged sky, original depth in driving and photo modes;
  separate building, instanced trunk, road/kerb and middle-distance cases, with
  open-ground and dense-fog controls.
- `tools/capture-soft-occlusion.cjs`: paired actual game captures at fixed camera,
  weather and time, changing only AO. Software WebGL is used for visual checks;
  its timing is not a desktop GPU frame-rate promise. `AO_WORLD=1` selects
  tree, building and road game captures in `artifacts/world-occlusion/`.

The QA-only `__everwild.occlusion(false/true)` switch renders a comparison without
advancing simulation or changing the camera. No additional player-facing menu
or setting is introduced.
