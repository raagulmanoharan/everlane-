# West Reach · Phone image stability

[Compare the two drives](comparison.mp4) · [Previous frame](before.png) · [Updated frame](after.png) · [Measurements](score.json)

The upper view is the previous West Reach preview at `6defbe6`. The lower view is `f6bdb1d`. Both use the same road, rain, camera and touch profile. The clip plays the first 32 acceleration frames twice at 12 fps to expose edge movement. Simulation advanced at 60 steps per second. The two PNGs preserve the native framebuffer.

### Previous

![Rainy opening road on the previous West Reach preview](before.png)

### Updated

![The same frame after the mobile rendering changes](after.png)

## What changed

- A moving camera used to sharpen small sampling errors on wet gravel, foliage and the rear glass. The phone now projects the current surface into the last frame using scene depth. A five-sample neighbourhood limits how far the previous colour can influence an edge. Large movement, sharp colour changes, disoccluded edges and isolated tree stipples receive less history. Only the last unfiltered frame survives. Camera cuts, a viewport change, pauses and recovery invalidate the blend.
- The extra RGBA8 image costs 2,155,680 bytes at 1080 × 499. It alternates with the existing grade target, with no extra scene draw. The smaller graphics recovery mode retains spatial FXAA and allocates zero history bytes. Desktop keeps its existing image pipeline.
- WebGL checks completion of submitted work before deciding whether to skip a display refresh. A separate eight-millisecond timer could miss ready frames. The check uses a zero timeout, keeps the iPhone limit of one outstanding world frame and retains the stalled-driver guard. A mocked 60 Hz refresh with work completing at 15 ms permitted all 120 submissions. Real refresh timing needs a phone.
- On phones, the three distant terrain layers share the original vertices, elevations and normals. Smooth patches use fewer indices. Ridge and valley samples and possible joins remain locked. [Twelve relocations and a superseded tile build](terrain.json) reused six buffers. Maximum join height difference was 0.2502 m, including the intentional quarter-metre overlap. Tests also check for missing edges, triangle winding, surface area and changes to original positions. Driving surfaces, tyres, collisions and road generation are unchanged.
- Distant tree cards fully replaced by visible models collapse before fragment shading. Mirror proxies retain their own visibility. The camera on the car seat is culled in the distant rear chase view. An [instrumented scene check](seat.json) read its visibility in both rear and cockpit views with rasterization suppressed. The phone suite checks photography controls separately.

## Matched capture

Chromium on Linux rendered WebGL2 with Mesa llvmpipe at 1080 × 499 in an 844 × 390 iPhone 13 layout. [Previous trace](before.json) and [current trace](after.json) contain camera positions, rotations, frame costs and GPU resource estimates. The comparison checks the camera transform for equality at every frame. Both reached 6.94 km/h. These are short departure samples, with full scene rendering, readback and PNG capture.

| Measurement | Previous | Updated |
| --- | ---: | ---: |
| Median submitted triangles | 464,969 | 412,047 |
| Median draws | 199 | 188 |
| Software frame plus synchronized readback, median | 814.0 ms | 745.9 ms |
| Software frame plus synchronized readback, p95 | 990.7 ms | 894.9 ms |
| Time until harness ready, one run | 58.9 s | 62.5 s |
| Vite main chunk, gzip | 833.01 kB | 834.50 kB |
| Abrupt single-frame brightness reversals | 53,044 | 24,842 |

Each reversal is a pixel more than ten luminance code values brighter or darker than **both** neighbouring frames. The score counts five fixed rectangles over 28 comparisons. Real movement, rain, tree wind and reflections can also contribute. A [first pass](first-pass.json) recorded 27,211 reversals. Reviewing the treetops led to a second pass that specifically softens isolated pixels.

| Region | Previous | Updated |
| --- | ---: | ---: |
| Grass | 22,255 | 12,132 |
| Forest | 4,582 | 2,508 |
| Wet road | 14,389 | 5,689 |
| Car | 2,348 | 1,003 |
| Guardrail | 9,470 | 3,510 |

Regional RMS contrast stayed within 2% of the starting values. Fine road grain is softer, with mean local gradient falling from 4.13 to 3.09. Some stippling remains where the trees meet the sky. These samples cannot rule out ghosting or residual shimmer at speed. The CPU renderer serialized every frame to read a pixel before encoding. Only a real handset can establish sustained FPS, frame pacing, heat and Safari memory pressure. The single start was slower and needs repeated device measurements. This is preview evidence only.

## Browser checks

- [All 32 phone regressions](suite.json) passed, including mobile postprocessing, bounded GPU submissions, terrain seams, touch controls, the chart, minimap, audio and photography. The opening readiness and mobile backdrop tests also passed.
- [WebKit 26.5](webkit.json) ran the full WebGL scene in the iPhone profile on Linux. After skipping the opening, touch input reached 51.9 km/h, then returned from the map at 54.5 km/h. The toolbar, [portrait rotation](webkit-portrait.jpg) and [return to landscape](webkit-landscape.jpg) produced zero canvas size resets and no page errors. This run covered the skip and handoff. See the [previous full voice run](../mobile-clarity/full-opening.json) for all thirteen requests.
- [80 m throttle test](takeoff.json) under the 96 MiB V8 old-space limit reached 57.4 km/h, with 141.0 MB of sampled graphics estimates and 91.9 MB of retained JS. The existing limits are 140 MiB of tracked scene resources and 110 MiB of retained JS during this test. These estimates cover different allocations and exclude driver overhead.
- [Forced WebGL interruption](retry.json) stopped audio, retained a lane checkpoint and resumed at 0.0 km/h, 7.71 m from the last sample. The smaller 749 × 346 recovery mode allocated 0 history bytes. Touch input accelerated the car to 11.0 km/h.

![WebKit driving view with touch controls](webkit-drive.jpg)

### Longer drive

The touch harness steers on the coastal route using the actual controls, Jolt physics, streaming, mixer and minimap. It suppresses 3D draw calls for these two kilometre checks, the heap test and the forced loss. The photographer is counted only when waiting **and** the amber bearing is drawn. Time starts at first throttle. The director requires 45 seconds of active driving. Long stalls can add wall time.

| Load | Distance | Cue | Amber pixels | Fewest tiles | Final tiles | Peak scene estimate | Peak sampled JS heap |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [In isolation](touch-km.json) | 1,052 m | 47.061 s | 374 | 44 | 49 | 167.0 MB | 637.0 MB |
| [Alongside other browsers](contended-km.json) | 1,051 m | 47.112 s | 373 | 38 | 49 | 173.6 MB | 633.8 MB |

Both finished with the engine and audio running, zero recoveries and no late ground updates under the vehicle. Around 562 m the isolated run held 44 of the normal 49 surrounding tiles. The [previous isolated sample](../mobile-clarity/touch-km.json) held all 49. The concurrent run dipped further. Side detail can still arrive late. The adaptive scene reached 844 × 389 inside the 1080 × 499 output on the longer test. The optical comparison above covers the full-resolution departure only. Both memory columns are sampled estimates. Transient browser heap peaks include allocations awaiting collection. They are separate from the collected old-space test. Keep the real iPhone soak, sustained FPS and memory review open.

### Physical review still needed

Open West Reach in a fresh Safari tab so a previous crash does not select the smaller recovery buffer. On the same handset, compare the first kilometre in both directions and a warm return trip. Look at trees against the sky, wet centre markings, rail posts, taillights and the cockpit wipers, especially after changing views. Check the adaptive resolution floor, the first rider, a background and resume, then prolonged heat. Record frame intervals and memory for a device-specific verdict.

## Reproduce

Build each revision with `npm run build:game`. Run the new tests from the updated checkout with `GAME_DIST` pointing to each build. The optical harness expects local Chromium and Playwright. WebKit requires its Playwright browser and Linux dependencies.

```sh
GAME_DIST=/path/to/previous node tests/phone-motion.cjs before
GAME_DIST=/path/to/updated node tests/phone-motion.cjs after
node tests/phone-motion-score.cjs before after
node tools/run-checks.mjs phone
node tests/backdrop-pool.mjs --phone
node tests/opening-frame.mjs
node tests/iphone-webkit.cjs
TEST_OLD_SPACE_MIB=96 node tests/phone-road-run.cjs --takeoff
node tests/phone-road-run.cjs --retry
node tests/phone-road-run.cjs --encounter --drive-only
```
