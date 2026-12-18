# Performance and regression evidence

Independent QA owns task 02 after checkpoint 01. Tasks 08 and 11 repeat the checks after integration. The harnesses in `tools/narrative/bench*.mjs` only run offline. They add no game imports, dependencies, shipped assets or runtime work. The [compact results](performance.json) retain per-run measurements. Detailed local reports live under ignored `artifacts/narrative/bench/<label>/`.

## Speech update

The [voiced build](voices.md) adds 896 gzip bytes of static desktop code over the visual review below. Dialogue playback fetches up to 511,840 bytes across both scenes on demand. The earlier driving measurements below predate the voice changes.

## Integration check after visual review

The pre-voice Vite game build has digest `9b19d15755f28cdd22ef32e8a50e3ecfb876b5449d5516aae778d6d3b7dda8f9`. Static desktop code, CSS and HTML total 3,563,008 raw and 1,043,683 gzip bytes. The change from 1,008,547 gzip bytes is **+35,136 bytes**. This is a file census. The earlier hardware-independent browser transfer pair below used an earlier revision. The game build assertion checked Vite input names, chunk text and outputs for the reference documents, boards, timing movies and dev-only lab. The only new public files are five optional actor models and their licence.

After the last canopy shader edit the narrative suite passed again. The [review](review.md) and [sample data](evidence.json) record the opening, controls, window, seated actor, mirror, departure, later sites and ending checks. A fresh opening session using the actual built review path entered play after the menu gesture. Escape left the same position and marked the memory as seen. An earlier independent visit to the photographer rehearsal reached Greywater in the waiting state. The private review build explicitly includes QA so these links work. The release build omits the rehearsal module.

### Additional paired drives

The following are extra single passes at 60 Hz over the same 15 routes, 21.185 km per pass. They measure the simulation step, excluding rendering, audio, the event director and actor animation. All 60 drives completed. Route hashes, snow and surface wetness matched. There were no emergency collision builds or recoveries. The source-level changes since the main benchmark concern the cottage address and visual presentation. The turnout dimensions stayed the same.

| Run label | Build and configuration | Elapsed step sum | Main-thread CPU | Steps over 50 ms elapsed | Steps over 50 ms CPU |
|---|---|---:|---:|---:|---:|
| reference-drive | Original 7027de3 | 49.94 s | 42.44 s | 7 | 0 |
| last-drive | Final, 22 bays | 56.48 s | 47.94 s | 14 | 7 |
| control-drive | Final, no bays registered | 51.97 s | 46.21 s | 17 | 11 |
| registered-drive | Final, 22 bays | 49.61 s | 44.03 s | 14 | 6 |

The first pair ran candidate then original on logical CPU 1, sharing the core with a lower priority test. Ten routes were above +5% P95 and four above +10% P99. Black Fell P99 went from 5.42 to 6.55 ms. Reservoir P95 went from 0.49 to 0.44 ms. The second pair used CPU 2 in table order with the same candidate code, disabling only the turnout registration in the first pass. Five routes were above +5% P95 and four above +10% P99. Total thread time fell with registration enabled, while the four early coast drives still need a closer look. The measurements do not isolate a consistent cause for the slow steps. Scheduling, cold setup and the existing collision slices vary on this host. Per-route medians, tails and slow-step counts are in the `additionalTimingRuns` section of [evidence.json](evidence.json).

**Performance acceptance remains open.** The transfer and mean scheduling budgets passed. The CPU tails warrant investigation and ordinary frame percentiles still need interleaved runs on a real graphics adapter. No hardware FPS estimate follows from the stepped frames or the 60 Hz physics clock.

## Scope

- The frozen game is commit `7027de376194848bf59d6e044dcca7141d6b4be0`. Its selected county is `ce803dcbd44a9d757043f4217e30551102ee00362cc6b7102e99669c6a3109e3`. The isolated source tree shares the installed dependencies and public assets with the checkout. It does not copy the world, modify saves or replace a distribution.
- Node 24.22.3 on Linux runs on one logical AMD EPYC 9V74 CPU. The game build uses Vite 7.3.7 in game mode with writes disabled. The desktop code count includes the HTML, entry and game chunks, their static imports and styles. Worker, WASM, public and dynamically requested files are counted separately when the browser requests them.
- `bench-routes.mjs` runs the existing coastal, county and North Meridian fixtures in separate processes. Its loader wraps the driver and `car.step` to time the actual Touring sedan at 60 Hz. Timing excludes 120 parked settling steps. Wetness is 0.80, except for the 0.94 summit ascent. Snow is zero. The driver steers and brakes against the real graph and staged Jolt collision patches. A step is elapsed CPU-side simulation work including scheduling noise. It excludes drawing, Web Audio mixing, the director and the browser loop.
- Match path hashes and setup across runs. Cooperative collision work depends on elapsed time, so positions and total step counts can vary slightly. Report route completion, lateral error, resets and emergency rebuilds alongside timing. Treat CPU outliers as diagnostics.
- The browser uses a production build on loopback, the Keeper scenic start, rain, the usual desktop rendering settings, keyboard W and an isolated Chromium context. The HTTP server gzips text and WASM at level 6 and serves other assets unchanged. A cold and warm visit share the browser cache and clear only that context's game state. HTML is uncached, other responses get a one-hour immutable cache. First observed unpaused scene uses the existing QA entry point, without intentional story time. Audio unlock follows this boundary. HTTP body bytes served exclude headers and differ from Resource Timing transfer estimates. Local software rendering cannot certify hardware frame times.

## Baseline and regression checks

Three initial passes completed 45 drives, 63.556 km of routes in total, with no recoveries or emergency collision builds. Each pass covered Greywater, junctions in Mere City, Dunwich and Greyhaven, a remote forest track, both directions of the interchange bridge, regional bends, two terminal forks, Bracken inlet bridge, Black Fell viaduct, reservoir shore, the country Y fork and the North Meridian summit. Maximum lateral error was 0.733 m or less. The first pass had three fixed steps above 50 ms. Two passes overlapped build work on the same CPU, so their timings are excluded from any speed comparison.

The isolated baseline and integrated checkout each passed 37 maintained regression checks. These cover acceleration, steering, grip, assists, handbrake and suspension, barrier contact, recovery, camera interpolation, starter and idle, wheel foley, recorded asset hashes, mirrors, wipers, map projection and routing, indexed queries, terrain slices, worker cancellation, uploads, pooling and rendering budgets. See `regressions.json` and `contracts/` under each label. These checks exclude the separate encounter suite.

The opening handoff check replays the real Jolt inputs on coast-feeder-88, station 776, facing the sea approach at 0.96 wetness. After 90 settling steps with the brake held, 60 seconds of waiting produced zero horizontal drift. Three seconds of throttle moved the car 16.942 m with zero recoveries. This checks the physics inputs. The separate browser captures cover the cinematic clock and ignition.

An initial extra check, `tests/streaming-pool.mjs`, fails on the original checkout. It expects eight recycled meshes at capacity 900. That is the current county patch size, for which `world-resources.js` permits 32 meshes. Thirteen were returned. The failure is retained in `baseline/regressions-including-legacy-pool.json`. The maintained replacements used in the comparison are `county-grass-patches`, `vegetation-upload-ranges` and `world-lifecycle`. No test assertions or pool limits were changed.

## Repeated Jolt drives

The comparison uses a separate serial baseline (`baseline-solo`) and the frozen candidate with all 22 turnouts registered before Jolt setup. I excluded two partial trials when a geometry source changed during the run. In each accepted set all **45 of 45 drives** finished, covering 63.556 km with no recovery or emergency collision rebuild. The path digests, county, vehicle configuration, driving fixtures and physics sources matched. There were 380,419 measured baseline steps and 380,414 candidate steps. Collision work produced 2,397 and 2,396 patch rebuilds respectively.

Each cell with three timings reports the median of the three per-run P50, P95 and P99 values in milliseconds. Slow counts sum all three runs. Lateral error is the maximum across runs. These measure a fixed physics step. Browser frame times appear separately below.

| Route | Baseline P50 / P95 / P99 | Candidate P50 / P95 / P99 | Steps >50 ms | Max error, m |
|---|---:|---:|---:|---:|
| Greywater cliff road | 0.215 / 1.310 / 4.991 | 0.242 / 1.367 / 5.040 | 6 → 13 | 0.181 → 0.189 |
| Mere City street junction | 0.206 / 1.235 / 3.012 | 0.262 / 1.373 / 5.004 | 4 → 3 | 0.301 → 0.301 |
| Dunwich street junction | 0.260 / 1.432 / 5.957 | 0.298 / 1.536 / 7.725 | 3 → 1 | 0.317 → 0.323 |
| Greyhaven street junction | 0.338 / 1.595 / 5.739 | 0.318 / 1.446 / 4.820 | 6 → 0 | 0.235 → 0.235 |
| Remote forest track | 0.286 / 1.524 / 6.449 | 0.299 / 1.382 / 4.094 | 3 → 4 | 0.209 → 0.208 |
| Interchange bridge outbound | 0.153 / 1.531 / 5.494 | 0.197 / 2.013 / 8.997 | 2 → 5 | 0.180 → 0.188 |
| Interchange bridge return | 0.142 / 1.260 / 4.914 | 0.174 / 1.364 / 6.175 | 5 → 4 | 0.179 → 0.185 |
| Regional bends | 0.173 / 1.390 / 4.915 | 0.206 / 1.382 / 5.530 | 10 → 7 | 0.047 → 0.047 |
| North terminal fork | 0.117 / 1.206 / 4.180 | 0.151 / 1.232 / 4.666 | 1 → 3 | 0.095 → 0.095 |
| South terminal fork | 0.253 / 1.418 / 4.556 | 0.239 / 1.312 / 4.509 | 6 → 3 | 0.478 → 0.478 |
| Bracken inlet bridge | 0.180 / 0.545 / 2.600 | 0.187 / 0.497 / 2.792 | 3 → 0 | 0.122 → 0.122 |
| Black Fell viaduct | 0.356 / 1.700 / 5.516 | 0.417 / 2.077 / 10.640 | 10 → 7 | 0.181 → 0.181 |
| Reservoir shore | 0.203 / 0.507 / 2.805 | 0.236 / 1.003 / 2.884 | 0 → 8 | 0.212 → 0.214 |
| Country Y fork | 0.207 / 1.496 / 5.491 | 0.264 / 1.606 / 9.195 | 5 → 2 | 0.251 → 0.251 |
| North Meridian ascent | 0.229 / 1.960 / 6.799 | 0.240 / 1.871 / 6.854 | 4 → 9 | 0.732 → 0.728 |

There were 68 baseline and 69 candidate steps above 50 ms. Seven of 15 routes had a P95 increase above 5% and eight had a P99 increase above 10%. The largest P99 movement was at Black Fell, from 5.52 to 10.64 ms. The reservoir's P95 nearly doubled from 0.51 to 1.00 ms. Both changes merit a quieter repeat. The host shared a four-CPU quota with other work. The harness pinned only its own process tree to one logical CPU.

Two candidate steps exceeded 50 ms in all three passes. Both coincide with long slices in the existing staged collision builder and occurred on the original game too. Distances are last recorded 1 Hz stations.

- Greywater at about 183 m, step 1,216, took 102.7 / 142.0 / 113.0 ms before and 128.5 / 153.5 / 115.0 ms after. The highest candidate collision slice on each drive was within 0.7 ms of that step.
- Regional bends at about 1,904 m, step 6,027, took 62.9 / 93.5 / 50.2 ms. This exceeded 50 ms on only one of the three baseline passes (79.6 ms). The candidate maximum collision slice on each pass was within 0.6 ms. The additional thread-timed run produced no step over 50 ms on this route in either revision.

The nearest turnout to any sampled station on those two paths was 1.61 km and 7.57 km away respectively. The nearest to Black Fell was 17.43 km and to the reservoir 704 m. The flare extends 31 m per side. The stalls were therefore far from new apron geometry. This check does not exclude overhead elsewhere. See [turnout-specific checks](environment.md) for the separate bay drives.

An additional paired pass measured elapsed and main-thread CPU time for each step. Totals across all 15 drives rose from 59.4 to 68.0 seconds elapsed and 45.0 to 49.2 seconds of thread CPU (+9.3%). Of 6 and 21 elapsed steps over 50 ms respectively, 1 and 8 exceeded 50 ms of thread CPU. The host's CPU readings often advanced in roughly 4 ms increments, so the evidence retains totals and outliers only. One pair cannot distinguish a systematic cost from run variation. Recheck the high-percentile routes on a quiet host.

## Game build

| Game-mode output | Baseline raw / gzip bytes | Candidate raw / gzip bytes | gzip change |
|---|---:|---:|---:|
| Emitted files excluding public assets, 42 → 49 | 6,810,056 / 2,250,670 | 6,907,219 / 2,293,963 | +43,293 |
| JavaScript, 33 → 40 files | 4,194,428 / 1,232,049 | 4,288,267 / 1,274,508 | +42,459 |
| Desktop code, styles and HTML, 18 → 22 files | 3,482,585 / 1,008,547 | 3,559,079 / 1,041,610 | +33,063 |

These overlapping counts describe the build. HTTP measurements below include only requested files. The source snapshots and build settings are identified in the evidence JSON.

The browser used source digest `58c75b8d`. A later build-only check at `4ac8ade9` emitted 49 files, 6,911,235 bytes raw and 2,296,052 gzip. Desktop code and styles reached 3,562,594 bytes raw and 1,043,470 gzip, **34,923 gzip bytes above baseline**, including 1,860 above the browser snapshot. The release check inspected Vite module and asset names and emitted text for the rehearsal lab and named reference files. It passed. Public assets are outside this build-only check. The later revision did not receive another matched browser run.

## Rendered check

Chromium 156.0.8078.79 selected Google SwiftShader. Each visit used the rainy Keeper route at 480 × 270 pixels, DPR 1, third person, weather 0.83, wetness 0.94, balanced scene tier and full reflections. All four visits reached the same start coordinates. Each recorded four native frames of keyboard input with audio running, 24 physics steps, about 0.061 m of movement and zero device errors or recoveries. This tiny software run verifies loading, workload and response to input. Long distances come from independent Jolt drives.

| Measurement | Baseline fresh | Baseline revisit | Candidate fresh | Candidate revisit |
|---|---:|---:|---:|---:|
| First observed unpaused scene, ms | 84,785.5 | 91,457.8 | 93,486.3 | 91,236.9 |
| Body bytes served by then | 122,380,742 | 122,348,363 | 122,381,426 | 122,381,426 |
| Through controlled input, additional | 299,834 | 332,213 | 332,213 | 332,213 |
| Total including audio unlock | 122,680,576 | 122,680,576 | 122,713,639 | 122,713,639 |
| JS heap at readiness, bytes | 354,920,072 | 355,569,764 | 356,363,880 | 356,836,202 |
| JS heap after input, bytes | 357,199,432 | 358,941,324 | 357,721,896 | 357,465,440 |
| Three estimate at readiness, bytes | 424,710,794 | 424,710,794 | 418,997,195 | 423,191,499 |
| Three estimate after input, bytes | 428,905,098 | 428,905,098 | 423,191,499 | 423,191,499 |
| Draws / triangles / textures at readiness | 322 / 821,793 / 110 | 322 / 821,793 / 110 | 321 / 821,227 / 109 | 322 / 821,228 / 110 |
| Last driving frame draws / triangles / textures | 323 / 821,794 / 111 | 323 / 821,794 / 111 | 322 / 821,228 / 110 | 322 / 821,228 / 110 |
| Traced driving-stage CPU ms, total / largest slice | 36.4 / 12.0 | 41.1 / 12.4 | 36.6 / 11.6 | 46.2 / 19.1 |
| Frame intervals, median / P95 / P99 ms | 11,660 / 15,283 / 15,283 | 12,279 / 12,583 / 12,583 | 12,447 / 15,099 / 15,099 | 12,983 / 13,302 / 13,302 |
| Intervals above 50 ms | 4 | 4 | 4 | 4 |

Both pairs enabled the HTTP cache in the same Chromium context per pair. Neither showed useful repeat-visit savings. Three audio requests straddled the baseline readiness boundary, shifting 32,379 bytes. Comparing through audio unlock, the **extra transfer was 33,063 bytes** on each visit, 32,251 of JavaScript and 812 of CSS. No new public assets or passenger files were requested. This satisfies the 1 MB transfer target for the measured route and build.

The trace ended at 53 resident and 28 pending chunks out of the usual 121. Traced driving stages include setup before input. Three's resource estimate excludes driver overhead. Last-frame workload fell by one draw, 566 triangles and one texture. The browser did not lower its quality tier. The candidate fresh visit took 8.7 seconds longer to reach observed control, while its second visit took 0.2 seconds less. Timing variance and the software adapter prevent a startup speed claim.

All 16 frame intervals exceeded 50 ms. With four frames per visit, each P95 and P99 is simply that visit's maximum. The revisit maximum grew by 5.7%. Ordinary hardware P95 within 5%, investigation of hardware P99 growth above 10%, stalls above 50 ms and sustained GPU or browser heap growth remain open hardware checks.

**All flags off.** One additional fresh production visit with `narrative=0` on the same build reached the identical Keeper coordinates in 96,120 ms. Neither the opening nor ending layer was present. Keyboard W moved the car 0.061445 m in four frames and 24 fixed steps. Audio ran, with no errors or recoveries. Boot and last-frame draws, triangles and textures exactly matched the baseline. The same code still shipped, with 122,713,639 body bytes through audio unlock. See the `off` entry in [the measured samples](performance.json).

## Narrative costs

The director probe sampled the Greywater coast at 10 m/s and 60 Hz. Three ordinary runs each covered two simulated hours with offers passed. Three shorter runs exercised 104 seconds each with a seated photographer stub and checked the dialogue scheduler. Each run used fresh in-memory storage. No renderer, real actor, live audio device or browser storage was involved.

| Mean elapsed ms per update | First run | Second | Third |
|---|---:|---:|---:|
| Director, ordinary | 0.00068 | 0.00064 | 0.00073 |
| Nearby context, ordinary | 0.00045 | 0.00034 | 0.00042 |
| Director, photographer | 0.00366 | 0.00157 | 0.00180 |
| Nearby context, photographer | 0.00125 | 0.00080 | 0.00157 |

The director alone met the 0.5 ms mean target in this synthetic workload. Each ordinary run refreshed nearby context 33,231 times in 432,000 updates, about 4.6 Hz. The save retained 32 roads at each half-hour check and used 9,386 / 9,423 / 9,613 / 9,627 bytes. After forced collection the process heap changed by +69,048 / −29,240 / −2,080 bytes from 30 to 120 minutes. This includes the atlas, probes and JIT. It cannot establish browser retention over a long drive.

A cold synthetic control caught a 140.1 ms first terrain lookup in the vicinity of Cairn. The browser already prepares surrounding terrain during loading. Moving one ground sample into setup for the synthetic test took 215.8 ms there. No combined director and context update then exceeded 50 ms in 1,314,720 samples. Both setup and control are separate from browser boot timing.

The later `4ac8ade9` check repeated the warmed probe after changes to coastal approaches. Mean director cost remained below 0.0012 ms ordinary and 0.0068 ms with the photographer. The two-hour save used 9,625 bytes and held 32 roads. There were three isolated elapsed-time spikes in 1,314,720 samples, a 162.6 ms context update and director updates of 62.3 and 77.5 ms on different roads and passes. None repeated at the same station. Their cause is unresolved. The shared CPU, garbage collection and game work were not isolated at this granularity.

Generating the 15 contact clips individually into mono float arrays used 927,368 bytes. Breath took 60.0 / 36.5 / 35.1 ms on this shared CPU. The [audio owner's separate test](opening.md) did not reproduce the 60 ms spike. Breath took 11.58 / 9.63 / 7.85 ms before the loop change and 12.58 / 0.81 / 0.56 ms afterward, with identical samples. The later QA probe measured 55.13 / 0.56 / 0.65 ms. Repeat generation improved. First-use cost still deserves hardware tracing. The game creates these clips on demand and reuses the buffers. The probe excludes scheduling, decoding and Web Audio mixing.

## Scene samples

The lead's `take2` and `take3` development captures advance story time between individual 768 × 432 WebGPU renders. Counts belong to the rendered sample at the end of each step. Each mean times the whole `story.update` call including actor logic and nearby context. It excludes rendering and optional physics steps. These captures use different views, timings and scripted triggers. They cannot measure frame rates or the incremental GPU cost of a passenger. See [passenger checks](passenger.md) for separate CPU measurements using all five character files.

| Scene | Take 2 draws / triangles | Take 3 draws / triangles | Take 2 updates / mean ms | Take 3 updates / mean ms |
|---|---:|---:|---:|---:|
| Intro rain, `rain` | 394 / 1,457,387 | 138 / 827,703 | — | — |
| Intro bend, `bend` | 650 / 2,202,557 | 647 / 2,189,040 | — | — |
| Intro key, `key` | 195 / 991,683 | 207 / 994,084 | — | — |
| Intro sweep, `wipe` | 651 / 2,202,697 | 648 / 2,189,180 | — | — |
| Control returns, `handoff` | 536 / 1,855,353 | 536 / 1,853,154 | 1 / 2.700 | 1 / 5.100 |
| Sea approach, `sea` | 614 / 2,912,295 | 531 / 2,655,734 | 391 / 0.048 | 301 / 0.029 |
| Waiting, `waiting` | 244 / 710,296 | 249 / 705,112 | 21 / 0.600 | 20 / 0.460 |
| At the door, `request` | 323 / 1,231,927 | 315 / 1,206,912 | 219 / 0.383 | 219 / 0.584 |
| Entering, `door` | 264 / 810,722 | 265 / 803,028 | 164 / 0.720 | 164 / 0.290 |
| Seated, `seat` | 333 / 1,230,697 | 323 / 1,209,520 | 228 / 0.263 | 228 / 0.252 |
| Camera, `slr` | 292 / 1,024,352 | 283 / 1,003,552 | 931 / 0.127 | 931 / 0.110 |
| Watched, `looking` | 246 / 998,836 | 238 / 978,162 | 1,201 / 0.099 | 1,051 / 0.121 |
| Disconnection, `black` | 274 / 1,002,322 | — | 241 / 0.236 | — |

The rain and key figures document work in progress before later framing edits. The intro samples have no story updates until the handoff. A single update at handoff is insufficient to estimate an ongoing cost.

Logic-only steps in `take2` covered an exit (`postexit`, 301 updates averaging 0.224 ms), subsequent idle state (`postexit2`, 541 at 0.557 ms) and reversal (`again`, 241 at 0.182 ms). They skipped rendering. The `take2/empty` sample still had the rider aboard. Its name is insufficient evidence of an unseen departure.

## Reproduction

Use the same installed dependencies and selected public release for each revision. The following commands start in the repository root. On Linux the original measurement pins commands to CPU 3 with `taskset --cpu-list 3`. Run them serially.

```sh
base=artifacts/narrative/bench/base
mkdir -p "$base"
git archive 7027de3 src tests package.json vite.config.js index.html controller.html style.css \
  assets/source/controller-console/design.json tools/handling-course.mjs tools/car-assist-course.mjs \
  tools/world/drive-vehicle.mjs tools/world/drive-path.mjs tools/world/read-atlas.mjs \
  | tar -xf - -C "$base"
test -L "$base/public" || ln -s "$PWD/public" "$base/public"
test -L "$base/node_modules" || ln -s "$PWD/node_modules" "$base/node_modules"
node tools/narrative/bench-regressions.mjs before "$base"
node tools/narrative/bench-routes.mjs before "$base" 3
node tools/narrative/bench-build.mjs before "$base" browser
node tools/narrative/bench-regressions.mjs after .
BENCH_TURNOUTS=1 node tools/narrative/bench-routes.mjs after . 3
node tools/narrative/bench-handoff.mjs after
node --expose-gc tools/narrative/bench-director.mjs after
BENCH_COLD_GROUND=1 node --expose-gc tools/narrative/bench-director.mjs cold-ground
BENCH_THREAD=1 node tools/narrative/bench-routes.mjs before-cpu "$base" 1
BENCH_TURNOUTS=1 BENCH_THREAD=1 node tools/narrative/bench-routes.mjs after-cpu . 1
node tools/narrative/bench-build.mjs after . browser
BENCH_COLD_ONLY=1 BENCH_QUERY='qa=1&route=keeper&weather=rain&stream-trace=1&narrative=0' \
  node tools/narrative/bench-build.mjs off . browser
```

Omit `browser` for a build-only census. Browser runs use the same optional Playwright installation as the existing native profiler. Set `PLAYWRIGHT_MODULE` to an installed module and `CHROMIUM_PATH` to the browser executable if needed. On the actual desktop GPU set `BENCH_HARDWARE=1 BENCH_PAIRS=3 BENCH_FRAMES=240` for each browser command. Confirm a hardware adapter, matching viewport, travel, camera, weather, quality and no hidden tabs, recoveries, errors or device loss before interpreting percentiles. Compare at least three matching runs per configuration.
