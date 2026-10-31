# Cinematic driving pass — 31 October 2026

The user's reference guides a restrained olive/green shadow palette, empty landscapes, soft atmospheric distance and subdued highlights. This pass modifies the existing materials and rendering pipeline; it adds no external art asset, dependency, screen-space AO, history buffer or extra full-screen pass.

## Rendering and materials

- Reuse the depth-focus pass for camera-reprojected motion blur. Three taps, maximum 3.2 physical pixels, speed-dependent blend, depth rejection at silhouettes, and a near mask protecting the car/cabin. Reset history after pause, resize, photo mode, recovery or large camera jumps. Photos stay sharp.
- Existing HDR bloom remains. The film pass adds restrained warm highlight halation, edge-weighted chromatic separation below 0.6 physical pixels, fine 24 Hz grain and a slight contrast increase around middle grey. This preserves readable dark driving surfaces rather than crushing every shadow.
- World-anchored stochastic offsets break fixed tile repetition in grass, earth, rock, gravel, asphalt and verges. They use explicit texture gradients for stable mip filtering, and two samples per texture rather than high-count multi-projection blending. Add patchy soil, broad mottling, weathered rock strata and derivative-based relief/roughness. Shared shader wear covers otherwise untextured standard materials; authored foliage, signs and glass keep their existing textures.
- Strengthen the smooth fog bank over 90–210 m. Full tree geometry is requested at 175 m and retained to 195 m, with the 70–100 m visible LOD transition unchanged. Prioritize upcoming tiles and adapt cooperative generation from 2 to at most 5 ms when unfinished terrain approaches visibility. Keep the existing 81-tile reserve and 121-tile cap.

## Interaction and time

- Mouse movement looks around without holding a button; touch retains dragging. Escape pauses/resumes driving, weather and camera input. In photo mode Escape keeps its existing put-down behaviour; another Escape pauses driving.
- Pause clears held controls and resets interpolation/motion history; resuming does not accumulate missed simulation time.
- Hidden tabs pause driving/world audio but leave native radio playback and its independent receiver running. Restore world audio on return. This removes the application's explicit tab-change stop, without claiming control over OS/browser suspension policies.
- Radio readouts show only a virtual FM frequency, station name and genre. Hide source/country/technical status text; retain previous/next and power controls, tuning animation and accessible busy state. The displayed frequencies are stable in-game presets, not claims about terrestrial broadcast frequencies.
- Advance the solar lighting clock at 7× while keeping weather, wind, rain, storms and seasons at their original timing. From a default start, daylight falls below 0.1 at 92.3 seconds. Sunset changes continuously, with maximum daylight change 0.00543 per 100 ms.

## Verification

- `cinematic-clock.mjs`: 92.3-second night onset, smooth sunset, independent weather/season clocks, minimal radio readout.
- `cinematic-shaders.cjs`: actual WebGL2 compilation/rendering of ground, distant terrain, road, verge, paint and plain materials plus the full post pipeline. All 19 shader programs runnable; GL error 0; moving-camera blur active.
- `postprocessing.mjs`, `night-scene.mjs`, `climate-generation.mjs`, `gloomy-weather.mjs`, `photography.mjs`, `world-radio.mjs`: bounded effects, continuous climate, photo optics and radio controller regressions.
- `scenery-streaming.mjs`: 12.98 km, 61,171 persistent tree identity checks, maximum 97 resident tiles against cap 121, new trees generated at least 251.8 m away.
- `cinematic-drive.cjs`: actual bundled game screenshots and direct-mouse, pause, simplified radio, simulated tab visibility, dusk/night and moving-car blur checks. Radio uses original local test audio so this test does not depend on broadcaster availability or claim external stream verification.

Captures use Chromium software WebGL. They validate appearance and errors; they do not establish desktop GPU frame rates. The first visual run caught a GLSL function-order issue, corrected and checked in the isolated material probe before the final game rerun.
