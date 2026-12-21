# Phone driving · Keeping the road in view

**Runtime** `2f5baba` on `feat/west-reach-homecoming`. Chapter 15, PERF02 and PERF09. Also covers PERF01 and QA04. The tests use the shipping game locally and separate CPU replays. Physical iOS acceptance remains open.

## 555 m along the coast, 62 km/h

| Earlier phone run | Updated phone run |
|---|---|
| ![Earlier run with missing road edges and barriers](../mobile-streaming/coast.jpg) | ![Same stretch with edge paint, guardrails and ground cover](coast.jpg) |

The earlier [software WebGL recording](../mobile-streaming/run.json) had **five** detailed tiles at 554.8 m. The new [recording](render.json) had **36** at the equivalent sample. Both follow the same touch controller along the same coast road. The earlier build predates the last county memory changes. Use the paired CPU runs below for a controlled source comparison.

Over **1,051 m** the phone profile rendered 664 more frames after the start sample. The per-update ground counter stayed at zero. The car reached the end without a spontaneous graphics loss, tab crash or vehicle recovery. A deliberately forced WebGL disconnect after the finish paused the game, saved and stopped audio. The final image still has road, trees and both barriers. There were 27 live tiles versus three at the earlier finish. The new run ranged from 24 to 49 resident tiles. The queue counter still showed 27 pending entries, including any in-flight work and potential duplicates before filtering. Distant detail can still trail the car.

| Earlier end of drive | Updated end of drive |
|---|---|
| ![Earlier recording with the road absent](../mobile-streaming/exit.jpg) | ![Updated wet road and retaining walls](exit.jpg) |

Peak sampled Three.js memory increased from 131.0 MB in the sparse recording to 138.8 MB while retaining nearby detail. This is a coverage gain with a memory cost. The Linux software renderer took 744 s after first control for the new run. Other QA jobs ran concurrently. Neither recording measures device FPS, total process memory or thermal behavior.

[Departure](start.jpg) · [First bend](bend.jpg) · [Earlier finish](../mobile-streaming/exit.jpg) · [Updated finish](exit.jpg)

## What changed

- The scenery scheduler now shares the phone renderer's 30 Hz target. A normal 33 ms interval previously forced the minimum budget as if the phone had missed a desktop deadline. Routine maintenance still gets a 3 ms window. An approaching gap or a backlog larger than one row can use up to 5 ms. Generation yields cooperatively. A long individual step can still exceed its window.
- When the graphics queue refuses another frame, a phone can use up to 2 ms to advance the single private terrain generator. No second job, submission, render, simulation step or timer is added. The next ordinary frame checks that the result is still wanted. A stale or cancelled result is released. Driving still publishes at most one tile per frame.
- Keep a 7 × 7 target. Each new arrival retires the farthest unneeded tile once the reserve is full. The previous phone retention grid allowed up to 81 resident tiles. The central road comes first, including during a turn. A late Crosstown kit now replaces occupied tiles individually instead of clearing every fallback street together.
- Static understory roots retain their packed matrix and tight bounds when the population is unchanged. Only changed slots need an upload, including any earlier writes the renderer has yet to consume. Mutable roots still update. The village path and town style tests now skip roots outside the civic frontage. No tree species, scenery tiers, screen resolution, car physics, control mappings or chapter content were removed.

## Isolated world updates

[Measurements including the intermediate attempts and runtime hashes](world-updates.json) compare `ec9ef30` with `2f5baba`. The same Chromium build used the same county, phone textures, 7 × 7 target, phone tree range and tree workers. Both used the common atlas delivery for this pair. We advanced the actual release route by a fixed distance per update and fed a 33.333 ms interval into the adaptive scheduler. No raster, input, sound, physics or waiting for vsync in this test. This isolates CPU work and coverage. It cannot establish phone FPS. Timings are single passes and subject to GC, worker and host variability.

| Test | Total CPU wall time inside world updates | p95 | p99 | Updates over 16.67 ms | Checks missing detail within 128 m | Updates missing ground under the car |
|---|---:|---:|---:|---:|---:|---:|
| Coast, 1,750 updates at 0.60 m | 5.88 → 4.65 s | 4.7 → 5.0 ms | 7.8 → 6.2 ms | 5 → 3 | 0 → 0 of 31 | 0 → 0 |
| Coast, 601 updates at 1.75 m | 2.19 → 3.02 s | 5.0 → 6.3 ms | 10.1 → 9.7 ms | 2 → 2 | 9 → 0 of 13 | 0 → 0 |
| Crosstown, 900 updates at 0.60 m | 3.26 → 5.28 s | 5.7 → 8.2 ms | 10.8 → 20.2 ms | 2 → 12 | 16 → 0 of 18 | 24 → 0 |

The normal coastal replay consumed 21% less total world-update time. The faster replay prepared 115 tiles versus 93 and reduced publications inside 150 m from 71 to 12. The final high-step pass still had a 68 ms outlier. At Crosstown the deferred kit arrives after the synchronous test preload. This intentionally stresses the handoff. Normal game entry also waits for the kit when starting there. Retaining the existing street avoids visible holes but increases the cost of the overlap. The town queue was still draining after 600 additional updates. Slicing the worst town work is an open performance item.

The exact vertical ray at the first Crosstown station missed a shared edge even with the tile resident. The two separately rounded Float32 meshes are 64 m apart in local origin. In the [compact phone atlas test](world-updates.json) rays 0.00001 m either side hit distinct road meshes at heights differing by less than 0.000001 m. The profiler keeps this exact miss and the two probe heights. It only classifies a seam if both sides hit different meshes within 1 mm vertically and the tile under the car exists. A missing tile fails the phone test even if a distant road proxy is present. During that additional run under concurrent software rendering, all 900 car updates had ground but 10 of 18 checks found late surrounding detail. Its wall times include host contention.

We repeated both routes using the compact mobile atlas without concurrent game sessions. All 31 coast probes and all 18 town probes had complete nearby detail. No car update lost its tile. The p95 and p99 world-update times were 5.0 and 8.2 ms for the coast, 8.4 and 16.0 ms for Crosstown. The longest town step took 71.5 ms. This repeat confirms coverage and leaves scene preparation spikes open.

## Input, memory and regression checks

- [WebKit on Linux, iPhone 13 layout](webkit.json) passed a skipped opening, touch acceleration to 50.4 km/h, map pause and return at 54.8 km/h, browser chrome resize, portrait and landscape. The actual WebGL2 view remained visible. [Driving](webkit-drive.jpg) · [Portrait](webkit-portrait.jpg) · [Landscape again](webkit-landscape.jpg)
- [96 MiB V8 old-space takeoff](takeoff.json) covered 82.9 m, peaked at 57.4 km/h and retained 90.3 MB of JS after explicit collection. Peak sampled Three.js resources were 128.8 MB. This exercises input and Jolt with draw calls suppressed. Old space is one part of a Chromium process. Renderer counters and JS backing storage can overlap.
- A second 1.05 km touch run suppressed WebGL draws, with a 128 MiB V8 old-space limit. The [parent](drive-before.json) finished with 14 tiles. An [intermediate build](drive-interim.json) kept more roads visible but reached 60 sampled tiles. The [final run](drive-final.json) sampled 42–49 tiles, finished with all 49 and recorded zero late ground updates. Peak tracked graphics were 137.6, 153.7 and 153.7 MB respectively. Bounding tile count did not reduce that peak. The final run overlapped part of the software-rendered drive. Wall times cannot be compared.
- [Phone suite](phone-suite.json) passed 29 checks including the new deadline, publication, immutable plant and upload checks. [Mobile entry](entry.json) passed all 16. [Scenery replay](reversal.json) covered 12.98 km with 40,778 tree identity comparisons, reversal and return. This last test substitutes GPU objects and uses the desktop reserve.
- The supplemental settlement and fog fixtures failed on the parent revision too. The canvas double lacked linear gradients. Two existing facade batches extend below the ordinary footing. The test now checks their distinct lower edges and the planted area's maximum reach. The seeded dry town's density was 0.01353. A paired clear control now checks the density contribution, with the original 0.014 floor verified in explicit rain. The reversal test previously spent the entire synthetic deadline reading the clock. It now requires one actual publication per update before comparing priorities. These tests passed on rerun. The runtime weather and facade assets are unchanged.

## Reproduction

With the project dependencies, Chromium, Playwright and Linux WebKit installed, run from the repository root. The phone route test accepts `GAME_DIST` for an alternate build directory.

```sh
npm run build:game
node tools/run-checks.mjs phone
node tests/mobile-entry.cjs
node tests/iphone-webkit.cjs
TEST_OLD_SPACE_MIB=96 node tests/phone-road-run.cjs --takeoff
TEST_OLD_SPACE_MIB=128 node tests/phone-road-run.cjs --drive-only
TEST_OLD_SPACE_MIB=128 node tests/phone-road-run.cjs --render --kilometre
node tests/settlements.mjs
node tests/fog-town.mjs
node tests/scenery-streaming.mjs

export PROFILE_MOBILE=1 PROFILE_SCENARIO=drive-start PROFILE_FRAME_PRESSURE_MS=33.333 PROFILE_PHASE_TIMINGS=0
PROFILE_SHARED_ATLAS=1 PROFILE_START_ID=coastal-departure PROFILE_DISTANCE=1050 PROFILE_STEP=.6 node tools/profile-county-streaming.cjs coast
PROFILE_SHARED_ATLAS=1 PROFILE_START_ID=coastal-departure PROFILE_DISTANCE=1050 PROFILE_STEP=1.75 node tools/profile-county-streaming.cjs pressure
PROFILE_SHARED_ATLAS=1 PROFILE_START_ID=crosstown PROFILE_DISTANCE=540 PROFILE_STEP=.6 node tools/profile-county-streaming.cjs town
PROFILE_START_ID=crosstown PROFILE_DISTANCE=540 PROFILE_STEP=.6 node tools/profile-county-streaming.cjs town-compact
```

Use `PROFILE_PROJECT` to point the same profiler at the pre-change checkout. The guard for 49 live tiles and continuous ground deliberately rejects the old build. Inspect the trace even on failure.

## Still open

Reproduce the reported black screen on the affected iPhone and check Safari process memory, GPU resets, frame percentiles and heat after at least 15 minutes of rain, town driving and a passenger transition. Repeat on a budget Android phone. Check the full intro, backgrounding and photo resume. The Linux runs establish the resource and residency behavior only. Release acceptance and production remain unchanged.
