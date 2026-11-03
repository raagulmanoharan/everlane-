# Grass wind motion

The dense ground cover looked like it was shaking because its old phase was
`elapsed * windSpeed`, while `windSpeed` changed with every weather gust. At the
game's large initial elapsed time, even a small speed change could move the grass
through several oscillations. The animation clock itself was already measured
in seconds, separate from the accelerated day/night clock.

## Research and implementation

[NVIDIA GPU Gems 3, Vegetation Procedural Animation and Shading in Crysis](https://developer.nvidia.com/gpugems/gpugems3/part-iii-rendering/chapter-16-vegetation-procedural-animation-and-shading-crysis)
separates broad bending from small detail motion and bounds the deformation to
avoid stretching. We apply that principle to the existing three-cross EZ tufts:
root-anchored circular-arc bending, slight tip flutter, and normals that follow
the deformation. No asset or geometry replacement was needed.

[AMD GPUOpen, Procedural grass rendering](https://gpuopen.com/learn/mesh_shaders/mesh_shaders-procedural_grass_rendering/)
describes position-dependent waves across a meadow, curved blades, and length
preservation. Our WebGL implementation uses an advected world-space field with
27–52 metre gust wavelengths and slower crosswind modulation. This uses the
existing vertex shader; it does not require AMD mesh shaders or another library.

The field uses fixed temporal frequencies. Weather affects bend strength, not
absolute-time phase. Each tuft samples the same field at its world root, so
neighbors move together across chunk boundaries. Instance yaw, slope, height and
nonuniform width are accounted for when converting the wind to local coordinates.
Faster detail motion is limited to 1.8% of strength and weighted toward the tip.

The shared material retains the existing snow compression, wet shading, atlas,
instancing, streaming pool and distance fade. Accent undergrowth already uses
fixed frequencies and has no elapsed-time/weather multiplication defect.

## Verification

`node tests/grass-wind-render.cjs` compiles and runs the production GLSL in
WebGL2 transform feedback, then renders the actual EZ geometry and meadow atlas.
It checks pinned roots, zero-wind stillness, temporal continuity at 60 Hz,
neighbor agreement, normal normalization, length preservation and consistency
across instance rotations and nonuniform scales. Timestamps include game start
and an additional day of elapsed time.

Measured maximum displacement between adjacent 60 Hz samples: 0.002404 m for a
one-metre tuft, versus 0.352057 m from the old wind equation over the tested
weather/time ranges. Roots remained fixed. Neighbor displacement differed by at
most 0.014674 m; centerline length error was below 0.014%.

The isolated render uses 1,800 production tufts: 21,602 triangles including the
ground, two draw calls, two geometries and one texture before and after. Each
tuft remains 12 triangles. The new shader has a modest extra vertex-math cost,
with no per-blade CPU simulation, additional draw calls or textures. Chromium
uses SwiftShader here, so these results do not establish desktop GPU frame rate.

For a motion comparison, first save the pre-change `grass-cover.js` as
`artifacts/grass-wind/grass-cover-before.js` and change its ground-ecology import
to `/src/ground-ecology.js`. Then run:

```
COMPARE=1 FRAMES=192 node tests/grass-wind-render.cjs
```

The browser captures fixed-camera frames at exact 1/24-second simulation
intervals, including changing rainy-weather wind. The comparison shows an
isolated test using game assets; the roadside still is an actual game capture.

`python tests/grass-wind-pixels.py` measured mean adjacent-frame RGB change of
8.538 before and 0.412 after in the grass region; the new motion remains visible
without the previous rapid patch-wide changes. Roadside and forest-floor game
captures reported no shader/runtime errors. The build, all 54 quick checks,
grass-cover placement/recycling and the GPU motion checks passed.

Published comparison: `/review/grass-wind.html`. Videos load only on this review
page and add nothing to the game's startup downloads.
