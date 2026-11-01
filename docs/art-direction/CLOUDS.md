# Procedural overcast clouds

## Continuous overcast refinement

The latest refinement addresses the patchy, cotton-like appearance of the first
volume. Its ImageGen reference is `artifacts/stratus/reference.png` (original
`exec-0d216945-6e18-47c9-bbf0-b8f8edb734ed.png`), generated and inspected before
the shader changes. It is a concept, not a game capture: broad connected grey
cloud sheets, understated underside detail and soft transitions into the horizon.

The density field now uses rotated, anisotropic coordinates so horizontal banks
are much broader than their vertical structure. Fine billows and cellular erosion
contribute less. At high coverage, a smoothly blended density floor joins isolated
clouds into a sheet. Lower coverage still thins continuously. Gentler self-shadow
attenuation and a narrower scattered-light range preserve cloudy relief without
high-contrast dark pockets and bright rims around every noise cell. These changes
supersede the earlier review's increased intermediate billow detail.

The seeded noise, wind advection, curved shell, gradual horizon haze, triple-buffer
cache and strip scheduling are unchanged. No texture, render pass, shadow map,
dependency or per-frame CPU generation was added. The fixed cloud allocation
remains 3.5 MiB before driver overhead; this is a bounded resource claim, not a
desktop frame-rate benchmark.

`CLOUD_OUTPUT=artifacts/stratus/after node tests/cloud-render.cjs` records shader,
seam, motion, stable-frame, completed-cache and resource checks. Its local contrast
measurement samples the upper sky, separately from the broad horizon gradient;
compare it with the same seed, time and view under `artifacts/stratus/before`.
`CLOUD_OUTPUT=artifacts/stratus STAGE=after node tools/capture-clouds.cjs` records
actual sky, mountain and night gameplay views. `CLOUD_BASELINE_DIR` can point at
saved `sky.js` and `cloud-field.js` sources to make matched before captures.
The generated reference is never sampled by the game renderer.

The previous sky evaluated three layers of direction-space noise on a dome. It
had no integrated thickness or shadowing, so it resembled a blurred painted
surface. The replacement marches a seeded three-dimensional density field,
accumulates extinction and scattered light, and combines it with higher stratus.

## Reference and research

The ImageGen reference was generated and inspected **before** implementation:
`artifacts/clouds/reference.png` (original
`/workspace/generated_images/exec-86ad04b9-2703-4375-9b3c-de614f570654.png`).
It is a concept, not gameplay. Its targets are irregular grey banks, diffuse
light through thin edges, dark soft undersides and a mist-softened horizon.

Primary technical references:

- [Three.js volume cloud example](https://github.com/mrdoob/three.js/blob/r180/examples/webgl_volume_cloud.html): filtered 3D noise and front-to-back volume integration.
- [Three.js Data3DTexture](https://threejs.org/docs/pages/Data3DTexture.html): the existing WebGL2 renderer supports the required volume texture.
- [Guerrilla's cloud presentation](https://www.guerrilla-games.com/read/the-real-time-volumetric-cloudscapes-of-horizon-zero-dawn) and [Nubis](https://www.guerrilla-games.com/read/nubis-authoring-real-time-volumetric-cloudscapes-with-the-decima-engine): noise shaping, cellular erosion, altitude profiles and light attenuation.
- [Takram three-clouds](https://github.com/takram-design-engineering/three-geospatial/blob/main/packages/clouds/README.md): evaluated as a library. Its pmndrs `postprocessing` integration does not drop into this game's Three.js examples composer; adopting it would require a separate rendering migration.

This is a compact, original implementation of those techniques, not a port of
Nubis or Takram. It adds no dependency or downloaded cloud photograph. The
shape field uses periodic quintic value noise plus Worley cellular noise,
not an inaccurately labelled Perlin implementation.

## Rendering and integration

- A worker generates one deterministic 64-cubed RG8 density/erosion texture at
  startup, transfers its buffer and terminates. World streaming creates no new
  cloud textures, workers, geometry or materials.
- The low cloud bank has a soft height profile in a curved shell. A slower,
  higher stratus field remains behind it. A broad coverage field and differently
  scaled billows break up repetition; cellular erosion feathers the edges.
- Thirty-two bounded view samples integrate Beer-Lambert extinction. Two light
  probes estimate self-shadowing. This is an approximation; the clouds do not
  cast new ground shadows or add shadow-map passes.
- A 1024 x 256 directional cache stores transmission, scattered light, height
  contribution and upper-layer coverage. One of sixteen strips is rendered per
  moving frame. Three buffers expose only completed panoramas and interpolate
  them; unfinished strips never appear in the sky.
- The same finished cache serves the main camera, mirrors, PMREM startup bake
  and photographs. A camera turn does not trigger a volume re-render. Runtime
  cost is one small offscreen draw and two filtered panorama reads per sky pixel.
- Density data is 524,288 bytes; three RGBA8 caches total 3,145,728 bytes, or
  **3.5 MiB combined**, excluding driver bookkeeping and the temporary worker
  buffer. There are no depth buffers or mip chains for the cloud cache.
- The normal loading screen covers the initial complete cache render. After
  that, full-cache updates are confined to explicit QA controls. The existing
  single startup reflection bake remains unchanged in frequency.
- Wind advects the field in world space. Stable spatial sub-step offsets soften
  marching contours without animated noise or camera-reprojection trails.
- Fog colour, day/night lighting and lightning remain live uniforms outside the
  cache. The horizon loses cloud contrast continuously with atmospheric path
  length. The terrain mist shader is unchanged.
- Existing grading, bloom and output conversion still apply once. Clouds remain
  below ordinary bloom thresholds; lightning can illuminate their volume.

The cache trades some fine angular detail and subsecond update latency for
bounded cost. It is intended for ground-level driving and photography, not
flying through cloud interiors. At very low frame rates a complete cloud update
takes sixteen frames, while colour and lightning still react immediately.

## Verification

`npm test` includes deterministic seeds, variation, periodic noise seams and
texture-size checks in `tests/cloud-volume.mjs`.

`GAME_URL=http://127.0.0.1:5421 node tests/cloud-render.cjs` runs actual WebGL2:
shader compilation, stationary stability, smooth advection, day/night light,
panorama wrap, completed-buffer transitions, mirror/photo cache reuse and the
fixed four-texture budget. It saves captures and measurements under
`artifacts/clouds/`. Optional `CLOUD_BASELINE=<old sky module>` compares the old
and new sky in the same browser with interleaved synchronized pixel readbacks.

The local comparison at 900 x 600 used SwiftShader, **not a desktop GPU**:
old sky median 75.7 ms / P95 126.8 ms; new cached volume median 52.2 ms /
P95 96.7 ms. These include readback and shared-machine load, so they establish
only a relative software-rendering result, not game frame rate or a universal
performance guarantee.

`tools/capture-clouds.cjs` captures the actual game at a fixed seed, clock and
camera: `before-{sky,mountain,night}.png` versus
`review-{sky,mountain,night}.png`. Earlier `final-*` captures are an intermediate
iteration, not the accepted revision. The review reduced oversized banks,
added intermediate billows, softened excessive underside contrast and reduced
spatial sampling noise. The generated reference is never used as the game sky.
