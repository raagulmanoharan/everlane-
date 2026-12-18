# Chapter 00 · Shared foundations

The West Reach game changes are in `8edac3b309088e45a9306d38974417b3c713933d`. The test harness updates are in `2c6637e` and `2a09d4c`. The comparison point is the previous preview at `e6a87fff3e09bde0341c6aa28c1200c076442714`. This is an internal test report with story spoilers.

**Five of six items closed.** All four continuity defects have regression tests. Voice loading now works across the script. PERF01 remains open until physical device measurements are available. The [chapter register](remaining.md#00-shared-foundations) owns task status. Compare the [original failures](probes.json) and [current evidence](chapter-00.json).

## What changed and how to check it

| Item | In the game | Evidence |
|---|---|---|
| ARC01 | After a stop or a missed moving gate, the radio waits for a fresh slowdown. It can acknowledge acceleration only after that. Previously stranded saves recover too. | Two simulations advanced the real director for 130 active minutes on an inland route. Both reached disconnection. Neither used a passenger or a scenic stop. Tests also interrupt the reply, reload and hold steady speed to rule out a false observation. |
| ARC02 | The final glass movement and credit roll retain separate progress. The same shore resumes the physical window. An inland reload waits for the coast. A different eligible shore starts the gesture again. Remaining titles can resume anywhere. | Reloads cover the approach, the fifth second, the 24-second boundary during a hazard, title, later cards and completion. The fitted glass mesh and sea mix resume without a second motor sound. The credit display restores “Mere County” at seven seconds. Driving stays unlocked. |
| ARC03 | A broken transfer no longer counts as passing a person. The first restored load has a four-second deadline. Later attempts wait for 1, 4 and 15 safe seconds and respect a longer server retry delay. If all fail, the ride stays saved while the car remains drivable. Reloading gives it a fresh retry budget. | A real Chromium request received HTTP 503. The retry and full document reload both returned 200 and restored one passenger, one belt, one 71 kg load and closed door geometry. Each resumed B07 after the interruption. B05 never repeated. The test used real sedan and rider GLBs with a load callback and scripted frames. Separate tests block downloads, expire a deadline and reject malformed data. |
| ARC04 | An unfinished account of the house remains eligible after the normal cooldown. Completion still prevents a repeat, except for the intended later callback. | Detours before F03 and F04, a reload and another visit at the actual Stillwater site passed. The return conversation happened once after reversal. |
| VO01 | Reviewed checksums generate a compact take list. Only the current phrase and its next known successor can hold a recording. Choice-dependent speech waits for the choice. Cancelling, muting and abandoning an offer release work. Only the matching passenger drives the jaw. | Chromium Web Audio played all 20 recorded takes for 49.47 seconds in total, with 20 requests, at most two outstanding and zero failed takes. The game clock stepped between lines. Automated fixtures exercise later speakers, radio, declines, slow delivery, malformed files and stale decodes. The 73 unrecorded phrases retain captions and their own chapter assignments. |

An old save that still contains a pending window deadline is eligible again at the coast. An old save already marked complete has no trustworthy record of which credits were visible. It stays complete to avoid forcing a second ending. An already erased ride cannot be reconstructed without its saved data.

## Checks on the game

| Suite | Result | Coverage |
|---|---:|---|
| Narrative | 15 / 15 | Includes interruption, save recovery, real actor assets and eight performance harness checks |
| Encounter | 26 / 26 | West Reach, cabin, controls, camera transitions and weather |
| General | 212 / 212 | The county test checked 25,772 road segments, 14,149 connected nodes and 48 merges |
| Five passenger rigs | Passed | Pass-by, door clearance, interruption, belt, mirror visibility, watched departure and cleanup |
| Tracker | Passed | 17 chapters, 66 items, 65 dependencies, 93 quotes, 12 brief sections. Browser filters and links at 390, 768 and 1,360 pixels. Workbook totals and first open link checked. |

The suites have some overlapping tests. The cast harness and the environment probes run separately without GPU drawing.

The continuous Touring Jolt test drove 1,292.8 m through the photographer encounter. A second run of the 15 narrative checks passed, with a 1,292.6 m trip. Peak tracking error was 0.127 m on both runs, with no recoveries or emergency collision builds. This is a scripted vehicle test. The browser check for failed requests separately exercises the actor and cabin. Neither is a blind visual review.

The reload test also mounted the real narrative host in a browser with the fitted sedan, real local storage and simulated coast, control and audio inputs. Five successive visits measured a glass drop of 116, 116, 116, 0 and 0 mm. The motor fired once. The visible cards continued in order across page reloads, all five appeared and the completed ending stayed complete. The host never locked driving.

The separate Chapter 15 test `tests/streaming-pool.mjs` fails at line 9 on both revisions. The fixture expects eight retained buffers and observes thirteen. QA01 still owns that discrepancy. This chapter leaves streaming limits, driving physics, road data, camera behaviour, art and public assets unchanged.

## Performance and reproduction

The default Vite build also completed its full copy step. The 1,015-file output included all five actor GLBs and 20 recordings, byte-identical to their inputs. No chapter tracker, storyboard or reference movie was found. Vite still warns about large pre-existing chunks and the browser external for the Jolt package.

The Vite game build kept the existing rendering settings. Static desktop HTML, CSS and code increased from 1,044,579 to 1,045,857 gzip bytes. That is **+1,278 bytes** across the whole chapter. The MP3 bank remains 511,840 bytes on demand. The game build excluded QA rehearsal code and narrative documentation. The new phase fields are collected only when the existing QA trace is active.

The available Chromium renderer was WebGPU on SwiftShader. Software frames took seconds. Use these results to check paths, transfer sizes and instrumentation only. No hardware FPS or GPU memory claim follows. The phone entry intentionally serves a desktop handoff.

| Cold visit | Before | Chapter 00 | What the visit established |
|---|---:|---:|---|
| Normal Play through first control | 122,529,410 B | 122,530,688 B | The full opening returned control in cockpit view. Accelerating moved the car with zero recoveries and no page errors. |
| Rainy QA route through input and audio unlock | 122,716,608 B | 122,717,886 B | Both games accepted W. Timing differed by one submitted frame. The four-frame samples contained 24 and 19 physics steps, respectively. |
| Emulated phone entry | 764,277 B | 764,276 B | The scenery loaded, the copy-link control appeared and the desktop engine stayed unloaded. |

Each row is one local browser visit per revision. Counts are compressed HTTP body bytes for the given interval. Neither full opening requested A10, the short “No.” at 20.40–21.22 seconds. The largest gaps between browser callbacks during the opening were 11.05 and 12.72 seconds. The opening skips expired phrases after a stall. This is a playback limitation on both builds. The paced audio test demonstrates that the take can play. PERF03 needs a check of the actual opening on hardware.

An additional pair used the isolated, instrumented baseline described below. In an eight-frame restored ride, both builds took the same W and C inputs at the same frame indices. The camera switched from chase to cockpit at frame five on each. The actor remained seated for all eight frames with no reported page errors.

The separate scheduler probe alternated the order of the two revisions over three pairs on the same logical CPU. Each process repeated the two-hour ordinary route and a 104-second seated fixture three times. Values below are medians of nine runs for each revision, in microseconds per update. The host was shared with other checks. Timing excludes rendering, physics, real actors and audio.

| Director only | Median before → after | P95 before → after | P99 before → after |
|---|---:|---:|---:|
| Ordinary | 0.140 → 0.161 | 0.641 → 0.751 | 1.111 → 1.322 |
| Seated fixture | 0.560 → 0.501 | 1.232 → 1.001 | 2.404 → 2.203 |

The ordinary P99 increased by 0.211 microseconds. No measured director update exceeded 50 ms. The final saves stayed at 9,625 and 1,883 bytes for these two fixtures. These numbers cannot establish whole-game frame pacing.

The short Greywater approach ended as the load began. A longer diagnostic recorded the photographer loading at submitted frame 9 and waiting on the shoulder from frame 10 onwards. It requested a single 1,842,532-byte model and no dialogue. A separate six-frame reconstruction trace stayed in reversal. Neither had page errors or a vehicle recovery.

The first 33-frame departure trial with immediate acceleration remained seated. A second trial used a 0.52 radian glance toward the driver’s side and the handbrake for 29 frames. The normal visibility rules produced `departed` on sample 23, then `idle` on sample 24. W moved the car after release. No actor state or camera safety rule was overridden. These short diagnostic visits exercise the path. A single departure frame cannot establish exit frame pacing.

### Repeat the checks

Use Node 24 and the project's pinned dependencies. The Chromium checks also use Playwright and a local Chromium binary. All test saves use isolated storage.

```sh
npm run test:narrative
node tools/run-checks.mjs encounter
node tools/run-checks.mjs quick
node tools/narrative/audit-open.mjs
node tools/narrative/ride-reload.mjs
node tools/narrative/voice/register.mjs
node tools/narrative/voice/browser.cjs
node tests/narrative-passenger.mjs --all
node tests/narrative-environment-cost.mjs
python3 tools/narrative/tracker.py
# To reproduce the extended software diagnostics on loopback
BENCH_SCENARIO=arrival BENCH_PAIRS=1 BENCH_COLD_ONLY=1 BENCH_FRAMES=16 node tools/narrative/bench-build.mjs approach . browser
BENCH_SCENARIO=exit BENCH_PAIRS=1 BENCH_COLD_ONLY=1 BENCH_FRAMES=34 BENCH_INPUTS='[[0," "],[29,"w"]]' node tools/narrative/bench-build.mjs exit-glance . browser
```

### Remaining PERF01 checks

Run from the candidate checkout on a real WebGPU computer. The helper extracts the frozen game sources in a temporary directory and verifies the shared public files and manifests. Only the phase comparison adds the three identical QA observation lines to the old tree. Use the pristine version for transfer and normal Play.

```sh
ORIGINAL=$(node tools/narrative/bench-pairs.mjs --prepare-baseline --pristine)
TRACED=$(node tools/narrative/bench-pairs.mjs --prepare-baseline)
export BENCH_HARDWARE=1 BENCH_PAIRS=3 BENCH_FRAMES=240
BENCH_SCENARIO=launch node tools/narrative/bench-pairs.mjs device-launch "$ORIGINAL" .
for phase in route arrival seated exit transition reconstruction
do
  BENCH_SCENARIO="$phase" node tools/narrative/bench-pairs.mjs "device-$phase" "$TRACED" .
done
```

For the physical Android handoff, connect a test phone with Chrome debugging enabled and forward its browser socket. The harness creates an isolated browser context. The phone does not run the desktop scene.

```sh
adb reverse tcp:4733 tcp:4733
adb forward tcp:9222 localabstract:chrome_devtools_remote
BENCH_SCENARIO=launch BENCH_PROFILE=phone BENCH_PHONE_CDP=http://127.0.0.1:9222 \
  node tools/narrative/bench-pairs.mjs device-phone "$ORIGINAL" .
```

Retain the raw per-visit traces and `pairs.json` under `artifacts/narrative/bench`. Check alternating order, cold and warm visits, adapter, seed, weather, camera, quality, key timing, start and endpoint. Extend the route when a requested segment is absent or too short. Review median, P95, P99 and repeated frames over 50 ms. Investigate P95 growth over 5%, P99 growth over 10% or a transfer increase of 1 MB. Launch observes browser animation callbacks. QA traces measure submitted game frames. Neither measures GPU execution time directly.
