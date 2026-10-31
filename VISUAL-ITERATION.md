# Screenshot iteration — 29 October 2026

The baseline running build was captured at 1440 × 900. It showed a flat dashboard obscuring the road, poorly placed gauges, rectangular unlit interior pieces and no independent head movement.

1. Replaced the cabin with a continuous contoured mesh, inset analog instruments, animated steering assembly, door cards, vent slats, radio face/knobs and climate controls. Moved the cabin into the vehicle coordinate system so the head can turn independently.
2. Inspected desktop and 844 × 390 touch-browser captures. Reframed the driver's seat and wheel, corrected needle angles, removed redundant overlays and added edge antialiasing.
3. Inspected the next capture. Added CC0 leather normal/roughness textures, corrected recessed vents, extended the lower fascia, adjusted lighting, and improved mirror frames and camera offsets.
4. Inspected the landscape composition. Chose a gently curving starting location, added side-window glass, adjusted masonry and grass texture response, and kept all scenery procedural.
5. Inspected another capture after batching fixed cabin pieces and reducing distant grass work. Mirrors now refresh through initial asset loading. The wheel, gauge needles, buttons and mirror surfaces remain independent scene objects.

Final unedited browser screenshots are in `public/review/`. Earlier captures are retained in `artifacts/`. They are game renders, not concept art.

Validation includes a production build, Node regression covering 1.2 km of procedural collision terrain, and browser checks with real CDP touch events. Tests caught and fixed a sleeping physics body that prevented acceleration, misleading suspension-derived speed, and a brake that selected reverse.

Browser captures use Chromium software WebGL. They validate appearance and input behavior; they do not measure physical iPhone frame rate. Desktop has SSAO and shadows; the mobile preset omits these extra passes. Trees use instanced cutouts, and the original geometric cockpit still has less detail than a scanned commercial game asset. The ambient radio uses Web Audio synthesis, not a live FM stream.
