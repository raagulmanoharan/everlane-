# Same lane, two builds

Chromium 156 on shared Cloud Linux CPU rendering WebGL2, safe graphics at 768 × 432, mobile minimum, quality ratio .884. One cold start per mode and one reload. No hardware or human measurements.

The baseline is 629f529. The working candidate was sampled on top of 6c17bef during final integration. The Vite QA server kept its module graph during concurrent edits. Closing-scene artwork and director changes continued while the early road was sampled. These are development measurements, separate from the preview bundle.

## Startup and memory

| Mode | Playing ms | Reload ms | 94–99% ms | Encoded B | Texture B | JS heap MB¹ | Reload offset m |
| --- | --- | --- | --- | --- | --- | --- | --- |
| V6 | 132389.6 | 76825.5 | 13877.1 | 93218123 | 69298246 | 394.3 → 424.1 → 430.1 | 3.429 |
| Free Roam before | 228142.4 | 61151.2 | 29152.4 | 93211870 | 68249670 | 381.7 → 425.1 → 455.4 | 3.964 |
| V7 | 77628 | 68102 | 8654.2 | 93795644 | 70324694 | 393.9 → 416.5 → 607.6 | 3.31 |

¹ JavaScript heap at playing, after recovery, then immediately following reload. No forced garbage collection or extended memory soak. Texture bytes are initial Three.js counters. Encoded bytes reflect completed HTTP requests including headers observed by the first readiness poll. Browser resource timing and network counters measure different scopes. The 94–99% interval includes shader preparation and other work. It cannot isolate shader stalls.

## Frame diagnostics

| Mode | View | p50 ms | p95 ms | p99 ms | Over 100 ms | Jolt steps | Draws² | Triangles² |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| V6 | cockpit | 1166.7 | 4601.4 | 4601.4 | 10 | 60 | 249 | 622780 |
| V6 | chase | 583.4 | 3666.5 | 3666.5 | 9 | 54 | 186 | 404064 |
| Free Roam before | cockpit | 1233.2 | 9411.2 | 9411.2 | 10 | 60 | 245 | 622648 |
| Free Roam before | chase | 1099.9 | 5383.1 | 5383.1 | 9 | 54 | 184 | 405832 |
| V7 | cockpit | 1216.6 | 5536.9 | 5536.9 | 10 | 60 | 253 | 642024 |
| V7 | chase | 1050 | 2899.8 | 2899.8 | 9 | 54 | 189 | 414861 |

² Medians of ten displayed samples per view, including the first frame of each segment. Nearest ranks put both p95 and p99 at the observed maximum. Shared CPU load varied, including concurrent film capture on the candidate. Weather differed. V6 started dry in the QA fixture while V7 had rain intensity .62. These timings cannot establish hardware performance or a speed change.

## Driving checks

Each run uses coast-feeder-88, lane sample 430, direction -1. QA enters the playing state directly. V7 uses a saved post-opening state at 00:40. Shift enables audio. Accelerate through ten cockpit frames, switch camera and accelerate through ten chase frames. Brake to rest, open and close the map, recover, save and navigate back to the cockpit URL. The last step explicitly selects the camera.

| Mode | Cockpit km/h | Chase km/h | Initial GLBs | Validation |
| --- | --- | --- | --- | --- |
| V6 | 13.8 | 27.4 | 12 | Passed |
| Free Roam before | 13.3 | 26.8 | 12 | Passed |
| V7 | 13.3 | 27.5 | 12 | Passed |

The V7 clock held at 81.8448 seconds across map, resume and recovery snapshots. The restored view returned at 83.9349 seconds after intervening frames. No passenger model or V7 dialogue file appeared among completed startup downloads in this post-opening V7 sample. Loader behavior during the ordinary opening is outside this test.

