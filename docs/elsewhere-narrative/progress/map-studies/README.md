# How the map changes with the journey

These are Chromium captures of the game’s pause menu and Canvas 2D map. The study uses the published Mere County atlas, all 25,772 roads and 959,688 stations, the authored approaches, existing relief art, fonts and map controls. The legacy build comes from `cad16b4`. Free Drive and the five Elsewhere states use the working source. Open any image for the full frame.

| State | Desktop · 1,440 × 900 | Narrow · 844 × 390 |
|---|---|---|
| Legacy county map | [![Legacy map on desktop](baseline-desktop.webp)](baseline-desktop.webp) | [![Legacy map at phone width](baseline-mobile.webp)](baseline-mobile.webp) |
| Free Drive | [![Free Drive on desktop](free-desktop.webp)](free-desktop.webp) | [![Free Drive at phone width](free-mobile.webp)](free-mobile.webp) |
| First launch | [![The first bend on desktop](local-desktop.webp)](local-desktop.webp) | [![The first bend at phone width](local-mobile.webp)](local-mobile.webp) |
| Partial exploration | [![Meridian and High Pass on desktop](partial-desktop.webp)](partial-desktop.webp) | [![Meridian and High Pass at phone width](partial-mobile.webp)](partial-mobile.webp) |
| Extensive exploration | [![The longer journey on desktop](extensive-desktop.webp)](extensive-desktop.webp) | [![The longer journey at phone width](extensive-mobile.webp)](extensive-mobile.webp) |
| Deterioration | [![Fading recollections on desktop](deteriorating-desktop.webp)](deteriorating-desktop.webp) | [![Fading recollections at phone width](deteriorating-mobile.webp)](deteriorating-mobile.webp) |
| After reversal | [![The reconstructed map on desktop](reconstructed-desktop.webp)](reconstructed-desktop.webp) | [![The reconstructed map at phone width](reconstructed-mobile.webp)](reconstructed-mobile.webp) |

## What was simulated

The legacy, Free Drive and new journey comparisons use the normal first bend, road `coast-feeder-88`, station index 776 facing back along the road. The other four views share the Meridian approach so the position of the driver stays fixed while the map changes. First launch has an empty save. The probes hold visibility at its clear-weather value. In play, mist and rain can shorten the visible road. No caption, road or marker was added to a screenshot.

The study followed the actual planner’s road centrelines with simulated poses at 0.2-second steps, up to four metres apart. The regular discovery code handled each update. A fresh browser context restored the resulting local storage before each measured open. The two journeys include some retracing.

* The **13.36 km** trip starts on the Meridian approach, visits North Meridian Observatory and High Pass, and returns to the start.
* The **284.62 km** trip continues through Crosstown Hill, Blue Hour Baths, the Old-Growth Grove, Crescent Water, Sad Hill, Mere Departure Court and Last Mile Survey Terrace. It returns to Meridian after 92,734 simulated updates and 77 route legs tagged as junctions.
* The longer trip calls the game’s recollection API for three unvisited places. The next two views reuse the same save with decline set to 0.45 and reversal enabled separately. Look for Greywater Coast in the lower left. The regional hint fades while the visited routes remain.

### What the captures show

Both Free Drive captures match the legacy WebP files byte for byte. The unrestricted Places list contains 18 entries. The empty journey shows only the immediate road and the car, with no route target. The partial save exposes two choices. Nine remain available throughout the extensive trip, deterioration and reconstruction. Enter routed to Morrow Winter Garden in both unrestricted maps and to North Meridian Observatory in all four saved narrative states. Backspace cleared the route. None of the three unvisited recollections appeared in Places.

The partial save used 552 bytes and the larger save 85,678 bytes across the local storage values. The latter restored 1,436 road identifiers including previews. The three recalled regions disappeared after reversal, leaving 1,434 identifiers. One recalled stretch shared an identifier with personal knowledge. The measured driven ranges stayed at 253.89 km across all three states.

The first layout placed the observatory name across the hairpins. Testing the road ink before choosing a label now puts the name on the right at both widths. The map still omits some labels where dots are crowded, including High Pass on the larger trip. Places keeps the selection accessible. The driver label stayed in frame at both widths and after rotation to 390 × 844. Dragging and scrolling left the camera and route unchanged.

These measurements isolate the map. They bypass vehicle physics, WebGPU, the cinematic and the desktop invitation served to phones. The narrow and rotated layouts run in desktop Chromium at device pixel ratio 1. They check layout and input handling. Physical phone interaction, live story timing and whole-game frame pacing need separate tests.

## Timing and memory

**The smaller initial map opens sooner, but a long history made first open slower.** In the first comparison a new Elsewhere map settled in 205 ms against 326 ms for the legacy map. The extensive map needed 519 ms. Its repeat opens settled in 99 ms, close to the legacy 100 ms. A single post-reversal run had a 155.8 ms setup spike. These are shared-host observations and the single samples are diagnostic only.

The first pass ran 15 fresh contexts in headless Chromium 156.0.8078.79 on Linux, reversing the order on the second round. Each opened the map once and reopened it eight times. All times below are milliseconds. The table reports medians across visits, pooling repeated opens for elapsed time. Startup includes loading map knowledge, wiring the map and the first minimap update, after the atlas, authored plans and UI are ready. The first and repeat waits include relief loading when needed, drawing and two further animation frames. CPU uses Chromium’s `TaskDuration` in thread ticks. The per-reopen CPU estimate includes resuming, wheel checks, idle frames and harness overhead.

| Map | Visits | Startup | First wait | First CPU | Reopen wait | Reopen CPU | First heap Δ, KiB | Eight more Δ, KiB |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Legacy | 3 | 32.1 | 325.8 | 285.8 | 99.8 | 107.4 | 2,357 | 77 |
| Free Drive | 3 | 35.3 | 359.5 | 307.2 | 106.5 | 89.8 | 2,365 | 87 |
| First launch | 3 | 20.1 | 205.1 | 186.7 | 49.4 | 40.5 | 353 | 171 |
| Partial | 1 | 25.9 | 284.0 | 241.9 | 63.9 | 56.9 | 535 | 170 |
| Extensive | 3 | 31.8 | 519.1 | 500.3 | 99.1 | 87.8 | 754 | 142 |
| Deterioration | 1 | 27.2 | 577.5 | 564.8 | 115.0 | 102.2 | 747 | 142 |
| After reversal | 1 | 155.8 | 543.4 | 472.2 | 98.8 | 101.5 | 741 | 139 |

Heap deltas use CDP’s collected JavaScript heap relative to the pre-map state and then to the first open. The loaded atlas stays in both snapshots. Connected canvases account for another 5,339,520 bytes at four bytes per pixel. The narrative map also uses a 360 × 210 relief mask and can retain a 302,400-byte pixel sample for caption positioning. The map waits until first open to request relief data. Elsewhere requests 1,595,326 encoded body bytes, saving the 68,176-byte landmark sheet. Full-resolution decoded image estimates fell from 44,826,624 to 24,379,392 bytes. These counts describe different types of memory and cannot be summed into GPU usage.

### Minimap during driving

Each visit ran 6,000 consecutive stationary updates, then 120 animation frames at 14 m/s on Riverside Approach and 120 at 42 m/s on Crescent Water Road. The speed probes move along the actual atlas lines, with the time step capped at 0.1 s. They include geographic discovery and minimap drawing calls. The table reports median run means and median run 95th percentiles. A frame can include a local geometry rebuild, a repaint or just the movement check.

| Map | Stationary total, ms | Riverside mean, µs | Riverside p95, ms | Crescent mean, µs | Crescent p95, ms |
|---|---:|---:|---:|---:|---:|
| Legacy | 3.2 | 543 | 0.5 | 220 | 0.2 |
| Free Drive | 4.3 | 816 | 0.6 | 137 | 0.2 |
| First launch | 8.9 | 174 | 0.8 | 203 | 0.5 |
| Partial | 11.8 | 231 | 0.6 | 216 | 0.5 |
| Extensive | 10.5 | 326 | 0.7 | 116 | 0.4 |
| Deterioration | 8.0 | 298 | 0.8 | 221 | 0.5 |
| After reversal | 8.1 | 462 | 1.6 | 131 | 0.4 |

No stationary update repainted the minimap or allocated a new `Path2D`. All 120 reopens reused the existing paths and painted once each. Thirty-two wheel events per visit caused no redraw or camera movement. The layout locks the camera, so interactive zoom and pan have no timing result. A single Free Drive Riverside update took 50.4 ms. These short traces cannot establish a hardware frame budget.

### Follow-up after the drawing changes

The [second run](followup.json) used simpler paths for the broad relief mask and waited for the survey and imagery before drawing the story map. Each of the five story charts painted **once** at first open. In the first pass the extensive chart painted two or three times. The following observations are a single visit each.

| State | First wait, ms | First CPU, ms | Median of eight reopens, ms |
|---|---:|---:|---:|
| First launch | 269.2 | 164.5 | 65.0 |
| Partial | 262.9 | 186.8 | 65.2 |
| Extensive | 301.0 | 269.7 | 67.1 |
| Deterioration | 305.2 | 250.9 | 65.7 |
| After reversal | 295.6 | 234.6 | 81.8 |

Other tests shared the machine. In this pass the legacy and Free Drive first waits jumped to 1,215.2 and 936.8 ms. Four moving updates exceeded 50 ms, with a maximum of 87.1 ms. The number of chart draws is a more reliable result here than the elapsed difference between passes. Checking responsiveness on physical hardware remains open.

The first pass also exposed retained menu handlers. After the click handler was removed on disposal, the post-collection DOM node delta for Free Drive fell from +50 to +1 in the timing harness. The original legacy map still left +49. No connected map nodes remained in either revision.

Both timing series used immutable snapshots to avoid mixing concurrent edits. The first predates the drawing, idle and disposal changes. The second includes those changes. Both measured 331 m of forward context at the initial stop. The captures also include a later 90 m rear preview. The logs record whether the source still matched the working copy at the end of sampling.

The first-launch contour layer uses the local terrain samples. Compare the earlier [desktop](early-local-desktop.webp) and [narrow](early-local-mobile.webp) captures. A separate [launch diagnostic](launch.json) with contours and 421 m of preview took 275.3 ms of thread CPU and 1,061.5 ms to settle under concurrent load. The large gap warrants a repeat on an idle device. The [local capture](contours.json) covers the subsequent smoothing of the same terrain samples. The saved-journey captures and their keyboard route checks predate the change to asynchronous route requests.

## Repeat the study

Use Node 24, the project dependencies, Playwright and Chromium. The tools create temporary source snapshots, link the same public assets, serve only over loopback and use disposable profiles. The output is under `artifacts/narrative/bench/`. Set `PLAYWRIGHT_MODULE` or `CHROMIUM_PATH` to select local installations if needed.

```sh
TMPDIR=/dev/shm V3_FRAMES=120 V3_ONCE=partial,deteriorating,reconstructed node tools/narrative/bench-v3.mjs timings-v3
TMPDIR=/dev/shm V3_FRAMES=120 node tools/narrative/bench-v3.mjs followup-v3 baseline,free,local,partial,extensive,deteriorating,reconstructed 1
TMPDIR=/dev/shm V3_CAPTURE=1 node tools/narrative/bench-v3.mjs views-v3
TMPDIR=/dev/shm V3_CAPTURE=1 node tools/narrative/bench-v3.mjs contour-v3 local
TMPDIR=/dev/shm V3_FRAMES=120 node tools/narrative/bench-v3.mjs first-current-v3 local 1
```

The [measurement log](map.json) and [capture log](views.json) record the Chromium build, revision, map source fingerprint, local storage sizes and per-run results.
