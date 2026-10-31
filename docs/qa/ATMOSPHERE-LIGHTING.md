# Layered haze and practical surface lighting

The user’s smoggy mountain-highway photograph is the target for this correction: dark wooded shoulders, blue-grey mist between ridges, a darker foreground and readable pools of warm light. This revises existing terrain, canopy, sky and fixtures; it introduces no new visual assets. Actual fixed-camera captures and effect comparisons are in `/review/atmosphere.html`.

## Why the image was washed out

The global fog shader applied the 140–250 m streaming veil to every material, including the permanently resident mountain meshes and distant forest reserve. With the old ordinary density near 0.017, horizontal geometry at 250 m had optical depth about 7.85: over 99.9% of its colour became the same pale fog. The post-processing pipeline was enabled, but could not recover contrast already removed from its input.

`atmosphere.js` now shares one cool fog-colour model while distinguishing the visibility requirements of streamed detail and persistent landscape. Nearby extinction is lower. The 250 m veil remains for buildings and local props. Ground, the existing two mountain LOD meshes and the distant canopy instead use bounded local mist plus longer-range extinction. Low valleys hold more mist; elevated wooded slopes retain dark silhouettes, and remoter ranges cool and fade. The near tree/impostor transition keeps the local profile before gradually joining the landscape haze. No additional trees or terrain buffers are generated.

The overcast palette is darker. Clouds still sample a curved 3D noise field; screenshot review led to broader, quieter shapes after the first revision looked too blotchy. Linear HDR grading has a slightly stronger mid-grey contrast curve and cool shadows. The order stays scene → depth focus/motion/scatter → bloom → grade → ACES/sRGB → FXAA → fine film. AO remains disabled. The effects comparison preserves output conversion and the exact camera.

## Why lights appeared as dots

Several billboard, town, campus and canopy fixtures only had an emissive material or halo. They were not registered with the lighting pool. Residential lamps also switched off whenever the daylight scalar exceeded 0.42, even under heavy overcast. The old surface intensity was weak at the actual pole heights.

All those existing fixtures now provide positions and receiving targets to the same four practical spotlights. Two existing frontage lights remain separate: six total, unchanged from before. A shared photocell response controls residential lenses and surface lights, including subdued illumination during gloomy daytime. Street lights reach pavement and nearby vegetation; floodlights point down the actual printed face, including rotated authored billboards. Existing porch and canopy fixtures light their entrances and floors. Sources retain their slots with distance hysteresis, fade before reassignment, and release when their chunks leave. There are no new shadow maps, reflection probes, render targets or per-fixture dynamic-light objects. These unshadowed pools are an approximation; they do not supply contact shadows or full global illumination.

## Validation

- Fixed-camera real gameplay captures compare old/new atmosphere, post-processing enabled/disabled, and surface lights enabled/disabled at the billboard, terminal and residential street.
- `tests/practical-lighting.mjs` checks rotated fixture coordinates/targets, overcast activation, illumination strength, six-light allocation, chunk eviction and disposal.
- Existing post-processing, night-scene, street-lamp placement, fog-town fixture, liminal geometry, authored-geometry, world-boundary and clock checks pass. The accelerated night transition remains about 92 seconds.
- Production build succeeds. Source changes add no dependencies or new art assets. The capture report records renderer resources and shader/browser errors.
- Chromium software WebGL2 checks correctness and resource bounds; these runs do not establish real desktop GPU frame rate.

Final review: ten gameplay comparisons have no browser errors; the shader probe compiles 19 programs with GL error 0. The terrain remains two meshes / 82,690 vertices and the capture run peaks at 81 resident chunks. Pixel comparisons confirm surface illumination on the billboard, terminal floor and residential pavement. The first street-light intensity washed out the pavement, so it was reduced; the final ground sample has no clipped pixels. Measurements are saved in `atmosphere-verification.json`.
