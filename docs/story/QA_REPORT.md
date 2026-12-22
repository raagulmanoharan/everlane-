# Story Mode V6 · Gameplay evidence

[Brief](../elsewhere-narrative/STORY_MODE_V6.md) · [Scene register](PROGRESS.md) · [Production plan](IMPLEMENTATION_PLAN.md) · [Route](ROUTE.md) · [Driving and rig results](DRIVING.md)

Internal review. Includes spoilers. The rehearsals use the branch starting at `c5b5f3e`. The comparison lane, time of day and assets match the previous West Reach build. Free Roam keeps the original county and controls. The old V3 evidence remains historical.

## What actually ran

- **Live input.** Chromium 156 on Linux, touch viewport 844 × 390. Opened the installed game menu, enabled audio, watched the 45 s opening and tested skipping separately. All [15 opening files](evidence/opening.json) returned HTTP 200. Key off at the handoff. Pressing the ignition button started the existing engine. Applying throttle moved the physical sedan. A successful request alone cannot establish audible performance.
- **First 20 minutes.** [Accepted](evidence/accepted.json) and [ignored](evidence/ignored.json), both with a skipped opening. 17.38 and 17.55 km respectively. The first window and familiarity played on both. On the accepted run the camera fired at 768.34 s. The photographer left at 823.14 s. The same shutter returned alone at 943.14 s. No shutter or echo after refusal.
- **Middle.** [Both riders passed](evidence/miss-middle.json) in 40 active minutes. The house and engine scenes ran. The car passed the cinema early. Its lines expired. [Focused repeat](evidence/third.json) began at 1,285 s and 17.65 km. The house triggered at 22:02 and the cinema at 23:31. The Stranger boarded at the upland pull-in, spoke all 19 lines, turned the page at 2,154.20 s and left at 38:26. His first requested drop-off in an earlier run was near a junction and was vetoed. A different stop worked. A separate rig test checks kept-in-view occupants through the fade.
- **Through the ending, solo.** [Skipped film, 53 km/h target, both riders declined](evidence/full-solo.json). Accelerated Jolt run without rasterization. It crossed the new road at 40:03, triggered Meridian near km 37.7, reached the destination conversation at 47:00 and played the reveal and loss. Black at 56:49, engine off. An early E press did nothing. After a silent eight seconds and dashboard fade, the button was visible at hold age 9.6 s. Tapping it started the motor. Pane open at 57:15. Credits over driving, continuing from 58:06 until the test ended at 58:25, without any browser exception. The timeline caps the black wait at twelve active seconds so a driver can remain at the key without advancing the plot. The solo build preceded the final bay and fast-coast revisions.
- **Through the ending, both accepted.** [Full opening and both rides, 51 km/h target](evidence/driven.json). This run uses the revised pickup sites. The first window opened at 4:43. The photographer appeared at 12:20, left at 15:17 and the isolated shutter sounded at 17:18. The Stranger appeared at 33:54 and left at 37:59. The red house, voluntary stop and facility conversation expired on this drive. The return window opened at 57:16, credits appeared at 57:45, and control continued from 58:08 through 58:27. All 108 requested line responses succeeded. These times are simulation time. The pass preceded the last prop adjustments, title parking fix and brief vocal and breath edits. The two laugh timings borrow from existing pauses.
- **Regression suites.** [22/22 narrative, 12/12 exploration and 32/32 phone checks](evidence/checks.json). The older storyline tests use their original fixtures. V6 is tested against the new brief. See [driving and clearance](DRIVING.md) for handling and all 513 swept door paths at the 57 retained stops. The release build contains all 122 voice files. The QA driver, rehearsal module and documentation are excluded.
- **Scope of the drive.** After live ignition and throttle, a QA-only controller holds the lane by applying steering, accelerator and brakes to the game's Touring Jolt simulation at 60 Hz. It follows the 83 real sections with no position writes between stations. The host, camera, actor, map and climate advance in 0.1 s increments. Explicit section jumps are identified in the evidence. The full blackout uses the same return as the player. Checkpoint renders load local scenery. Between checkpoints the renderer and normal background streaming are not exercised continuously. Touch meters can retain the last live value. Tests with `NO_SHOTS` suppress rasterization entirely. These traces measure game-time progression and placement. They cannot establish hour-long frame pacing, voice timing by ear or player comprehension.
- **Map.** Tested at 1440 × 900 and 844 × 390 using Chromium and the existing chart. Known roads remain. Undriven previews recede. Destination browsing and the planner remain available in Free Roam. The test runs the map outside the 3D renderer. See [route and mode tests](ROUTE.md#reproduction-and-limits).

## Visual review

| Opening | Motor off at handoff | Coast |
| --- | --- | --- |
| [![Off-white sedan in rain](evidence/car.jpg)](evidence/car.jpg) | [![Press to turn the key](evidence/key.jpg)](evidence/key.jpg) | [![Looking across the empty passenger seat](evidence/window.jpg)](evidence/window.jpg) |
| [![Driver sees the photographer](evidence/photographer-glass.jpg)](evidence/photographer-glass.jpg) | [![Stranger at the side glass](evidence/stranger-glass.jpg)](evidence/stranger-glass.jpg) | [![Stranger in the seat](evidence/stranger-cabin.jpg)](evidence/stranger-cabin.jpg) |

| Full silence | Driver ignition | The same pane |
| --- | --- | --- |
| [![Black](evidence/black.jpg)](evidence/black.jpg) | [![Key](evidence/second-key.jpg)](evidence/second-key.jpg) | [![Window](evidence/return.jpg)](evidence/return.jpg) |
| [![Roadside board](evidence/remember.jpg)](evidence/remember.jpg) | [![Title over driving](evidence/credits.jpg)](evidence/credits.jpg) | [![Continuing](evidence/continued.jpg)](evidence/continued.jpg) |

The boards guide framing, subdued colour, interior scale and pacing. The stills are actual game frames. The older man and the Stranger use distinct faces, clothing, gestures and props. The shots favour glass, hands and the interior. Limited facial movement, repetitive settlement fronts and the synthetic performance remain visible or audible risks. The close-ups do not establish that the animation or acting convinces a fresh viewer.

**Corrections from review**

- [Ebb during a failed drive](evidence/discarded-ebb.jpg) shows a real row of buildings over the surveyed pickup position. An unloaded atlas check could not see the collision. Removed Ebb, Tideline and Long Shore from V6. Moved Greyhaven Bluff and Harbour Outlook into parcel gaps. Retained clearance, speed, line-of-sight and stationary checks. The legacy road network and Free Roam are unchanged.
- The original board was behind the returning car. The same physical [tourism board](evidence/visit.jpg) now stands at station 25. [Camera](evidence/fenwick.jpg), [road picture](evidence/photograph.jpg), [cinema](evidence/cinema.jpg), [empty frontage](evidence/empty.jpg) and [red cottage](evidence/cottage.jpg) are posed detail studies from the game. The two frontage studies use the same camera.
- The first two hidden approaches were insufficient for skipped openings above 85 km/h. Extended the surveyed cover across two consecutive Greywater sections. A separate atlas sweep checks both window events, validated save and reload, ignition, credits and continued driving across 140 combinations of first speed, full or skipped opening and return speed. These are position samples. Slow drives can reach the first hidden stretch after minute five. No speech claims a seascape inland.
- Opening replay from the title screen could strand the ignition before a prior engine state existed. The return to the title also exposed a downhill roll during suspension warm-up, which disabled the button. The car is now held stationary and the replay hands back to a manual start. The [shipping build input check](evidence/replay-ok.json) passed with touch replay, skip, ignition and keyboard throttle up to 3.61 km/h in Chromium. This test suppresses rasterization and needs no diagnostic game API. A stale saved coastal address is discarded independently of the rest of the journey.

## Matched rendering sample

[Previous](evidence/pre.json) · [V6 integration build](evidence/post.json) · [Harness](../../tests/phone-motion.cjs)

Same Linux host with four CPU cores, ANGLE/Mesa llvmpipe, WebGL 2, 1080 × 499 internal buffer, 16 serialized throttle frames, once per build, run consecutively. The QA switch `referenceStart` holds the old station 776 and legacy sky to isolate changes. This short comparison predates the final placement corrections. It does not measure the performance cost of streamed rural buildings, a loaded passenger or the final sky.

| Measure | Previous | V6 |
| --- | ---: | ---: |
| Navigation to drive API ready, s | 60.988 | 60.985 |
| Bytes transferred at capture | 62,524,776 | 62,526,359 |
| Resource entries / riders at startup | 130 / 0 | 131 / 0 |
| Tracked graphics allocations, bytes | 135,765,380 | 135,782,020 |
| Median calls / triangles | 189 / 412,047 | 188 / 412,047 |
| Median CPU submission, ms | 50.85 | 53.80 |
| Worst CPU submission, ms | 180.5 | 114.5 |
| Median synchronous readback, ms | 833.00 | 858.35 |
| Slowest readback, ms | 1,060.4 | 1,221.7 |

The last position and speed match. The median CPU sample increased 2.95 ms. Worst readback increased 161.3 ms despite fewer calls. Forced pixel readback waits on software rasterization. The sample is too small for a reliable stutter rate or a hardware FPS conclusion. The 16,640 byte allocation difference is a rendering estimate, excluding driver allocations and process memory. The [place adapter](../../tests/story-v6-geography.mjs) measured 4.82 vs 5.63 microseconds p95 in a separate warm sample of 168,036 positions per configuration, excluding geometry, rendering and physics. Browser tests were also active during that CPU microbenchmark.

## Reproduce locally

Install the repository dependencies. The browser harness needs Playwright and Chromium, with `CHROMIUM_PATH` available for a different installation. All outputs go to the ignored artifacts directory. Use a fresh browser profile. Do not serve the instrumented bundle as the public preview.

```sh
npm run test:narrative
npm run test:exploration
npm run test:phone
node tests/story-v6-sequence.mjs --coasts
node tests/story-v6-geography.mjs --bench
node tests/story-v6-map.mjs
VITE_STORY_QA=1 npm run build:game
node tests/story-v6-browser.cjs
node tests/story-v6-browser.cjs --road
node tests/story-v6-browser.cjs --road --pass
SECTION=1285,17.65 END_AT=2400 KPH=51 NO_SHOTS=1 OUT=artifacts/v6/third node tests/story-v6-browser.cjs --road
END_AT=3650 KPH=53 NO_SHOTS=1 OUT=artifacts/v6/full-solo node tests/story-v6-browser.cjs --road --pass
END_AT=3650 KPH=51 WATCH_OPENING=1 OUT=artifacts/v6/driven node tests/story-v6-browser.cjs --road
node tests/story-v6-props.cjs
TEST_FRAMES=16 node tests/phone-motion.cjs post --reference
npm run build:game
NO_SHOTS=1 OUT=artifacts/v6/replay-ok node tests/story-v6-browser.cjs --replay
```

## Outstanding acceptance

Chrome on the target MacBook Pro, physical iPhone Safari, memory pressure, Bluetooth audio and a real-time, continuously rendered hour remain unverified. Run first-time players without briefing. Ask what they thought the driver's reply and second window meant, whether they could find the next road using only signs, whether they noticed the shutter, and whether either passenger felt compulsory. No such human feedback is claimed here.
