# Greywater after rain

[Back to the coastal road](../README.md) · [Frame counts and camera poses](comparison.json) · [West Reach preview](https://everwild-exploration-git-feat-32348e-raagulmanoharans-projects.vercel.app/?mode=free&entry=drive&route=greywater&weather=rain&view=chase)

These are game frames from Chromium WebGPU at 960 × 540. Both columns use the same seed, rain, balanced tier, road and cameras. Follow the coast for about half a kilometre to see the first bank on your right.

| View | Earlier build · e57879a | Revised · 3bbd1f6 |
|---|---|---|
| 483 m · Rock cut | ![Earlier rock cut](before-89-1-2.jpg) | ![Revised rock cut](revised-89-1-2.jpg) |
| 491 m · Passenger side from inside the sedan | ![Earlier view of the bank from inside](before-89-1-3.jpg) | ![Revised view of the bank from inside](revised-89-1-3.jpg) |
| 750 m · Upper bend | ![Earlier bend](before-89-1-35.jpg) | ![Revised bend](revised-89-1-35.jpg) |

## West Reach

A separate clean Chromium session opened the protected West Reach preview at `3bbd1f6` through its share link. The game loaded Free Drive in the rain at Greywater, with zero failed requests through the first driving frames. Holding W moved the car from rest by frame 12. This was a short input check. The comparison above uses the corresponding local build.

![Start of the live Greywater preview at 800 × 450](west-reach.jpg)

## What to look for

At the cut, exposed stone on the right bank replaces a nearly featureless dark silhouette. At the bend, the left rail is visible in the pool. Water breaks into small patches in the foreground. The first iteration kept too much diffuse blur here. The final version uses the same world-space grain on paint, asphalt and reflections and fades this fine detail between 5 and 14 metres. The wet road remains darker than the daylight reference.

This version still showed repeated rock shapes and bands on the sea in the left distance. The [coast follow-up](../coast/README.md) addresses both. Check reflections for shimmer and missing off-screen detail in motion on a hardware GPU under ART08 and ART09.

- The road, paint and reflection pass now sample the same shallow basins. The height of individual pieces of aggregate shapes the edge of each pool. Tyre wear and repairs affect the thin film between pools.
- Following the approach in [Strada’s wet surface shader](https://github.com/Leonxlnx/Strada/blob/49c6e860c5370dbeac152e8b1a59f57cb88c219a/src/surface.js#L221-L246), the viewing angle and depth of water control the reflection. Elsewhere reuses its current scene colour and depth. After a short ray misses, distant geometry or sky on screen can still reflect. Nearby occluders and rays leaving the picture fall back to environmental lighting. [MIT notice](../../../../public/assets/STRADA-LICENSE.txt).
- The bank uses the existing stone colour, normal, height and roughness scans projected in metres from three axes. This keeps the grain consistent across large and small outcrops. Rain collects in seams. Moss stays rough on sheltered shelves. The terrain and smaller stones share the wet roughness response.

## Cost and limits

All three matched stations use the reduced 480 × 270 reflection pass with up to 20 steps and zero extra scene passes. Target, profile and active mask total 3,136,016 bytes in that pass. The existing mask staging buffer is separate. Every pair has the same draw count, render target count and texture bytes. Shader work has increased on exposed rock and some wet pixels.

| View | Draws, both | Triangles, earlier → revised | Texture bytes, both | Renderer total bytes, earlier → revised |
|---|---:|---:|---:|---:|
| Cut | 309 | 805,492 → 805,492 | 345,976,156 | 428,740,247 → 429,470,177 |
| Passenger window | 392 | 1,175,105 → 1,175,105 | 346,411,996 | 443,128,560 → 443,369,082 |
| Bend | 635 | 2,027,513 → 2,028,239 | 357,714,586 | 604,530,249 → 606,658,163 |

These are individual snapshots of a streaming world. The bend submitted 726 more triangles. Renderer totals include resident geometry buffers and compiled programs. The largest increase was 2.03 MiB at the bend. The two game builds measured 1,070,995 → 1,071,801 bytes of gzip desktop code and 1,304,843 → 1,305,650 bytes for all JS. The captures and reports are outside the runtime.

SwiftShader was running concurrent jobs. Cold-load times, hardware GPU memory and sustained FPS cannot be compared reliably here. Test the GPU frame budget, reflection stability at the screen edges and bright overcast roads before closing the graphics review.

## Reproduce

Run `node tools/greywater-review.mjs artifacts/greywater-wet --surfaces` from the root with Chromium and Playwright installed. The review tool instruments its in-memory build only. It freezes driving, settles the foliage and road mask, warms the sedan probe for exterior views, then waits for the GPU queue and presentation before capturing. The older column uses this same harness with the material sources from `aea320f`, the tracker-only successor to `e57879a`. The cockpit view turns toward the passenger side at the next sample. Use the flag `--bank-window` for the cockpit alone. For this review the first cockpit attempts retained the previous chase frame. Both were discarded and recaptured separately with the view selected before the foliage update. These three independent stations measure single-frame workloads. The long drive is a separate physics simulation.

The 18 targeted Node checks cover wet reflections, road grit, persistent wet weather, rock shapes, surface detail streaming, Greywater policy and driving, snow, junction materials, driving and tyre surfaces, water, performance policy, coachwork, material relief, county lighting, surface context and landform shading. The simulated sedan drove 1,002.19 m each way with zero recoveries. The minimum sampled rock clearance was 2.375 m. Recheck with `node tests/greywater-driving.mjs`, `node tests/wet-reflections.mjs` and `node tests/surface-details-streaming.mjs`. The narrative suite passed 17 of 17 checks, and the exploration suite passed 12 of 12. The latter included 5,262 paired ticks over 1,111 m in the two modes. Run `node tools/run-checks.mjs narrative` and `node tools/run-checks.mjs exploration`. See the [chapter register](../../../elsewhere-narrative/progress/remaining.md#15-driving-and-performance) for ART05 and ART07–09.
