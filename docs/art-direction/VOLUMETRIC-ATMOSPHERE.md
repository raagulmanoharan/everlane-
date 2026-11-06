# Shared volumetric cloud and fog lighting

**Historical WebGL2 implementation record.** The current `feature/webgpu-full-port`
candidate has native TSL fog, clouds and post-processing. The subsequent
[XZFog adaptation](../plans/webgpu-port/XZFOG-REVIEW.md) adds player-centred
horizontal visibility while retaining the bounded moving volume. The tests and
captures below describe the earlier renderer; they are not fresh native evidence.

The user's chosen reference is Three.js' [volumetric lighting example](https://threejs.org/examples/webgpu_volume_lighting.html).
The implementation adapts its advected, multiplicative 3D noise, Beer attenuation,
ray-sampled lighting, scene-depth clipping and reduced-resolution rendering to
the existing **WebGL2** game. It does **not** switch the game to WebGPURenderer or
claim to instantiate VolumeNodeMaterial: doing that would require replacing the
terrain, foliage, mirrors and postprocessing shader pipeline as well.

Sources inspected:

- [Example source](https://github.com/mrdoob/three.js/blob/dev/examples/webgpu_volume_lighting.html)
- [VolumeNodeMaterial](https://github.com/mrdoob/three.js/blob/dev/src/materials/nodes/VolumeNodeMaterial.js)
- [VolumetricLightingModel](https://github.com/mrdoob/three.js/blob/dev/src/nodes/functions/VolumetricLightingModel.js)
- Three.js MIT notice: `public/licenses/Three-LICENSE.txt`.

The generated lighting concept is `artifacts/volumetric-atmosphere/reference.png`
(ImageGen original `exec-ad2f91d2-8ca5-4984-b5b7-c9fb2f9ca81b.png`). It was generated
and inspected before implementation. The concept is **not gameplay**. The target
is a neutral, continuous veil near the car, drifting valley banks, darker mountain
silhouettes, warm practical light and broad connected cloud relief.

## Rendering

`volume-medium.js` shares the noise/scattering functions between `cloud-field.js`
and `volumetric-fog.js`. The existing seeded 64³ RG density/erosion texture is
generated once in a worker and now serves both media. No particles, runtime
texture regeneration or new per-chunk light allocations are introduced.

Clouds continue to render into three fixed 1024×256 directional caches, with 32
ray steps and two cloud-shadow samples. Only one of sixteen strips is updated per
driving frame; incomplete strips remain hidden and completed caches crossfade.
The density now uses the chosen example's three advected octaves. Cloud shape,
height profile and optical shadowing remain separate, preserving large stratus
forms without high-contrast cellular mottling. Mirrors and photos reuse the cache.

Ground air uses 24 quadratically spaced ray intervals at one quarter of each
screen dimension, capped at 480×270. Extinction begins at the camera and ends at
the first depth-writing surface. There is no 12–75 metre clear-radius gate.
Density varies with world-space noise and height, with a smooth local-weather
taper into the existing kilometre-scale aerial perspective. The volume has two
RGBA16F targets (integration and depth-aware smoothing): at most 2,073,600 bytes, plus the already shared 524,288-byte noise
texture. Photo export retains the same cap.

Up to six existing point/spot lights contribute their actual positions, colours,
intensities, range and spot aperture. Diffuse bounce proxies are excluded. The
existing sun shadow map is reused; no additional shadow renders are created.
Headlamp scattering moves into this density integration. The lighthouse's narrow
beam retains its bounded cone-intersection integration, then receives atmospheric
attenuation. This is a single-scattering approximation, not path tracing.

A 3×3 depth-aware filter removes sample patterns at quarter resolution.
The result is reconstructed in the existing full-resolution
driving/photo optics pass. Depth-aware weights prevent foreground/background
halos. Thin geometry that misses every coarse sample uses a continuous analytical
integral at its own depth rather than becoming an unfogged black outline.

The old near-distance gates and stacked local fog terms are removed. During the
main scene pass, surface shaders retain only distant aerial perspective; the local
volume is applied once. Mirror/direct renders use the inexpensive continuous
analytical fallback. A `finally` block restores that mode even if rendering fails.

## Verification and limitations

- `tests/volumetric-fog.mjs`: extinction continuity, interval subdivision,
  resolution bounds, scene-depth preservation and texture ownership/disposal.
- `tests/volumetric-render.cjs`: actual WebGL2 compilation, lamp contribution,
  parked fog motion, foreground clipping, stable resource counts, photography.
- `tests/cloud-render.cjs`: actual cloud shaders, smooth motion, deterministic
  seed/time output, seamless panorama wrap and cache reuse.
- Existing postprocessing and photography checks cover pass order, target reuse,
  optical controls and effect toggling with the new depth consumer.

Raw verification and gameplay captures live under
`artifacts/volumetric-atmosphere/`. Browser rendering here uses SwiftShader:
shader correctness and resource bounds are verified, **desktop GPU frame time
is not established by these captures**. Volumetric scattering adds GPU work.
It does not fix unrelated procedural mesh-generation stalls.

Deliberate limits: local lights without an existing shadow map can still scatter
through occluders along their light path (view rays remain depth clipped); no
per-lamp shadow maps are added. Mirrors use approximate ground mist. Low fog uses
the nearby terrain elevation as its height reference rather than allocating a
second streamed terrain volume. The weather remains procedural and seeded.

The final compact verification record is
`docs/qa/volumetric-atmosphere-verification.json`. All 49 quick checks and the
cloud/fog WebGL probes passed, as did the production build. Final gameplay
captures `after-drive.png` and `after-cockpit.png` were inspected after correcting
the headlamp phase direction and adding depth-aware smoothing. The fog resource
count stayed fixed at 15 geometries and 23 textures in the isolated scene; this
is a resource-stability check, not the entire game's asset budget.
