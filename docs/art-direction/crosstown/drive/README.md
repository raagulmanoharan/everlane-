# Old Crosstown Hill driving evaluation

[Latest foliage, engine audio and driving tests](wear/README.md)

[Baseline data](before.json) · [Selected build](after.json) · [Longer terrain slice](longer-terrain-slice.json) · [Cache trial](cache-trial.json)

The chase camera starts outside the shops on Alder Avenue. The moving views show the same car after 436 physics steps under throttle, about 58 km/h. Select a frame to inspect the asphalt, paint, roadside and camera position at 1088 × 612.

| View | Original | Release |
| --- | --- | --- |
| Stationary | [![Original camera and road](start-before.png)](start-before.png) | [![Revised stationary view](start.png)](start.png) |
| Driving | [![Original approach](approach-before.png)](approach-before.png) | [![Revised approach](approach.png)](approach.png) |
| Cockpit | [![Original driver view](windscreen-before.png)](windscreen-before.png) | [![Revised driver view](windscreen.png)](windscreen.png) |

## What broke and how to check it

**Camera motion.** A stop triggered an automatic orbit. Acceleration moved the camera and zoomed the lens at the same time. The new follow camera stays centred and previews steering gently. The cockpit still follows the driver’s seat, heading and look input. It filters fast changes in body pitch and roll. Switching views cuts directly between the two lenses.

**Obstructions.** The old camera lookup omitted the district buildings. The chase boom now checks the displayed path against local collision boxes, trees, grade and bridge geometry. It retracts immediately and eases out when clear. Sweep both orbit directions past the pole, then face each shopfront with the camera behind the car. The nine approaches cover one district and leave other shapes and steep terrain for separate inspection.

**Road.** All 6,638 paired probes already hit pavement and centre paint before the fix. The fragment shader threw away entire bands of paint. It now reduces pigment and softens worn edges as they become smaller than a pixel. Scanned aggregate stays rougher under a thin film of water, with sharp reflections concentrated in pooled water. The geometry test casts down both centre lines every 25 cm, outside 17 m around the five junctions. The pixel test checks a fixed corridor to the right of the car in the opening shot. It detects both lines vanishing together. It cannot certify single-stripe continuity, deliberate gaps in intersections or a different sun angle.

**Scenery.** Check the time between requesting a tree and entering its visible range. The distant mesh request moved from 16 to 32 m ahead of the fade. The scheduler test allows 0.5 s for generation and 0.65 s for reveal at 22 m/s. Existing four-view tree cards bridge the wait. The grass test checks which three ribbons survive as the rest collapse. Close blades stay out of the mirrors. The camera controls grass visibility within resident tiles. Car position still drives terrain and collision residency.

**Frame pacing.** The scenery scheduler shares six milliseconds of a healthy frame, with a three-millisecond floor under pressure. These are cooperative targets. A single expensive operation can still overrun them. Sustained rendering pressure can reduce internal resolution to 75% on a 720p or larger 16:9 display after scene detail reaches its minimum. Short CPU stalls do not trigger a resolution change.

## Choosing the build

We kept the first revision. Its game source matches the measured run byte for byte. It had the fewest slow world updates of the four runs, and all three captured views submitted fewer triangles than the original. Camera obstructions cleared across the tested orbits and shopfronts. The opening lines are easier to follow, though the wear looks too uniform up close.

The next revision tried stronger paint chips, cached plant placements and an additional half millisecond per frame for terrain generation. The tree queue grew to 103 jobs. Restoring the shorter terrain slice while retaining the other changes still gave 91 jobs and a 229 ms hitch. This comparison does not isolate the cause. Both experiments failed the revised comparison checks, so the release excludes those changes. In the cache trial the same throttle sequence also produced a speed of 63.5 km/h instead of 58 km/h at the moving checkpoint. The comparison rejects this mismatch, and the screenshots above use only the matched pair.

The JSON files retain their local run labels. The file named `cache-trial.json` was recorded under the label `release` before it failed. The selected source is `a8a5076`, which matches the measured `ride-current` source hash. The original source is `e26b3cf`.

The selected run still had four world updates over 50 ms and left more work queued at the finish. The longest spike occurred during roadside plant and background updates near 914 m. Profile that stretch with a hardware trace before treating the frame rate as stable. Check oblique views across the empty lot too. The repeating treetop silhouettes and equally spaced vegetation remain conspicuous there.

## Measurements

The motion figures use the 60 Hz run. The synthetic input keeps the chassis heading fixed while steering and braking, then applies the same pitch and roll oscillations to the cockpit at each test frequency. The obstruction sweep looks for a solid between the car and the displayed camera.

| Camera and road | Original | Release |
| --- | ---: | ---: |
| Automatic sideways travel | 1.39 m | 0.00 m |
| Forward and backward travel | 1.10 m | 0.20 m |
| Field of view range | 4.54° | 1.13° |
| Automatic yaw range | 13.34° | 1.52° |
| Cockpit angular speed, RMS | 47.42°/s | 7.73°/s |
| Obstructed orbits | 4 / 300 | 0 / 300 |
| Shopfront clips | 9 / 9 | 0 / 9 |
| Paint above asphalt | 25 mm | 5 mm |
| Image rows missing yellow | 51 / 190 | 0 / 190 |

Each CPU sample covers the same kilometre with a 60 km/h target. The browser trace includes garbage collection and scheduling delays. A single run per version gives a comparison for this machine. The scheduler can defer different amounts of work and the measured spikes vary between runs.

| World streaming | Original | Longer terrain slice | Cache trial | Release |
| --- | ---: | ---: | ---: | ---: |
| Median update | 7.2 ms | 6.2 ms | 6.2 ms | 6.1 ms |
| 95th percentile | 9.4 ms | 9.4 ms | 9.3 ms | 8.3 ms |
| 99th percentile | 15.2 ms | 15.4 ms | 17.5 ms | 14.1 ms |
| Longest update | 142.1 ms | 184.6 ms | 229.2 ms | 76.1 ms |
| Over 16.67 ms | 30 | 33 | 43 | 20 |
| Over 50 ms | 6 | 8 | 6 | 4 |
| Peak pending tree jobs | 54 | 103 | 91 | 56 |
| Nearest newly published tile edge | 187.9 m | 170.8 m | 167.7 m | 178.7 m |
| Late tiles within 150 m | 0 | 0 | 0 | 0 |
| New tiles during drive | 161 | 147 | 144 | 146 |
| Extra updates to empty queues after stopping | 552 | 1361 | 1248 | 919 |

The car finished all four runs without a recovery or a sampled gap in the road or near terrain. Extra updates after stopping measure background work still owed by the scheduler. A late-tile count of zero cannot detect every prop, texture or shadow appearing in sight.

| WebGPU at the checkpoints | Original | Release |
| --- | ---: | ---: |
| Standing | 1,839,258 triangles, 639 draws | 1,751,390 triangles, 639 draws |
| Approach | 1,937,810 triangles, 618 draws | 1,868,138 triangles, 620 draws |
| Cockpit | 3,475,866 triangles, 885 draws | 3,068,047 triangles, 859 draws |

These counts come from the game renderer before screenshot readback. Camera pose, visible foliage and mirror work can change the count. This machine used software WebGPU, so hardware frame rates remain unmeasured.

## Repeat the evaluation

Run from the repository root. The quick check needs the project dependencies. The full drive also needs Playwright and Chromium. On a clean development machine the following installs the browser harness locally without changing the project lockfile.

```sh
npm ci
npm install --no-save --package-lock=false playwright
npx playwright install chromium
export CHROMIUM_PATH="$(node -p "require('playwright').chromium.executablePath()")"
```

The scripts also accept `PLAYWRIGHT_MODULE` and `CHROMIUM_PATH` for existing installations. Use a new label per run.

```sh
npm run eval:drive -- --quick --label geometry
npm run eval:drive -- --label reference
npm run eval:drive -- --label candidate --against artifacts/performance/drive-reference/report.json
```

1. Reproduce the problem before changing code. The quick run drives the real camera at 30, 60 and 120 Hz, samples obstacles and road surfaces, and checks tree and grass transitions. It can run without a browser.
2. Capture a baseline on the same machine. The full run drives the one-kilometre route with Jolt, the release map, workers and a paced 60 Hz simulation. It times `World.update` only. Then a separate software WebGPU run renders the opening, approach and cockpit. The latter advances simulation at fixed steps and only draws at checkpoints.
3. Compare one change at a time. Check for lost sightlines, simultaneous gaps across stripes, missing trees at the side of the frame, exposed ground and vehicle recoveries. Inspect the PNGs in `artifacts/performance/views-<label>/` and the raw timings in `artifacts/performance/county-streaming-<label>/report.json`. The shorter report lives in `artifacts/performance/drive-<label>/report.json`.
4. Recheck the route after each change. A failure produces a nonzero exit. The comparison allows 10% variation in p95 world time and slow-update count, 5% in submitted triangles, 35% in peak pending tree work and one extra 50 ms stall. A new tile inside 150 m, missing ground, a recovery or an incomplete drain fails independently of timing. Do not accept a faster run if the visual comparison gets worse.
5. For frame pacing on a real device, add `--native` to both full runs on the same desktop with hardware WebGPU. This adds a visible 1280 × 720, 720-frame keyboard drive and reports actual frame intervals separately from callback and world CPU times. Repeat with three matched pairs on each target device. Compare median results, long frames, adapter, rendering scale, distance travelled and camera mode.

Use `--collect` with the same label to reread the saved traces without playing again. Keep the original evidence together. The camera and road thresholds are tied to this course, and the paint corridor assumes the fixed opening view. A change in camera framing needs a new visual review.
