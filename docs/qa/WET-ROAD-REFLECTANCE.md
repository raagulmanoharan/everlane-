# Wet road: pale puddle correction — 12 November 2026

The open-sky HDR probe was washing out wet asphalt through both the substrate
specular lobe and the clearcoat. A native WebGPU isolation render reproduces the
pale patches without fog or screen-space reflections; removing environment
illumination removes them. This identifies the material/probe contribution,
not a white puddle texture or an SSR blending failure.

The correction restrains the wet substrate's specular intensity and reduces the
second clearcoat lobe. Dry material response, asphalt albedo, the puddle field,
normal/roughness maps, rain ripples, local SSR, exposure and fog are retained.
This is a calibrated approximation for an unoccluded global probe, not a new
local reflection probe or physically traced reflection system.

## Actual gameplay

Native cockpit, same Mere City pose and nonwinter weather. These 320×240 captures
come from the complete game on software WebGPU. The before capture is the saved
fog-fix baseline from earlier on 12 November; the after is freshly captured.

| Before | After |
| --- | --- |
| ![Gameplay before](wet-road-reflectance/gameplay-before.png) | ![Gameplay after](wet-road-reflectance/gameplay-after.png) |

The fixed initial spawn is a QA placement. Only three ordinary keyboard driving
frames followed it; this is a rendering smoke test, **not a completed journey**.
No GPU errors, local asset failures or recovery occurred. External services were
deliberately blocked by the local harness and were not assessed.

## Material isolation — diagnostic, not gameplay

Same production road shader and textures on a test strip; 640×360. The baseline
uses frozen f6e03b4 source. Both changed road modules were verified byte-identical
to the current task's 9b9d144 baseline.

| Before | After |
| --- | --- |
| ![Diagnostic before](wet-road-reflectance/material-before.png) | ![Diagnostic after](wet-road-reflectance/material-after.png) |

The 34,298-pixel pooled-water sample averages 53.31 → 36.80 in display-encoded
RGB (31% lower); this is an image comparison, not a physical luminance measure.
Dry output, underlying albedo and pooled-water mask are byte-identical. The
night diagnostic retains headlight response: 39,562 pixels brighten by more
than 3/255 relative to the same scene with the headlamp off.

![Night material diagnostic](wet-road-reflectance/material-night.png)

## Validation and cost

- Pass: `road-grit-materials`, `wet-reflections`, `road-material-junctions`,
  `postprocessing`, native material gate and full-game WebGPU smoke.
- Pass: `VITE_MEGASCANS_ASSET_BASE= npm run build`. Existing Jolt externalization
  and large-bundle warnings remain.
- Matched initial scene: 879 draw calls, 206 textures, 26 render targets,
  588 geometries and 186 programs before and after. No new pass, texture,
  geometry or per-frame CPU task. The shader adds a live scalar interpolation.
- Weather changes preserve the material program key; cloned branch-road
  materials retain the same weather binding.
- SwiftShader only: no MacBook FPS measurement or hardware parity claim.

Reproduce the material captures with `GATE_FIXTURE=wet-road-fixture.js
GATE_ONLY=diagnostic CAPTURE_OUTPUT=artifacts/wet-road-check node
tools/webgpu/material-smoke.cjs`. Use `GATE_SOURCE_BASELINE_ROOT` and
`GATE_SOURCE_BASELINE_REF` for a frozen source comparison.

Sources, measurements and checks: [evidence.json](wet-road-reflectance/evidence.json).
No new visual assets were created; the test strip is diagnostic geometry using
the game's existing textures. Saved on the performance feature branch; not
merged or deployed as part of this correction.
