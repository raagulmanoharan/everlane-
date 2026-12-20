# Chapter 00 · Shared foundations

## V3 verification

**Eight of nine items passed.** PERF01 still needs a physical WebGPU computer and a real phone. [The chapter register](remaining.md#00-shared-foundations) owns status. This report records what ran against the game at `d99a1fa`. Commit `c3acbe2` adds verification tools and tests. The game bundle, handling, quality settings and save format did not change during this check.

The [review data](chapter-00.json) under `v3Review` includes the exact route input and trajectory hashes, seed, settings, timing distributions, upgrade results and the browser round trip. All 12 exploration scripts, 4 exploration browser scripts and 15 narrative scripts passed. The separate settings check and full game round trip passed. The narrative suite includes the 12 checks for the performance tools.

| Work | Test and outcome | Scope |
|---|---|---|
| AUD01 | Replayed identical input on Old Crosstown Hill through 16 connected sections and five junctions. The car travelled 1,110.97 m in 87.7 seconds. Position, orientation, speed, cockpit camera, suspension, steering and wheel contacts matched at all 5,262 steps. Only Elsewhere issued the R01 dialogue cues. | Touring Jolt at 60 Hz, fixed terrain job schedule, rain, identical starting lane and a fresh world cache per mode. No impacts or automatic recovery. A manual recovery settled 4.2 mm from the safe pose in each mode. The dialogue check observes cue requests. |
| MODE01 | Loaded a journey with nine visited places, an earlier photographer ride, R01, two distinct lane saves and stored audio preferences. Drove using W, opened Places, cancelled New Journey, drove in Free Drive, then chose Continue. Places showed 9, 18 and 9. Free Drive left the recorded narrative keys byte-identical. The return restored the coastal lane, direction, prior dialogue and audio preferences. Neither switch replayed the opening. | Local release build, normal menu, Chromium WebGPU on SwiftShader. The 284.62 km prior history came from 92,734 sampled positions. The test supplied the earlier conversations. A separate [fresh journey](v3.md#integration-review) covered 0, 18 and 0 places. |
| MODE01 | Drove both modes on the matched route and tested a fresh Free Drive start. A separate checkpoint sweep made 35,909 Free Drive writes. It changed none of the 26 protected records. Both lanes restored independently. | The sweep fed the real save scheduler 959,377 stations on 25,772 roads, 10,936 stations on 48 engineered approaches to twelve sites and 17,881 trunk samples. Only the paired route used continuous vehicle simulation. |
| SAVE01 | The original West Reach code at `cad16b4` wrote a v1 story after 6.29 km of sampled coastal travel. The same origin upgraded to V3. The opening flag, R01, W01–W02, stop, sound setting and survey survived. The survey stayed in Free Drive. The story initially knew one hint and no physical visits. | Tested a retired road, safe lane restoration, a cancelled reset, an injected quota failure and a confirmed fresh slot. The original records survived. The separate upgrade from `6b0b622` retained 1,685 intervals and checked stale writers in two tabs. |

### West Reach preview

Vercel served commit `c3acbe2` as a preview at [the West Reach alias](https://everwild-exploration-git-feat-32348e-raagulmanoharans-projects.vercel.app/). A temporary access link, kept outside Git, established a session in a clean cookie jar. The page, bootstrap and main game module all returned HTTP 200. The server build was checked by deployment ID, source revision and the mode and save code in the served module. Its output filenames differed from local builds. See the deployed module hash in [the review data](chapter-00.json).

Two clean Chromium launches reached the West Reach menu, opening and coastal drive. On the second launch the visible Skip control and subsequent driving state both reported frame 3. After Escape, W moved the car 0.368 m in the short input check. Opening the map showed the driver marker and selecting Places returned zero destinations. No same-origin HTTP errors or page exceptions were reported. This test restricted network requests to the preview host. The populated mode switch ran on the local release build. Production stayed on its previous deployment.

### Measurements and limits

The [earlier audit](v3.md) records map costs, save boundaries and bundle changes. This pass added no game assets or runtime transfers. The following times are CPU milliseconds from one replay after other rendering tests stopped. The update includes the mode-specific work inside the simulation step. The complete step includes physics and scheduled terrain work.

| Measurement | Median | P95 | P99 | Maximum | Over 50 ms |
|---|---:|---:|---:|---:|---:|
| Elsewhere update | 0.0118 | 0.0967 | 0.2559 | 36.16 | 0 |
| Free Drive update | 0.0006 | 0.0011 | 0.0021 | 0.67 | 0 |
| Elsewhere complete step | 0.3199 | 2.7271 | 10.5030 | 100.45 | 4 |
| Free Drive complete step | 0.2815 | 1.5201 | 9.0758 | 153.83 | 2 |

The four and two slow steps deserve follow-up in PERF02. Repeating under concurrent software rendering increased those counts to 38 and 20 without changing the trajectory. The fixed job schedule controls terrain seam timing for the comparison. It cannot establish player frame rates.

One cold, five-frame WebGPU input check on the rainy Keeper route matched the two modes at 480 × 270. It transferred 122,404,905 bytes for Free Drive and 122,442,340 for Elsewhere through readiness, a difference of 37,435 bytes. JS heap at that point was 355.7 MB and 352.9 MB. All ten intervals exceeded 50 ms on the software adapter. In the separate three-entry browser journey, entering took 93.4, 96.9 and 173.6 seconds under varying CPU contention. These observations show why this environment cannot establish a performance delta. No physical GPU memory or frame timing was measured.

The emulated 390 × 844 phone delivered the desktop link and no game renderer. HTTP response bodies totalled 764,277 bytes for the original `e6a87ff` launch and 764,276 for the candidate. Warm visits used 2,439 bytes each. This checks the mobile entry flow only.

### Reproduce the V3 checks

Run these at the repository root with the dependencies installed, Playwright and Chromium available and Git history including `cad16b4` and `6b0b622`. The last script needs space under `TMPDIR` for a disposable build. It uses a fresh local browser profile. The game receives ordinary keyboard and menu input without a QA parameter.

```sh
node tools/run-checks.mjs exploration
node tools/run-checks.mjs exploration-browser
node tools/run-checks.mjs narrative
node tests/v3-live-journey.mjs
```

The regression suites include the [paired drive](../../../tests/v3-mode-drive.mjs), [pre-V3 upgrade](../../../tests/v3-legacy-browser.mjs) and [two-tab and long-history checks](../../../tests/v3-browser-history.mjs). The [full browser round trip](../../../tests/v3-live-journey.mjs) runs separately because it renders the game three times. Raw reports go to `artifacts/ch00`. Only the review data belongs in Git.

### Physical device acceptance

Use the commands in [Remaining PERF01 checks](#remaining-perf01-checks) for the frozen game and the candidate, plus the following for a separate same-build comparison between modes. The comparison deliberately uses the same source tree on both sides.

```sh
BENCH_HARDWARE=1 BENCH_COMPARE_MODES=1 BENCH_SCENARIO=route BENCH_PAIRS=3 BENCH_FRAMES=240 \
  node tools/narrative/bench-pairs.mjs device-modes . .
```

Inspect the selected adapter and recorded modes, every cold and warm pair, keyboard dispatch and end positions. The baseline check permits changes to `test:` scripts only in the package manifest. The runtime manifest, lifecycle scripts, lockfile and public assets still have to match. Software adapters, a switch of device, missing visits, a short drive or an insufficient phase sample cannot establish hardware performance. For a transition shorter than 100 frames, retain the individual frame times and maxima and repeat the transition. Do not present an isolated maximum as a meaningful P99. The separate phone test measures the desktop handoff. It cannot measure driving FPS.

## Original Chapter 00 baseline

The original West Reach game changes are in `8edac3b309088e45a9306d38974417b3c713933d`. The test harness updates are in `2c6637e` and `2a09d4c`. The comparison point is the previous preview at `e6a87fff3e09bde0341c6aa28c1200c076442714`. This is an internal test report with story spoilers.

**Five of the six original items closed at that revision.** All four continuity defects have regression tests. Voice loading now works across the script. PERF01 remains open until physical device measurements are available. The [chapter register](remaining.md#00-shared-foundations) owns task status. Compare the [original failures](probes.json) and [current evidence](chapter-00.json).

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
