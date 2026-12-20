# Greywater Coast · West Reach preview

[Start at the coast in Free Drive](https://everwild-exploration-git-feat-32348e-raagulmanoharans-projects.vercel.app/?mode=free&route=greywater&entry=drive&weather=rain&view=chase) · [Measurements](measurements.json) · [Chapter 15](../../elsewhere-narrative/progress/remaining.md#perf02--isolate-long-physics-and-rendering-frames)

This pilot follows 1,002.19 m of the existing Greywater Coast road across parts 88-2, 89-1 and 89-2. The link drops the driver about 8 m into the stretch. Follow the road toward the low peak. The inland bank rises three times, opening out at the bay and the last junction. The route, road widths, junctions, handling configuration and eligibility for the photographer are unchanged. The link is a Free Drive bookmark, so narrative events are inactive there.

See the [rain lighting and vegetation study](passage/README.md) for the latest comparisons against the previous West Reach build and the findings from Strada’s renderer.

See the [headlamp reach and fog study](headlamps/README.md) for the night drive from the start of this road.

See the [later wet road and rock comparison](surfaces/README.md) for the shared asphalt, the cliff material and the cockpit view. The measurements below refer to the original coastal trial.

## The same road in the rain

Both columns are captures of the running game. Open a frame for the original 1152 × 648 image. These files stay outside Vite's public directory.

| Station | Earlier build | Coastal pilot |
|---|---|---|
| 8 m · Approach | ![Original approach](before/88-2-1.jpg) | ![Inland shoulder rising beyond the rail](after/88-2-1.jpg) |
| 216 m · Bay | ![Flat horizon](before/88-2-27.jpg) | ![View over the bay to the next trees](after/88-2-27.jpg) |
| 483 m · Rock cut | ![Open bank](before/89-1-2.jpg) | ![Rock face and forest behind the guardrail](after/89-1-2.jpg) |
| 750 m · Upper bend | ![Open view inland](before/89-1-35.jpg) | ![Bank above the bend](after/89-1-35.jpg) |
| 979 m · Exit | ![Junction on the earlier build](before/89-2-8.jpg) | ![Junction with the updated wet surface](after/89-2-8.jpg) |

## Renderer workload

| Station | Draws before | Draws after | Triangles before | Triangles after | Texture MB before | Texture MB after |
|---|---:|---:|---:|---:|---:|---:|
| 8 m | 420 | 411 | 1,399,045 | 1,338,273 | 403.1 | 360.5 |
| 216 m | 213 | 221 | 674,407 | 650,231 | 402.6 | 360.0 |
| 483 m | 389 | 309 | 1,256,833 | 805,711 | 403.0 | 360.3 |
| 750 m | 558 | 528 | 1,468,581 | 1,353,471 | 414.8 | 372.0 |
| 979 m | 316 | 307 | 784,346 | 714,344 | 415.3 | 372.7 |
| **Mean** | **379.2** | **355.2** | **1,116,642** | **972,406** | **407.8** | **365.1** |

The five views average 6.3% fewer draw calls, 12.9% fewer triangles and 10.5% less texture storage. Mean total renderer allocations changed from 645.1 to 586.9 MB. These are Three.js allocation estimates. Resident GPU memory and overdraw were outside this measurement. The bay costs eight more draws. The largest saving is concentrated at the rock cut. These instant samples include any camera and reflection passes the engine ran during each measured frame.

| Cold run · local HTTP | Earlier build | Pilot |
|---|---:|---:|
| Response body bytes through launch | 121,855,961 | 109,927,546 |
| Three road maps | 13,140,562 | 2,855,312 |
| Launch JS heap, MB | 648.7 | 647.8 |
| Browser time through observed launch, s | 91.16 | 95.93 |

MB uses decimal units. Transfer fell 9.8%, including 10.29 MB from road maps and 1.66 MB from deferring the city fixtures, sash and shops. The single cold software-rendered launch took 4.77 s longer. A smaller download has yet to establish faster startup.

**Method.** Local Vite game builds served over loopback, with text compression and browser caching inside each run. The baseline is `f5f2921` with only the same spawn bookmark and test harness. The preceding West Reach deployment used `c3acbe2`. Chromium 156 ran Three.js WebGPU on SwiftShader, DPR 1, balanced scene detail, chase camera, evergreen, weather 0.83 and wetness 0.94. The QA harness stopped the live loop, relocated to each fixed road station in order, waited for plants, settled the scene and captured it. Small suspension changes left the camera origins within 4.4 mm and orientations within 0.006°. The browser captures are stationary. The later collision-only scheduling adjustment preserved the complete set of surface placements across all 26 tiles. Browser measurements describe the initial render build before that adjustment. The trailing native trace also recorded zero speed. Software timings cannot establish laptop FPS, moving stutter, tree popping or sustained GPU pacing.

## Physical route

The same 1,002.19 m path was fed to the existing Touring Jolt driver in both directions at a 14 m/s target, 60 Hz simulation, 0.8 wetness. Each process starts fresh and discards the 120 settling steps. Six runs per build, alternating builds, reached the endpoint with all four tyres in contact. No run required a recovery, emergency collision rebuild or airborne interval. The worst lateral error changed from 12.92 to 12.73 cm. The driver and renderer tests are independent.

The first pass shared four CPU cores with the software renderer and regression suite. For each build the figures below are medians of six route percentiles. The last column counts individual steps across all six runs.

| Pass | p50 ms | p95 ms | p99 ms | Steps over 50 ms |
|---|---:|---:|---:|---:|
| Earlier, shared host | 0.377 | 2.214 | 10.347 | 3 / 26,684 |
| Pilot, shared host | 0.374 | 1.808 | 6.054 | 4 / 26,678 |
| Earlier, browser closed | 0.339 | 1.201 | 3.296 | 3 / 26,685 |
| Pilot, browser closed | 0.349 | 1.446 | 3.390 | 5 / 26,677 |
| **Earlier, final paired pass** | **0.352** | **1.239** | **3.229** | **0 / 26,684** |
| **Pilot, final paired pass** | **0.365** | **1.444** | **3.350** | **3 / 26,676** |

In the shared pass the longest pilot step took 95.1 ms of wall time and 34.9 ms of thread CPU. The four wall-time outliers used 16.9–47.4 ms of thread time. Scheduler contention contributed to the stalls. The same path hashes match across builds, but the suspension traces differ slightly. Neither build establishes a hardware frame-time guarantee.

**Iteration.** The first retry pair overlapped browser shutdown. The record includes that pair separately in `teardown`. Three more pairs with the browser closed exposed persistent physics cost. The pilot was still calculating ferns for collision-only requests. We separated that visual work, tested cancellation and confirmed identical content in the 26 complete tile lists before and after the change. A new build passed. In the final comparison, the camera and renderer stayed off. A separate Node test process shared the host.

The final pilot used 0.510 ms of thread CPU per step vs 0.470 ms originally (median of the per-drive means). Its median route p95 was 0.205 ms higher. Three outliers occurred on forward runs near 15, 805 and 569 m by the preceding one-second trace. Their elapsed times were 72.1, 62.0 and 84.1 ms. The pilot's reverse direction was consistently costlier at p95. The change removes unnecessary work but has yet to resolve the long steps. All final drives finished normally. PERF02 remains open.

The separate 11 stationary intervals on software WebGPU had medians of 22.58 s before and 25.87 s after. Median JS callbacks were 55.3 and 53.2 ms. Concurrent tests and software rasterization make these timings unsuitable for predicting playable performance. A GPU frame-rate improvement has not been established.

## Boundaries and code

- Both modes use the same three coastal links. `src/greywater.js` uses metre station and lateral distance for the grades. It preserves the road support strip. Rocks, ferns and trees reuse the current bank meshes, plant atlas, tree reserve and 64 m streaming grid. Tests checked 1,032 protected samples, 303 outcrops, 431 fern placements and 175 tree roots. Minimum tested rock clearance beyond the road envelope was 2.37 m.
- Only a Free Drive launch with `route=greywater` selects the experimental graphics profile. Its shader, compact road maps, city loading and grass budget stay in use for that drive so crossing a boundary never hot-swaps materials. Other starts retain the normal profile. Road film varies with aggregate, wear and rain. Ripples fade out by 24 m. The rear glass uses the existing sky lighting in third person. Six ribbons taper to two on distant tufts.
- [Strada source](https://github.com/Leonxlnx/Strada/tree/49c6e860c5370dbeac152e8b1a59f57cb88c219a/src) by Leonxlnx and contributors, [MIT notice](../../../public/assets/STRADA-LICENSE.txt). The pilot adapts the moisture, pooling and roughness equations from `surface.js` and the rotated contact kernel from `soil.js`. Soil darkening uses the existing ground vertices. No new atlas, reflection camera or shadow pass is required. The adaptive controller takes the pixel-first idea from `fidelity.js` and retains Elsewhere's severe-pressure and CPU fallbacks.
- A synthetic 24 ms frame interval with 6 ms of CPU work at 1080p triggered a 0.90 resolution step at 1.896 s. The old policy first reduced scene detail at 3.0 s. With continued pressure the pilot still reduced detail at 5.112 s. These are controller tests.
- Both original builds showed far-water banding and repeated tree outlines. See the [coastal fog and bank follow-up](coast/README.md) for the corrections and remaining motion checks.
- Open review includes 1K pavement close up from the cabin, city streaming during a long drive or instant relocation, and hardware frame pacing across the first hill and junction. Validate those before widening the graphics profile. Story, production and the rest of the county remain outside this pilot's release scope.

## Repeat

Run from the project root with Node 24 and the project's dependencies. The browser script expects Playwright, Chromium and a working WebGPU adapter. Set `CHROMIUM_PATH` or `PLAYWRIGHT_MODULE` as needed. The recorded browser run had a no-op key in the final parked sample. The current harness uses an empty input list and asserts stationary speed.

```sh
node tests/greywater-policy.mjs
node tests/greywater-driving.mjs
node tools/greywater-review.mjs artifacts/greywater/after
BENCH_THREAD=1 node tools/greywater-steps.mjs artifacts/greywater/after-1.json .
```

For the earlier physics pass point the last argument at a checkout of `f5f2921` using the same dependencies and county release. For earlier captures expose the same `greywater` start in `src/drive-starts.js` as `{road:'greywater-coast/part-88-2',index:1}`, export `serve` from the earlier browser harness and run the same review script. The image references, measurements and review scripts stay outside the game bundle.
