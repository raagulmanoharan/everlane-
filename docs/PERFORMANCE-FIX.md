# Driving performance and chase-camera fix

The dense scenery pass submitted every tree in its global instance batches, including trees outside the camera. It also rendered at up to 1.5 device pixels per CSS pixel, rebuilt the sky environment periodically, and synchronously regenerated high-resolution ground meshes. The chase camera smoothed its world position while aiming at an unsmoothed fixed-step physics pose.

Trees now use bounded spatial instance batches with wind-padded bounds. Three.js performs normal frustum culling for each main and mirror camera. Tree placement and season shaders are preserved. Mobile uses the existing lighter 3D tree geometry at all visible distances, avoiding overlapping near/middle draws and reducing draw calls; desktop retains the near geometry. Near terrain and the physical height mesh use a 4 m grid; village curbs and roadside collision faces retain their exact shared geometry. Ground creation has a 3 ms soft budget between chunks. The initial scene still preloads its full surrounding reserve.

The mobile path starts at a pixel ratio of 1 rather than 1.5 and uses FXAA. Resolution slowly adapts down to 0.7 under sustained load and recovers with a longer hysteresis window. Desktop starts at 1.25. Periodic sky-PMREM regeneration is replaced by a weather-change threshold.

A pose buffer interpolates the last two 60 Hz physics states for the body, wheel suspension, steering and rotation. The chase camera follows translation with the rendered car, damping its mount height, heading and relative orbit. Suspension bounce is isolated from the camera-height offset filter. Obstruction recovery keeps its shortened boom history. Reset clears pose history.

Evidence:
- tests/render-motion.mjs: continuous body/wheel motion at 120 Hz, stable screen-space chase composition, reset and resolution hysteresis.
- tests/driving-cameras.mjs: cockpit restoration, follow, terrain clearance and building occlusion.
- tests/performance-cpu.mjs: local baseline comparison. Baseline snapshot is in artifacts/perf-baseline-src; the benchmark requires that local evidence directory. Median terrain mesh generation was 7.14 ms before and 2.81 ms after in this execution environment.
- tests/performance-browser.cjs: same seeded opening, before/after submitted geometry and render-call counts, real driving across a streaming boundary, identity-preserving look-around, third-person and cockpit captures.
- Existing physics, pavement, scenery continuity and postprocessing regressions pass.

Browser captures and comparative measurements use software WebGL. They do not establish physical-phone frame rates. Current screenshots are public/review/performance-driving.jpg and performance-cockpit.jpg.

The mobile comparison reduced submitted triangles from 5,365,072 to 2,340,803 (56.4%) and the initial rendering pixel count by 55.6%. Draw calls increase with spatial batching (180 to 248), a measured tradeoff. The three software render timings are too sparse for an FPS claim; raw samples remain in artifacts/performance-browser.json.
