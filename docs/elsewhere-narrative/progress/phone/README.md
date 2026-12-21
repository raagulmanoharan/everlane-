# West Reach · Driving on a phone

These are earlier tests. See the [current phone experience](../lowcloud/README.md).

Game revisions `a38d392` and `abc0c9d` on `feat/west-reach-homecoming`. These are captures of the running game in Chromium, using touch emulation at 844 × 390 CSS pixels and device pixel ratio 3. The test machine renders in software. Hardware frame rate, battery life and long-session memory still need physical phones.

| Steer and accelerate | Pause and choose a place | Resume in the cockpit |
| --- | --- | --- |
| [![Driving](steer.jpg)](steer.jpg) | [![Map](map.jpg)](map.jpg) | [![View from the seat](seat.jpg)](seat.jpg) |

These three frames show the WebGL 2 Free Drive check before the final county unpacking change. The control state and audio status are in [the recorded actions](webgl.json).

## Verification

- The West Reach branch alias served `abc0c9d` with a [single menu heading](start.jpg). The Vite preview built in 64 seconds. Production remained at `f9e1944`. A clean story session reported 58,634,065 encoded resource bytes by the menu. This is a network sample on the preview. The same-scene comparison below uses a different local server and a Greywater Free Drive start.

- The final abc0c9d tests passed on [local WebGPU](retest-webgpu.json) and [West Reach WebGL 2](retest-webgl.json). The final Greywater opening frame had 687,492 triangles, 280 calls and 225,027,311 tracked bytes. The live journey paused with no held buttons, then resumed in the cockpit at 8.76 km/h with audio running. The Vercel preview toolbar may appear at the right edge of its captures.
- [Free Drive on local WebGPU](free-webgpu.json) and [New Journey on West Reach WebGL 2](journey-webgl.json) passed on a38d392. The second session opened the regular preview in a clean context without a sign-in screen, started New Journey, skipped with the touch button, held Drive and left together, paused on the [partial map](journey-map.jpg), resumed and changed to the cockpit. Both sessions ended with running audio and no held inputs or recorded request, page or console errors. The skip check covers entry and handoff. It does not measure full playback.
- The initial preview revealed a brief double title during the splash fade. The abc0c9d follow-up hides the old lettering as the menu appears and requests the two phone modules alongside county data. The layout fixture checks computed visibility before splash removal.
- All 15 phone checks, 17 narrative checks and 12 exploration checks passed. The device entry, usage analytics and county delivery tests also passed separately. Capture on an overloaded software renderer initially timed out while holding the steering button. The repeatable test now takes optional stills on the menu, pause screen and after the last assertion.
- The game already has **Settings → Show FPS**. Use it during a real drive with the normal HUD enabled. Camera and input checks here do not establish 30 FPS.

## What to try

Turn the phone sideways and choose **New Journey** or **Free Drive**. Since [b8c35c3](../storm/README.md) use the left thumb to slide up for Drive and down for Brake. Slide the right thumb sideways to steer. Lift to return to neutral. Rev and Hold stay separate. The frames above show the earlier buttons. Drag the scenery for a look around. The car button changes view. The menu opens the map. Pausing, losing focus or rotating clears held inputs.

Phones with WebGPU use it first. With no WebGPU, phones need WebGL 2 and a renderable half-float or float colour target. The copy-link page stays available when neither is present. The separate remote controller still pairs with a desktop game.

## First frame on Greywater

The previous entry screen prevented phones from playing. The comparison uses the existing desktop renderer and the phone profile at the same viewport, seed, station, camera, weather and Free Drive home screen. Both used Chromium WebGPU with SwiftShader and the same local Vite game build harness. The figures below come from the renderer and browser before the final change to batch decoding. [Measurements and scope](measurements.json).

| Work | Desktop profile | Phone profile | Reduction |
| --- | ---: | ---: | ---: |
| Submitted triangles | 2,260,272 | 687,492 | 69.6% |
| Draw calls | 629 | 280 | 55.5% |
| Three.js tracked bytes | 678,167,779 | 224,755,951 | 66.9% |
| Estimated full-size post targets, bytes | 26,661,960 | 6,960,128 | 73.9% |
| Encoded resource bodies before the menu, bytes | 105,707,550 | 68,454,279 | 35.2% |

The local server delivered uncompressed JavaScript and the release county files. A warm browser cache, server compression and the chosen drive affect network cost. A single cold software run reached the menu in 85.6 and 51.6 seconds respectively. Scheduling varied substantially. These times cannot predict startup on an actual phone. The graphics counter excludes CPU-side and driver memory.

- The same 52 materials now have smaller phone levels, 41,965,539 → 4,689,012 bytes. A missing level falls back to the original. Repack with `node tools/assets/phone-mips.cjs` using Sharp 0.35.5.
- The rendering budget starts at a maximum 460,800 scene pixels, reduces detail under sustained pressure, then reduces pixels. Target frame cost is 33.3 ms. Secondary reflections update less often. Scene fog, wet roads, cloud movement and contact shadows remain. Dynamic sun shadows, screen-space reflections, volumetric post fog, bloom and desktop lens effects are omitted. Photo capture is capped at a 1,440 px long edge.
- Both vegetation profiles had the same 918 Greywater roots. Phone startup constructed 182 native tree meshes instead of 542. The foreground uses one cheaper tree tier and the existing distant canopy. Reserved mesh pages fell from 270.4 to 47.5 MiB in the geometry test. Grass instance capacity per sampled tile fell from 273,600 to 147,136 bytes.
- The full road graph, vehicle, Jolt simulation and exploration saves are shared. Roads and pavement decode in parallel, two parts per stream on phones. The test compared every assembled byte with the original release. Both final buffers still occupy about 99 MiB. The bounded batch reduces temporary copies. It does not reduce the county download.

## Reproduce

Run from the game root with Chromium and Playwright available. Use separate fresh browser contexts. The two driving tests use Chromium touch events and the normal game loop.

```sh
npm run build:game
node tools/run-checks.mjs phone
GAME_DIST=dist-game node tests/mobile-entry.cjs
GAME_DIST=dist-game node tests/usage-analytics-browser.cjs
PHONE_SHOTS=1 node tests/phone-driving.cjs
PHONE_SHOTS=1 node tests/phone-driving.cjs --gl --journey
node tools/run-checks.mjs narrative
node tools/run-checks.mjs exploration
```

The entry test stubs the main module to isolate capability checks. The driving tests load the real county and simulation. The optional cockpit screenshot stops the QA frame loop only after the control assertions. The preview test takes a private URL from standard input with `--remote`.

## Still to measure

PERF09 and QA04 stay open. Use physical iOS Safari and Android Chrome for cold starts, returning saves, memory pressure, background and resume, sound permissions, opening playback and skip, menu reach around notches, a wet urban drive and a sustained coastal run. Record actual frame intervals and thermal behaviour after warm-up, including the low end. Check camera and shutter controls on each device.
