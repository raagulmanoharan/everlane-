# Distant road markings — 7 November 2026

Status: implemented on `feature/river-of-hills`; no merge or deployment.

## Diagnosis and scope

Fresh native gameplay baseline at `ed989e6273b1b4f3c78973ba950ef25b7bb08a24`.
Main was separately verified as `9c3e639d6a157f8b3a5051f06b19e5a581987283`.
The existing measured River of Hills terrain and selected county release are unchanged.

The bright distant dots were subpixel road markings. They existed in the raw
scene, before bloom, film grain or fog. At the review camera, 10–13 cm paint
strips covered fractions of a pixel: single-sample rasterization either missed
them or produced one full-brightness pixel. Post-process FXAA cannot reconstruct
coverage that was never rendered.

A reversed-depth experiment was evaluated and **rejected**. It improved a
numerical depth-precision fixture but changed the distant road crop by just
0.003 mean RGB levels out of 255. It did not address the demonstrated defect.
None of the renderer, depth-effect, shadow or mirror changes from that trial
are retained. This also preserves the experimental meshlet pipeline's current
depth convention.

## Implementation

- Narrow county/approach strips and highway ribbons carry physical width and
  cross-road direction, including banking and clipped junction faces.
- Their existing paint shader expands raster support by up to 0.75 screen
  pixels (capped at one metre), then integrates painted coverage across the
  pixel. Lines become softly continuous without making the physical paint wider.
- Transparent edge coverage retains depth testing and uses no depth writes.
  Non-line paint, arrows and posts retain full coverage. Clones retain the same
  material recipe. Frustum bounds include the maximum shader expansion.
- Fine paint chips and grain average out once unresolved. Close weathering,
  pavement maps, atmosphere, driving surface, collisions and camera controls
  are preserved. No new texture or visual asset was made; this repairs existing
  assets under the repository's existing wet-highway reference.

Changes: `src/road-marking-geometry.js`, `src/render/road-marking-nodes.js`,
`src/authored-approaches.js`, `src/world.js`, `src/surfaces.js`,
`src/render/paint-surface.js`. Regression coverage lives in
`tests/road-marking-geometry.mjs` and `tools/webgpu/road-marking-fixture.js`.

## Evidence and checks

Native captures use Chromium WebGPU with SwiftShader, not hardware performance
measurements. Camera placement is a QA initial condition, not proof of a
completed continuous journey. Full-size images are actual game pixels; concept
images and generated promotional imagery are not used as after evidence.

The GPU primitive diagnostic samples 20 subpixel camera phases at each of
0.15, 0.35, 0.7, 1.2 and 3 pixels physical line width. Original thin-line energy
varies by one full bright pixel. Filtered variation is respectively 0.0057,
0.0118, 0.0199, 0.0278 and less than 0.000001; average coverage matches the
physical width. The test allows finite raster interpolation precision, with
an explicit maximum variation of 0.04 bright pixels.

Matched 960 × 540 gameplay: 213 draw calls, 1,261,080 triangles, 27 tracked
render targets and 106 textures in both runs. Tracked memory increased from
470,622,863 to 470,695,823 bytes (+72,960), principally line attributes. There
is no new render pass, texture, MSAA or resolution increase in shipping code.
Geometry metadata is generated with the streamed tile, not rebuilt per frame.
These counts are evidence of bounded allocation, not an FPS-parity claim.

Passed: marking geometry/banking/clipping/batching/bounds; pavement ownership;
road material junctions; road-grit resources; mirrors; post-processing;
photography target/framing lifecycle; vehicle controls; River of Hills geometry;
experimental meshlet geometry contracts; native GPU coverage; production build.
The build retains its existing large-chunk/Jolt module notices.

Existing unrelated failure: `tests/road-profile.mjs` reports tyre contact at
lateral x=7.6. Reproduced with this task's source edits removed in an isolated
baseline. The physical road and physics modules are unchanged. This visual
fix does not claim to resolve that pre-existing physics fixture failure.

External radio services were intentionally offline during screenshots; no
streaming-radio availability claim is made. No saves, discovery addresses,
photographs, terrain bake or route geometry were changed.

## Matched actual gameplay

Same native third-person camera, weather, clouds, position and 960 × 540 output.
Final after capture includes the conservative frustum bounds. Both source and
capture tooling remained unchanged during their respective runs.

Before:

![Before — subpixel road markings break into dots](distant-road-markings/before.png)

After:

![After — continuous filtered road markings](distant-road-markings/after.png)

[Higher-resolution after, 1600 × 900](distant-road-markings/after-1600.png) ·
[Night cockpit, 1600 × 900](distant-road-markings/night-cockpit.png)

The higher-resolution frames are additional inspection views, not a matched
before/after resolution comparison. Daytime roadside details and wet material
response remain; the night cockpit retains warm headlamps, visible lane lines,
blue ambient sky and the native mirror. No render validation errors appeared.

Receipts: [before](distant-road-markings/before-capture.json),
[after](distant-road-markings/after-capture.json),
[larger final views](distant-road-markings/final-capture.json),
[GPU coverage diagnostic](distant-road-markings/coverage-gpu.json).

The initial larger-view photo-framing control test passed its input check but
produced a black Playwright page screenshot. That image is rejected as visual
evidence. The capture helper now reads a freshly submitted native photo frame
and checks its pixels, rather than trusting a paused WebGPU swapchain's page
screenshot. This is a QA capture correction, not a change to photography.

The stricter **aperture** check fails on both the candidate and a fresh isolated
baseline whose complete `src` digest exactly matches the original capture:
`9854e33d2ca9fb049dec85763b58aa4daf9015c586b0cf31de32091818265a86`.
The road fix did not introduce that result. The stopped QA photo aperture stays
black despite correct input response and visible optical hardware. Photography's
visual gate therefore remains **open**; its cause and behavior during ordinary
continuous play are not established by this task. The helper now rejects that
false pass. [Candidate receipt](distant-road-markings/photo-road-check.json) ·
[Untouched baseline receipt](distant-road-markings/baseline-photo-check.json).

Road rendering acceptance passes in the matched daytime third-person view and
native night cockpit. The known tyre-contact fixture and stopped photo-capture
failure are separate outstanding QA items, not silently counted as passes.
