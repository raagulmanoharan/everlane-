# Readable overcast daylight

The user's gameplay screenshot showed almost black asphalt and weak car/forest separation beneath a much brighter grey sky. Low hemisphere fill compounded a strong contrast curve, desaturation, cool shadow tint and vignette. The fix adjusts existing lighting and grading; it introduces no new visual assets.

Cloudy daylight now contributes soft hemisphere fill and a more neutral ground bounce. The grade uses gentler contrast around its existing 18% pivot, preserves more surface colour, and reduces the cool shadow bias, grain and vignette. There is no additive black lift or increase in global exposure. These changes fade through dusk and reach the previous settings at full night. Sky/fog colours and density, direct sunlight, bloom and the single ACES output transform retain their existing controls. No extra lights, passes, textures or render targets are allocated.

Validation:

- `node tests/postprocessing.mjs`: finite targets, daylight tonal separation and exact previous night settings.
- `node tests/cinematic-clock.mjs`: day/night transition.
- `node tests/photography.mjs`: camera framing, export and resource reuse.
- `CINEMA_TEST_URL=http://127.0.0.1:5402 node tests/cinematic-shaders.cjs`: desktop shader compilation, with no browser or WebGL errors.
- Old/new environment comparison at day, dusk and night: sky/fog colour, fog density and sun strength agree; full night lighting agrees. For the overcast sample, daytime hemisphere intensity changes from 0.846 to 1.0188 and ground bounce from `#4f554a` to `#6a6d67`.
- Production build succeeds, retaining the existing Jolt `node:module` externalization and large-chunk warnings.
- Both actual-game builds complete chase and cockpit captures without browser errors. Snapshot comparisons confirm identical weather, camera, vehicle position, film time and exposure. Render calls remain 395 in the chase view and 648 in the cockpit. Cockpit review retains shaded interior depth while improving road and vegetation visibility through the glass.

Actual gameplay review uses `/?qa=1&seed=evergreen`, an 800 × 500 viewport and software WebGL2. `tools/capture-overcast-grade.cjs` freezes at the first frame using `__everwild.stop()`, awaits `__everwild.botanyReady()`, sets `__everwild.look(0, -.08)`, then captures `__everwild.view('third-person')` and `__everwild.view('cockpit')`. Run against each production build with `GRADE_TAG=before` or `GRADE_TAG=after` and `GRADE_URL` pointing to the preview server. Both builds use the same camera, weather, vehicle pose and film time. Local captures and snapshots are in `artifacts/grade/`; these demonstrate appearance rather than hardware performance.

In the matched chase view, foreground asphalt texture and verge detail are clearer while the grey sky and distant mist remain subdued. Mean display-luma samples (weighted sRGB bytes, not physical illumination) increased 36.6% on nearby road, 22.8% on the left verge and 12.2% on the car body, versus 2.1% in the sky. Sample rectangles in pixels were respectively `(70,350)-(270,470)`, `(25,190)-(210,235)`, `(340,320)-(445,345)` and `(350,20)-(490,80)`. The small sky change comes from the global grade; scene sky lighting itself is unchanged.
