# Evidence and repeatable checks

[Return to the illustrated audit](README.md) · [Atlas measurements](measurements.json) · [Captured counters, map samples and timing excerpts](samples.json)

Reviewed game revision `14d2bfefc9b7868c2993e385082348564fb5d2a9`, county release `d7413db`. The audit changes only the files in this folder.

## Capture conditions

The five 3D frames use Chromium, software WebGPU via SwiftShader, desktop balanced quality and a 58° field of view. A temporary Vite hook paused the loop after loading and used the [project readback helper](https://github.com/raagulmanoharan/everlane-/blob/14d2bfefc9b7868c2993e385082348564fb5d2a9/tools/profile-native-drive.cjs) to capture the postprocessed render target without the HTML overlay. Counters come from the same render and include multiple passes. They measure submitted work. They cannot establish hardware FPS, unique visible triangles or a GPU bottleneck.

| Image | Setup | Pixels | Draws | Triangles |
| --- | --- | --- | ---: | ---: |
| [Town](town.png) | `?qa=1&mood=fogtown&view=chase` | 960 × 540 | 873 | 5,026,907 |
| [Crosstown](crosstown.png) | [driveStartPose](https://github.com/raagulmanoharan/everlane-/blob/14d2bfefc9b7868c2993e385082348564fb5d2a9/src/drive-starts.js#L16-L27) with road `mere-city:east:8/part-10-2`, sample 47, forward | 960 × 540 | 688 | 2,047,211 |
| [Junction](junction.png) | Same car. Diagnostic camera at car + (−24, 96, 28) looking at car + (69, 0, 21) | 960 × 540 | 779 | 2,437,271 |
| [Return](return.png) | `?qa=1&route=high-pass&direction=return&view=chase` | 1152 × 648 | 455 | 2,580,818 |
| [Rain](rain.png) | Same view, weather amount changed from 0.30 to 0.95, wetness from 0.86 to 1.00 | 1152 × 648 | 458 | 2,586,771 |

The elevated view uses the normal player streaming area. Use it to inspect the crossing near the car. Distant gaps or missing roofs in this view may be detail transitions. The screenshots are stills. They do not establish temporal flicker or audio quality.

## Roads and routing

From the repository root, run the following read-only check with dependencies installed.

```sh
node docs/audits/high-pass/measure.mjs
```

[The script](measure.mjs) loads the production release with the project atlas reader. For each consecutive pair of points, grade is absolute elevation change divided by horizontal distance. Results are weighted by horizontal length. The sample excludes junction pieces and elevated districts. Urban streets and avenues are compared to non-urban county, arterial, coastal and highway pieces. The separate trunk is excluded. Block junction elevations use the core grid ID prefix and round to centimetres. Lot heights come from the manifest.

**Small road-distance defect.** Across the four sculpted bends, the sum of horizontal segments exceeds stored distance by 1.42, 3.42, 0.31 and 0.60 m respectively. The [bend bake](https://github.com/raagulmanoharan/everlane-/blob/14d2bfefc9b7868c2993e385082348564fb5d2a9/tools/world/bake-upland-passes.mjs#L14-L37) moves the centreline and changes tangents while retaining the previous distance values. The [planner](https://github.com/raagulmanoharan/everlane-/blob/14d2bfefc9b7868c2993e385082348564fb5d2a9/src/county-route-planner.js#L79-L90) uses those values. Keep stable authored anchors but derive an arc-length table for distance and paint spacing. This is a low-priority discrepancy. No disconnected road was established.

The [county view](county.png) and [route UI](route.png) were captured in the town pause menu. Enter at the county centre returned 37.4 km. Selecting 24% across and 65% down returned 67.9 km. Clear route reset the status. The other three map images use the actual map component and release atlas in an isolated Chromium page with no discoveries. [City](city-map.png) and [pass](pass-map.png) use Your location and maximum zoom. [Offshore](offshore.png) uses the town position with a click at (90, 500) on the 920 × 1000 canvas. The scale footer correctly ignored the second click.

The separate routing sweep used both lane starts at five locations and all 13 district centres. All 130 searches returned a path after snapping. This checks graph reachability. It cannot certify destination accuracy, legal entrances or unobstructed driving.

## Where the time goes

**Map.** With the atlas already loaded and other captures finished, the synchronous first draw took 1,075 ms. Median of nine consecutive redraws was 114.5 ms county-wide, 0.9 ms in the city at 24× and 0.2 ms at High Pass at 24×. The city had one 212 ms outlier. These are elapsed times measured with `performance.now()` around the component’s `draw()` call, including any browser stalls before it returns. Presentation and network time are excluded. [First open](https://github.com/raagulmanoharan/everlane-/blob/14d2bfefc9b7868c2993e385082348564fb5d2a9/src/county-map.js#L55-L79) builds 25,767 paths and computes the relief image. [Dragging](https://github.com/raagulmanoharan/everlane-/blob/14d2bfefc9b7868c2993e385082348564fb5d2a9/src/county-map.js#L267-L281) triggers direct redraws. Prebake hillshade, cache roads by tile and zoom, and coalesce pointer events to one repaint per animation frame. Preserve the pause-only scheduling.

**Driving.** I reanalysed the earlier [600 m paced Chromium/Jolt runs](../../art-direction/high-pass/streaming.json). Times below are milliseconds inside `world.update`, excluding rendering. The previous town build is included for context. The four current traces share the audited road hash.

| Run | Samples | Median | p95 | p99 | Peak | Updates over 16.67 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Earlier town | 4,386 | 4.4 | 8.2 | 13.2 | 69.5 | 27 |
| Town A | 4,387 | 4.3 | 8.1 | 15.2 | 156.7 | 37 |
| Town B | 4,387 | 4.2 | 7.9 | 14.3 | 106.8 | 32 |
| High Pass A | 1,993 | 7.1 | 9.0 | 13.8 | 59.2 | 16 |
| High Pass B | 1,993 | 7.1 | 9.6 | 14.1 | 132.3 | 12 |

- The two new town runs have slightly lower medians and worse tails. During the largest spikes, the [chunk generator](https://github.com/raagulmanoharan/everlane-/blob/14d2bfefc9b7868c2993e385082348564fb5d2a9/src/world-streaming.js#L288-L321) occupied 138.4 and 85.8 ms. The second includes 85.5 ms in building work.
- High Pass B recorded 123 ms inside [backdrop update](https://github.com/raagulmanoharan/everlane-/blob/14d2bfefc9b7868c2993e385082348564fb5d2a9/src/world-backdrop.js#L110-L127) at 413 m. High Pass A still had 133 tree jobs after 300 post-drive updates. The extended repeat cleared its queues after 812 updates, about 7.25 seconds after stopping.
- These elapsed scopes can include garbage collection or scheduling pauses. Capture an allocation trace before moving work to workers. The [3–8 ms budget](https://github.com/raagulmanoharan/everlane-/blob/14d2bfefc9b7868c2993e385082348564fb5d2a9/src/stream-work-budget.js#L1-L25) can only stop work between yields. Trace the longest individual steps, subdivide costly merges and reuse temporary buffers. Track pending tree jobs alongside frame time.

**Proposed hardware check.** Choose a target laptop and desktop, record browser, GPU, resolution and actual render scale, then run three cold passes and three warm passes through the same 600 m sections in rain. For a 60 Hz target, aim for p95 presented frame intervals near 16.7 ms, p99 below 33.3 ms and no repeatable 50 ms stalls. Inspect both CPU and GPU timing, shadow and reflection draws, visible streaming failures and queue drain. Current measurements cannot certify those targets.

## Handling and source hygiene

Seven targeted Node tests passed. The [handling course](https://github.com/raagulmanoharan/everlane-/blob/14d2bfefc9b7868c2993e385082348564fb5d2a9/tests/vehicle-handling.mjs#L9-L33) reached 50 km/h in 5.7 seconds. At 72 km/h the two handbrake manoeuvres reached 19.17° and 18.71° peak slip, sustained slides for 1.35 and 1.33 seconds and recovered to within 0.1° with four contacts. The ordinary turns peaked around 3.75°. The [upland test](https://github.com/raagulmanoharan/everlane-/blob/14d2bfefc9b7868c2993e385082348564fb5d2a9/tests/upland-passes.mjs) checked 184 roots. That sample cannot establish placement quality across the county.

```sh
node tests/vehicle-handling.mjs
node tests/handbrake-clutch.mjs
node tests/driving-surfaces.mjs
node tests/driving-cameras.mjs
node tests/camera-transitions.mjs
node tests/county-route-planner.mjs
node tests/upland-passes.mjs
node tools/audit-source-reachability.mjs
```

The source audit found 332 of 343 modules reachable from production and zero unused imports. Ten of the other eleven have references in tests, tools or documentation. Inspect the remaining vendor entry before removing anything. Seven immutable county releases occupy about 365 MiB locally. The [game copy step](https://github.com/raagulmanoharan/everlane-/blob/14d2bfefc9b7868c2993e385082348564fb5d2a9/vite.config.js#L31-L37) includes the release directory. Shipping only active and explicitly retained rollback assets could reduce deployment size. Folder size alone says nothing about the bytes a browser downloads on first drive.
