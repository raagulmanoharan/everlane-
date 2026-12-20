# Greywater and The Narrows · shore review

[Greywater trial](../README.md) · [HDR samples, camera poses and renderer totals](comparison.json) · [Wet asphalt and stone](../surfaces/README.md)

The bright stripes disappear in the tested rain views. Look left, just below the horizon at the rock cut, and behind the photographer at The Narrows. On the right, compare the profile of the ridge against the sky and the slabs at the foot of the slope.

| Station | Earlier | 9235579 |
| --- | --- | --- |
| Greywater · 483 m | ![Horizontal stripes on the sea beside the cut](before-89-1-2.jpg) | ![Open water and fractured outcrops](after-89-1-2.jpg) |
| Greywater · 750 m | ![Old upper bend](before-89-1-35.jpg) | ![Mixed crowns and fallen blocks at the bend](after-89-1-35.jpg) |
| Greywater · 8 m | ![Faint stripes behind the coastal trees](before-88-2-1.jpg) | ![The same two trees with continuous fog over the sea](after-88-2-1.jpg) |
| The Narrows · story | ![Earlier approach to the photographer](../../../elsewhere-narrative/progress/photographer/Narrows-approach.jpg) | ![The photographer waving beside open water](narrows.jpg) |

The first three comparisons use local game builds at the same camera poses, weather, seed and quality in Chromium WebGPU, 960 × 540. The baseline was 79d02af with the game code from 3bbd1f6. The last row is a separate 1024 × 576 story check outside the graphics trial. Its older reference predates the gesture and asphalt updates. The revised story run was stepped at 16.90, 17.16 and 18.00 seconds. Only the first of those frames is shown.

A [separate capture of the West Reach preview](preview.jpg) used a clean browser and the standard Free Drive controls at 800 × 450. The game opened on the rainy Greywater approach with no failed requests through the first driving frames. Holding W moved the car from rest by frame 11. The full two-way runs below were separate local simulations.

## Where the stripes came from

At a grazing angle, two neighbouring depths on the sea can differ by hundreds of metres. The compositor rejected valid fog samples, repeatedly falling back to the estimate meant for thin objects. The pattern repeated every 4–5 pixels, matching a 115-row fog buffer at 540 pixels. All 65 recorded row medians of the rock-cut scene before fog match across the two builds.

The blur and final upsampling now compare depths within the 900 m fog range. Tolerance grows with distance using the same 310 m falloff as the volume integrator. Using the nearer depth keeps strict separation around the sedan and the foreground railing. The two cameras share the filter. The wave spectrum, fog resolution, tap count and scene pass count stay the same.

At the rock cut, take the median linear luminance of 163 pixels starting at x = 35. For each row from y = 231 through 260 subtract the mean of its two neighbours. The peak is the largest absolute residual. The test uses the floating point colour buffers before tone mapping, film grain and JPEG compression.

| Rock-cut water strip | Earlier | Revised |
| --- | ---: | ---: |
| Scene peak before fog | 0.00485845 | 0.00485845 |
| Peak after optics | 0.01776290 | 0.00094645 |
| RMS after optics | 0.00611438 | 0.00027154 |

The peak falls 94.7% in this strip. The 0.003 regression threshold rejects the earlier recording and accepts the new one. It applies only to the fixed rock-cut camera.

## Bank and verge

The two existing stone scans keep their locations and batches. The new instance transforms give nearby stones a shared bedding angle, with different fractures and occasional tipped blocks. Across 303 instances the ratio of local X to Z scale occupies 13 bins of width 0.05, up from one. Every mesh crossed its ground elevation. Maximum horizontal extent was 1.16 times the placement radius, inside the 1.42 allowance, with at least 2.37 m of clearance beyond the protected envelope.

The upper stand now has staggered positions and variable height and crown width. The survey counted ten different species and size combinations instead of four. Total Greywater trees admitted by the placement checks went from 175 to 161, including the same ten verge trees. All 431 ferns, road positions and vehicle colliders were retained.

## Cost in the three sampled views

| View | Draws before → after | Triangles before → after | Renderer total before → after, MiB |
| --- | ---: | ---: | ---: |
| Rock cut | 309 → 308 | 805,492 → 805,336 | 405.22 → 409.32 |
| Upper bend | 635 → 633 | 2,028,239 → 2,037,393 | 579.11 → 578.80 |
| Approach | 411 → 410 | 1,338,273 → 1,337,899 | 647.47 → 647.00 |

All six frames used 26 render targets. The extra filter work is arithmetic. No new water texture or scene capture was introduced. Total texture bytes varied by at most 24,192 bytes. The largest increase in reported renderer memory was 4.11 MiB at the cut. The production build grew from 1,305,650 to 1,306,106 gzip bytes across JS chunks and from 1,071,801 to 1,072,260 for the desktop code.

The GPU adapter was SwiftShader. Parallel jobs confound wall-clock startup and frame time. The counts describe workload at fixed stations. Hardware FPS, cold start, close pavement in the cabin, changing light, tree transitions at speed and long-distance city streaming remain open.

## Repeat the checks

Run these at the repo root with dependencies installed. The capture tool uses a local in-memory build and injects the buffer reader only into that build.

```sh
node tools/greywater-review.mjs artifacts/greywater-sea --sea
node tests/greywater-driving.mjs
node tests/coast-verge.mjs --corridor --tall
node tools/narrative/bench-build.mjs west-tide
```

The two 1,002.19 m Touring Jolt runs completed with four tyre contacts, no recoveries and maximum path errors of 0.127 m and 0.117 m. The story-mode verge survey covered 236 tiles, 74 roads and 337,595 plants including 67,623 near pavement. No projected still or swept overlaps remained in that sample.

Twenty additional Node checks passed. To repeat them from Bash run the following.

```sh
for check in volumetric-fog volume-light-selection xz-fog postprocessing water-material wet-reflections \
  forest-stream-progress tree-groves tree-detail-policy surface-details-streaming botanical-batches \
  greywater-policy narrative-approach performance-policy rock-shapes county-landform-shading \
  persistent-wet-weather snow-material photographer-cut photography
do
  node "tests/$check.mjs" || exit 1
done
```
