# Story Mode V6 · Gameplay evidence

[Brief](../elsewhere-narrative/STORY_MODE_V6.md) · [Scene register](PROGRESS.md) · [Production plan](IMPLEMENTATION_PLAN.md) · [Route](ROUTE.md) · [Driving and rig results](DRIVING.md)

Internal review. Includes spoilers. The rehearsals use the branch starting at `c5b5f3e`. The comparison lane, time of day and assets match the previous West Reach build. Free Roam keeps the original county and controls. The old V3 evidence remains historical.

## Phase 5

**What changed.** In Story Mode, approach either rider in the ordinary left lane. Keep driving. The tracking shot begins as the car reaches braking distance. Steering and braking are temporary inputs to the same Jolt car. After a check for stopped wheels and door clearance, the shot moves inside. You drive again as the belt settles. You can lift your foot during the shot. Approaching in the wrong direction, missing the bay or a hazard can still prevent boarding. Drop-offs remain voluntary. Free Roam never invokes the arrival.

**What we drove.** These are in-game captures and log files. Chromium ran the menu, opening, ignition and first throttle with normal browser input. The route driver then ran accelerated fixed steps with the game's physics, director, road geometry, driving controls and audio requests. It steered, held a target speed, stopped on request for exits and looked toward the passenger at selected checkpoints. We rendered selected frames with assets warmed at each mark. Times below are story clock times. The credits lead back to live driving.

| Pass | Evidence | Observation |
| --- | --- | --- |
| Previous build | [Before](evidence/p5base.json) | Full opening, two manual stops and continued driving. 237 images, 147 through minute 20. |
| Automatic arrivals | [Both rides](evidence/p5cut.json) | Opening watched. Both arrived without driver braking, photographer at 12:20, 49.8 km/h and Stranger at 33:55, 50.7 km/h. Shutter at 14:16, first exit at 15:20, echo at 17:20. Page at 37:06. Second exit at 38:01. Return at 57:16. Continued at 58:07. 108 voice responses, none missing. House, voluntary stop and Meridian dialogue expired on this route. |
| Alternate journeys | [Both, opening skipped](evidence/p5auto.json) · [Miss first only](evidence/p5solo.json) | Physics and event checks with sparse images. The second run passed the photographer wide. No shutter or echo. The Stranger still boarded. Both continued beyond credits. |
| Refined opening and first ride | [20:01](evidence/p5final.json) | Arrived at 12:18, 49.8 km/h, no manual brake. Shutter at 14:14, departure at 15:17, echo at 17:17. 37 voice responses, none missing. |
| Follow-up with opening skipped | [58:27](evidence/p5proof.json) | Both automatic arrivals. House, cinema, Meridian and the return played. The voluntary stop expired. 104 voice responses without a missing file. The mirror angle below changed after this pass. |
| Camera follow-ups | [First 20 minutes again](evidence/p5belt.json) · [Second pickup](evidence/p5shoulder.json) | The final 20-minute drive skipped the opening. Approach at 11:34 with no driver brake. The second test deliberately started at minute 32, km 25.96 and drove through the Stranger's pickup. |
| Release path | [Replay](evidence/replay-p5.json) · [Retest](evidence/replay-p5-last.json) · [Release rehearsal](evidence/replay-p5-ship.json) · [Checks](evidence/p5checks.json) | Replay from title, skip, turn key and drive. 23 narrative, 32 phone and 12 exploration groups passed. Also checked 140 speed pairs against the two coastal windows and credits. |

**Blind review method.** Two independent visual agents were given only numbered, timecoded pictures. The second reviewed 278 samples including 165 through minute 20. Coverage concentrated on the opening, entries, exits and key transitions, about five frames per second during the rider cuts and often 34 seconds between ordinary road views. The later drive has larger gaps. Two other agents heard separate anonymous editions of 36 short reels covering the 122 cues in order with long silences condensed. A fifth reviewer saw 15 revised images and heard 12 isolated clips. A sixth viewer reviewed 27 more pictures from the follow-up drive. They confirmed the captions were clear but flagged a distracting reflection of the passenger's face, the grip near the collar and the parking brake icon over the wrist. No reviewer received the brief, source, expected reactions or the other reviews. The listening material was dry dialogue. These are observations about sampled images, performances and sequence order. They cannot certify real-time pacing, continuous animation, the cabin mix, performance on a phone or absence of every intersection. No human playtest is claimed.

| Moment | Observations across passes | Action and limits |
| --- | --- | --- |
| 00:23–00:45 | The first viewer saw an empty door and missed the key prompt. The second recognised a seat and a return to rain. | Reframed the lens, tested projected points at 24 and 60 Hz, lifted parked rear lights, gave the ignition a visible button. Kept the player responsible for the key. |
| 04:39–08:39 | The coast had already been visible. The first viewer could not always tie the familiarity question to that particular bend. The second linked the pane to the opening. | Kept the geographic reveal and the long pauses. Whether the direction lands for an unaided driver remains open. |
| 07:38–18:58 | Long identical brick frontages, a stuck speed readout in the capture and text across lamps or hands. | Reused three finishes in the surveyed 350-lot district. Kept near batching. Updated the test driver’s speed display. Raised phone captions. The fifth reviewer spotted a line through “Sorry.” We traced it to the phone minimap and moved it to the upper left throughout V6. Window repetition remains. |
| 12:20–12:36 | First pass lost the signal and missed boarding behind a nearly static dashboard. Second pass read the tracking shot but lost the grip against the coat. | Longer second hail, approach shot, look into the car, dash glance while the door moves, then follow the clasp. A follow-up flagged the tucked elbow. Changed the viewing position and webbing twist. Chest rays and a projected width check cover both model resolutions. The step through the door stays off camera. |
| 12:55–17:20 | The occupied profile looked rigid. The empty seat worked. Two listeners objected to a spoken laugh and a clipped apology. | Shoulder settling, eye lines, word-driven movement and a shared apology take. Edited [the laugh](../../public/audio/story-v6/photographer05.mp3) into the breath. The fifth reviewer found it warm and rueful. Static grip on the camera and limited facial articulation still show at close range. |
| 33:55–38:02 | Both viewers noted repeated blocking. The first listener heard the same man pitched down. The second heard a more distinct performance. | Separate [Stranger voice](../../public/audio/story-v6/stranger05.mp3), longer cabin inspection, brace and release, alternate rear angle and a look toward the mirror on exit. Same door and fastening mechanism. See the controlled sky comparison below. |
| 40:00–56:49 | Narrowing roads and the bridge conveyed loss. Some room responses sounded cut off or interchangeable. The recognition broke into three fragments. | Rephrased the performance within the V6 text, joined paired reads, eased edit points and raised the driver's reply. Last listener heard a gasp in [the recognition](../../public/audio/story-v6/reveal19.mp3). Reduced its breath tail by about 10 dB before mastering. The last mix still needs a speaker test. |
| 56:49–58:07 | Both readers connected the empty seat and Mere County framing to the first window. The full HUD weakened the title. | Preserved the return, clarified the second key and dimmed the HUD during credits while keeping controls usable. |

| Opening before | Opening after |
| --- | --- |
| ![Door in the earlier cut](evidence/p5-before-seat.jpg) | ![Seat in the new opening](evidence/p5-seat.jpg) |
| **First passenger at the glass** | **Second passenger at the glass** |
| ![Photographer](evidence/p5-first-glass.jpg) | ![Stranger](evidence/p5-second-glass.jpg) |
| **Earlier boarding cut** | **After the belt correction** |
| ![Dashboard](evidence/p5-before-dash.jpg) | ![Drawing the belt over the lapel](evidence/p5-photographer-belt.jpg) |
| **Dialogue above the passenger** | **Second departure** |
| ![Separated map and subtitle](evidence/p5-dialogue.jpg) | ![Glance toward the mirror](evidence/p5-mirror.jpg) |
| **Recognising the bend** | **Continuing drive** |
| ![Mere County](evidence/p5-return.jpg) | ![Credits over driving](evidence/p5-credits.jpg) |

**Last camera correction.** The forward lean exposed a distracting second face in the mirror. Brought the viewpoint back, advanced the hand and both belt ends together by up to 84 mm off the lapel, and cut as the grip starts coming down. The [rig regression](../../tests/story-v6-riders.mjs) checks both ends against the moving tongue and the shoulder against the coat. The [latch](evidence/p5-photographer-latch.jpg) stays close to the lower edge before [settling](evidence/p5-photographer-settled.jpg). In a deliberate glance across the moving cabin the functional brake icon can overlap the hand. It remains available during driving. The eight seconds of black before the second key are intentional.

The same viewer rechecked both corrected cuts. They found [the Stranger's grip](evidence/p5-stranger-belt.jpg) easier to see, the mirror clear of the duplicate face and both settled poses readable. They still saw open fingers and a partly cropped clasp. The last polish closes the fingers further and follows the clasp down before coming back up. A projection assertion checks the latch at 30 Hz on the rig. The photographs above precede that last pitch and finger adjustment.

The [recording check](evidence/p5levels.json) decoded every shipped MP3 to floating point. Peak sample level was −2.28 dBFS with zero samples at full scale. The shortest interval between the last sample above −36 dBFS and its scripted cut was 79 ms. The measured headroom applies to the isolated recordings. Live summing, device speaker behaviour and the perceived ends of words require listening in context.

### Ridge and buckle recheck

The final [focused drive](evidence/p5clean.json) reproduced the approach and boarding at the same upland turnout. Holding the view still and toggling scene groups narrowed the dark marks to the instanced four-view forest. The fix selects the angle at vertices and excludes the outer 12 texels of each 192-pixel tile. The [atlas test](../../tests/forest-reserve.mjs) checks that opaque foliage stays at least 16 pixels inside each tile. No tree instances were removed. Reserve, upload range and stream progress checks passed.

| Before | After |
| --- | --- |
| ![Dashes above the trees](evidence/p5-upland.jpg) | ![Filtered forest on the same approach](evidence/p5-upland-after.jpg) |
| ![Webbing drawn away from the lapel](evidence/p5-strap-final.jpg) | ![Hand over the visible red buckle](evidence/p5-latch-final.jpg) |

At 844 × 390 we counted pixels darker in green by more than 14 levels than both neighbours two rows above and below, in the lossless browser capture before JPEG encoding. Within x 106–489, y 4–99, the count went from 39 to 8. All eight remaining candidates sit at tree height. Within y 4–79 it went from 15 to zero. This is one matched approach. The last reviewer saw clean sky and a natural mirror, with the red buckle and hand visible together. The open grip and wrist angle still need work. The waiting man can be hard to pick out against the road.

### Cost of the review build

[Earlier V6](evidence/post.json) and [Phase 5](evidence/phase5.json) used the same reference station and 16 serialized throttle frames at 1080 × 499 in software WebGL 2. The comparison is between separate runs. The new measurement precedes the final camera, belt, lamp, breath and minimap adjustments. Both load zero rider models at startup.

| Measurement | Earlier V6 | Phase 5 |
| --- | ---: | ---: |
| Startup including software graphics initialisation | 60.99 s | 71.21 s |
| Bytes transferred | 62,526,359 | 62,532,023 |
| Median CPU submission | 53.80 ms | 59.65 ms |
| Final frame draw calls | 188 | 189 |
| Final triangles | 412,047 | 412,047 |
| Tracked graphics bytes at end | 135,782,020 | 135,718,548 |
| Complete dialogue library on disk | 2,011,000 B | 1,901,560 B |

The new sample was slower to start and submit. The renderer was CPU-backed with blocking readbacks. Timing variation and streaming make a single pair inconclusive. There is no measured FPS gain. Run sustained A/B drives on device before raising quality or claiming a performance win. The district survey found up to two additional distant wall groups in 13 of 44 proxy surveys. The reference station does not exercise the full district or passenger.

### Reproduce the Phase 5 drive

Use the QA build only for the route runs. Omit REEL for the smaller set of stills. Set IGNORE=photographer to exercise the wide pass. Use the regular game build for the release replay. The evidence exporter strips per-tick positions. Keep generated frames outside the runtime.

```sh
VITE_STORY_QA=1 npm run build:game
END_AT=3600 KPH=51 WATCH_OPENING=1 REEL=1 OUT=artifacts/v6/p5cut node tests/story-v6-browser.cjs --road
END_AT=1201 KPH=51 WATCH_OPENING=1 OUT=artifacts/v6/p5final node tests/story-v6-browser.cjs --road
TEST_FRAMES=16 node tests/phone-motion.cjs phase5 --reference
node tools/narrative/v6-evidence.mjs p5cut p5final phase5
```

## Prior V6 verification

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
