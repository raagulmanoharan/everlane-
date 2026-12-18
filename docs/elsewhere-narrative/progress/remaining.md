# Elsewhere · Chapter work register

Internal production notes with spoilers. Game revision `8edac3b309088e45a9306d38974417b3c713933d` on `feat/west-reach-homecoming`. The twelve sections of [the main-session brief](../Elsewhere-Main-Session.txt) at `ae79e4545d4b2cb1238bdfe599fff97a1467cf5a` govern this review. The older caretaker opening and Dunwich story are outside this scope.

**Shared foundations** Five of the six items passed their checks. The [Chapter 00 report](chapter-00.md) records the four continuity repairs, voice loading and the remaining device measurements. Chapters organise production only. Players can decline every lift and keep driving.

**Review status** 15 narrative, 26 encounter and 212 general checks passed. PERF01 needs physical devices. QA01 tracks a separate failure.

## Chapter index

Choose a chapter and work down its IDs. Each task has one home. Related IDs point to shared work or a later payoff and do not add to the count. The names and sequence are editorial choices for this tracker.

| Chapter | Scope | Items | Work IDs in suggested order |
|---|---|---:|---|
| [00 Shared foundations](#00-shared-foundations) | Preparation | 6 | ARC01, ARC02, ARC03, ARC04, VO01, PERF01 |
| [01 Almost white](#01-almost-white) | Story | 3 | OP02, OP01, PERF03 |
| [02 A memory of the sea](#02-a-memory-of-the-sea) | Story | 3 | SEA01, VO03, SEA02 |
| [03 The photographer](#03-the-photographer) | Story | 6 | ARC05, RIDE01, VO02, RIDE02, RIDE03, RIDE04 |
| [04 Familiar voices](#04-familiar-voices) | Story | 3 | VO08, AIR01, ENV03 |
| [05 The fisherman](#05-the-fisherman) | Story | 2 | RIDE05, VO04 |
| [06 The schoolteacher](#06-the-schoolteacher) | Story | 4 | RIDE10, VO05, RIDE07, ENV07 |
| [07 The island remembers](#07-the-island-remembers) | Story | 6 | ENV01, ENV02, ENV04, ENV05, ENV06, ENV08 |
| [08 The reluctant passenger](#08-the-reluctant-passenger) | Story | 2 | VO06, RIDE08 |
| [09 Roads she never knew](#09-roads-she-never-knew) | Story | 3 | AIR03, VO09, AIR02 |
| [10 The last hitchhiker](#10-the-last-hitchhiker) | Story | 2 | VO07, RIDE09 |
| [11 Losing the island](#11-losing-the-island) | Story | 5 | ARC08, ARC07, END01, VO10, END02 |
| [12 Turning the key](#12-turning-the-key) | Story | 4 | ARC09, END03, END04, RIDE06 |
| [13 The final window](#13-the-final-window) | Story | 3 | ARC06, SEA03, END05 |
| [14 Cast and sound](#14-cast-and-sound) | Review | 5 | ART01, ART02, ART03, ART04, VO11 |
| [15 Driving and performance](#15-driving-and-performance) | Review | 5 | QA01, PERF02, PERF04, PERF05, QA03 |
| [16 The full journey](#16-the-full-journey) | Review | 4 | QA02, QA04, QA05, QA06 |

## How to read this file

This file is the editable task register. Close a chapter after its tasks have evidence and its chapter check passes. Review shared work in context, then close it in its home chapter. The [milestone log](README.md) records integration history. [Review notes](review.md), [voice register](voices.md), [performance report](performance.md) and [cast register](cast.json) describe the evidence available. Private story details stay in the production brief.

- **P0** risks blocking a route or losing saved story. **P1** is required for production sign-off. **P2** is refinement or a documented creative decision.
- **Fix** has a concrete failure or contract mismatch. **Missing** lacks deliverables. **Partial** needs implementation or refinement. **Verify** has a working path with outstanding acceptance checks. **Closed** requires linked evidence. A row is one work item. Voice batches count once each, regardless of how many lines they contain.
- Owners are responsible disciplines. Dependencies are task IDs for acceptance, not restrictions on starting a review. Source names without a directory refer to `src/narrative/`. Report names refer to this directory. Earlier line references describe the original 91d9091 audit. Chapter 00 names its updated files.
- Update the item in place. Keep its ID and add the revision, changed files, result, evidence path and measured runtime and transfer changes as an additional `- **Closure**` bullet. Leave unmeasured costs explicit. The lead owns the shared loop, versioned contracts and integration. Use separate files or worktrees for parallel work. Keep this register outside the runtime.

## Evidence at this revision

- The audible opening and photographer are integrated. All 93 scripted quotations match the brief, counting repetitions. The 11 opening and 9 first-ride MP3 hashes match. The other 73 lines currently use captions. The five later-production groups are window 2, four later riders 34, radio 31, bakery 1 and farewell 5.
- Four independent reviews covered progression and ending, passengers and cabin, broadcasts and geography, and performance and regression tests. Source checks and simulations do not constitute an unbriefed human playtest.
- The [Chapter 00 evidence](chapter-00.json) includes 15 passing narrative checks and live browser tests. The [opening audit](audit-suite.json) passed 12 of 12. The separate `node tests/streaming-pool.mjs` failed at line 9, with 13 retained rather than the expected 8. QA01 tracks that older mismatch.
- [Additional checks](audit-extra.json) ran all five riders in the sampled cabin harness and measured the local environment modules on CPU. The harness passed. Asset hashes match all five GLBs. Neither check establishes how the rig looks in a live drive.
- The original [additional probes](probes.json) run the actual director with synthetic frame data. Only the inland comparison advances naturally from a new save for 130 active minutes. Other probes isolate states, durations or adapter responses. No rendering, audio device, full car simulation or real network failure is inferred from them. The event named “last window” means the director requested it. The saved trace alone cannot confirm the glass moved.
- Earlier recorded costs include +36,032 bytes of static gzip, 511,840 bytes of on-demand speech and an earlier +33,063 boot bytes through unlock before voices. The route outliers are fixed-step CPU timings. Hardware FPS, GPU memory, sustained frame pacing and production listening remain open.

## Reproduction

From the game root, run the following. The Python tool validates the chapter order, task references, cue assignments, quoted text, recorded files and dependencies. Its optional workbook export uses XlsxWriter. An exported sheet is a working copy. Merge decisions back into this file before regenerating.

```sh
npm run test:narrative
node tools/narrative/ride-reload.mjs
node tools/narrative/voice/register.mjs
node tools/narrative/voice/browser.cjs
node tools/narrative/audit-open.mjs
node tests/narrative-passenger.mjs --all
node tests/narrative-environment-cost.mjs
node tests/streaming-pool.mjs
python3 tools/narrative/tracker.py
python3 tools/narrative/tracker.py --export /tmp/elsewhere-review
```

The probes describe the baseline failure modes. When fixing one, add a passing assertion to the appropriate automated suite and keep this original observation available for comparison.

## 00 Shared foundations

**Stage** Preparation

**Start** Finish PERF01 on hardware. The Chapter 00 report includes the baseline, run commands and reasons to reject a comparison.

**Chapter check** A brief stop, a final-window reload, a failed actor download and a fisherman detour all preserve the next opportunity. Additional speech loads on demand and the baseline can be repeated.

**Check result** 8edac3b · Five of six closed. The four continuity fixes and voice loader passed. Hardware results remain open. See chapter-00.md.

### ARC01 · Recover a stopped R05

P0 · Closed · §06,08 · Director · Needs – · Story continuity

- **Evidence** Originally a one-second stop during R05d stranded the 130-minute inland route at familiarity. A reply now requires a fresh observed slowdown.
- **To close** Keep an interrupted opportunity eligible. Repeat for a stop mid-line, a moving-gate timeout, a real slowdown then acceleration and a reload. No false response. The driver needs neither a scenic stop nor a passenger.
- **Inspect** director.js, tests/narrative-foundations.mjs, chapter-00.json / probes
- **Closure** 8edac3b · Both 130-minute routes reached disconnection. Stopping, moving-gate timeout, a genuine slowdown and acceleration, interruption and a legacy save passed. See chapter-00.md and chapter-00.json.
- **Files** director.js, tests/narrative-foundations.mjs, tools/narrative/audit-open.mjs
- **Cost** One existing pending flag. No new requests. Shared desktop change +1,278 gzip bytes. Individual frame cost unisolated.

### ARC02 · Resume the last window and credits

P0 · Closed · §04,09 · Director · Needs – · Story continuity

- **Evidence** The old save held a deadline until credit start. It could skip the pane after five seconds or lose the remaining roll after 26 seconds.
- **To close** Persist presentation phase and progress or defer safely to the next suitable coast. Reload before, during and after the pane, title and roll. Finish once, with control intact and no skipped credits.
- **Inspect** director.js, ending.js, window.js, index.js, tests/narrative-session.mjs, tests/narrative-foundations.mjs
- **Closure** 8edac3b · The same coast resumes the pane and card. Inland defers the pane. A different eligible shore restarts it. The completed roll stays complete. Real pane vertices, motor count and second-card text passed. See chapter-00.md and chapter-00.json.
- **Files** director.js, index.js, window.js, ending.js, tests/narrative-session.mjs, tests/narrative-foundations.mjs, tools/narrative/ride-reload.mjs
- **Cost** One temporary save object. No new media requests. Shared desktop change +1,278 gzip bytes. Individual frame cost unisolated.

### ARC03 · Protect a saved ride on load failure

P0 · Closed · §05,06,07 · Cabin · Needs – · Story continuity

- **Evidence** A failed model request used to count as a declined ride and erase the passenger and next phrase. A restored passenger now waits for safe frames and preserves progress after retry exhaustion.
- **To close** Distinguish pass, load failure and restored ride. Block a GLB request, retry on a safe frame and reload. Restore one actor, correct phrase, door, belt and weight without a duplicate greeting.
- **Inspect** passenger.js, character.js, director.js, tests/narrative-ride-retry.mjs, tools/narrative/ride-reload.mjs
- **Closure** 8edac3b · Chromium returned 503, 200, 200. The retry and reload each produced one actor, closed door, one belt, one 71 kg load and B07. Timeout, cancellation, malformed data, 429 and exhaustion passed separately. See chapter-00.md and chapter-00.json.
- **Files** passenger.js, character.js, director.js, tests/narrative-ride-retry.mjs, tools/narrative/ride-reload.mjs
- **Cost** Up to three extra GLB requests per failed restore. No new models. Shared desktop change +1,278 gzip bytes. Individual frame cost unisolated.

### ARC04 · Let an unfinished fisherman return

P0 · Closed · §07,09 · Director · Needs – · Story continuity

- **Evidence** A detour after F02 used to mark an unheard house story complete. Departure now retains the normal cooldown and keeps an unfinished account eligible.
- **To close** Keep an unfinished account retryable after a natural cooldown. Cover detours before F03 and F04, save, restore, drive past the real site, then allow the red-house callback once after reversal.
- **Inspect** director.js, tests/narrative-foundations.mjs, chapter-00.json / probes
- **Closure** 8edac3b · Detours before F03 and F04, save and restore, the actual Stillwater approach, completed account and one post-reversal callback passed. See chapter-00.md and chapter-00.json.
- **Files** director.js, tests/narrative-foundations.mjs
- **Cost** No new network or asset cost. Shared desktop change +1,278 gzip bytes. Individual frame cost unisolated.

### VO01 · Extend recording support beyond the first ride

P1 · Closed · §08,10 · Audio · Needs – · Voice and sound

- **Evidence** Previously only the opening and photographer were supported. Reviewed takes now register by checksum. All passenger speakers can animate the jaw. The 73 caption-only lines stay in their later voice chapters.
- **To close** Validate additions from the manifest. Prepare at most the next needed phrase including other riders and radio. Release aborted buffers. Test envelopes per speaker, route changes, bad files, slow network, mute and zero fetch for declined rides. Keep voice generation outside the game.
- **Inspect** lines.js, takes.js, sound.js, director.js, tools/narrative/voice/register.mjs, tests/narrative-sound.mjs
- **Closure** 8edac3b · Chromium played all 20 approved takes with 20 requests, two outstanding at most and no failures. Fixture coverage adds later speakers, radio, route changes, slow and corrupt responses, mute and declines. See chapter-00.md and chapter-00.json.
- **Files** lines.js, takes.js, sound.js, director.js, tools/narrative/voice, tests/narrative-sound.mjs, tests/narrative-director.mjs
- **Cost** 511,840 approved MP3 bytes unchanged. One current take and at most one next take. Shared desktop change +1,278 gzip bytes. Individual frame cost unisolated.

### PERF01 · Measure the actual game on hardware

P1 · Partial · §11,12 · Performance · Needs – · Performance and release

- **Evidence** Matched normal launches, route controls, phase traces and a phone handoff check are implemented. The local renderer is SwiftShader. The emulated phone shows the desktop link. Physical device tests remain outstanding.
- **To close** Add a normal launch and matched route inputs. Run baseline and release interleaved on the same computer and phone, identical seed, quality, weather and camera. Segment ordinary, introduction, loading, arrival, seated, exit, transitions and reconstruction. Record median, P95, P99 and slow frames without reducing quality.
- **Inspect** tools/narrative/bench-browser.mjs, tools/narrative/bench-pairs.mjs, tests/narrative-perf-harness.mjs, chapter-00.md
- **Files** src/main.js, index.js, tools/narrative/bench-browser.mjs, tools/narrative/bench-pairs.mjs, tests/narrative-perf-harness.mjs
- **Cost** Phase labels only on the existing QA trace. No new app assets. Real device frame times unmeasured.

## 01 Almost white

**Stage** Story

**Start** Play the opening from a cold start. Review the first eleven takes of VO02 here and the nine ride takes in Chapter 03.

**Chapter check** The car emerges through the rain in 32 seconds. Skip, replay and the real wiper return control with the correct engine state. Record time to control and voice transfer.

**Cues** A01, A02, A03, A04, A05, A06, A07, A08, A09, A10, A11

**Related** VO02, QA04

### OP02 · Refine A01–A08 at normal exposure

P2 · Partial · §03 · Cinematic · Needs – · Opening and sea

- **Evidence** The grille in A03 reads very dark. The hand briefly obscures the ignition in A06. The capture study confirms the right-hand cabin, wet reveal and one wiper stroke.
- **To close** Compare all eight shots to boards 1–2 in dark and bright rooms. Read the grille, almost-white bonnet, bend and real key contact without lifting the initial black, adding shake or changing the wiper. Preserve the 32 s rhythm.
- **Inspect** opening.md, review.md, opening.js

### OP01 · Verify the actual first launch and replay

P1 · Verify · §01,03,12 · Cinematic · Needs – · Opening and sea

- **Evidence** Eight WebGPU samples, keyboard skip, a staged recording and simulated cue interrupts exist. Real input and cold media timing remain open.
- **To close** From clean and returning saves, unlock audio, wait for the nearby scene, test all eight skips, blur and resume, muted play, settings replay with the engine off and on, deep links, both preferred views, touch and gamepad. One crank, one real sweep, no reset, no stale cues, same position until input.
- **Inspect** opening.js:44–80,141–269, src/main.js:224–240,449–479, flags.js

### PERF03 · Recheck startup with voices

P1 · Verify · §10,12 · Performance · Needs PERF01 · Performance and release

- **Evidence** Chapter 00 added 1,278 gzip bytes over the voiced preview. Both full software launches reached control but skipped A10 during a long stall. The paced audio probe played all 20 takes. Check the short reply at 20.40 s on hardware. See chapter-00.json.
- **To close** Measure release cold and warm bytes before unlock, through first control excluding deliberate story time, skipped and returning. Check A01 against the 1.8 s timeout, slow connection and blocked media. Keep required boot growth below 1 MB where practical and actors lazy.
- **Inspect** performance.md:97–121, voices.md, dialogue.json, tools/narrative/bench-build.mjs

## 02 A memory of the sea

**Stage** Story

**Start** Time both lines against the hidden coastline. Drive the short approaches and the inland alternative.

**Chapter check** The passenger glass hesitates and the sea becomes audible before it appears. The game remembers the road and direction for the silent return in Chapter 13.

**Cues** W01, W02

**Related** SEA03

### SEA01 · Fit the words and the glass before the reveal

P1 · Fix · §04 · Geography · Needs – · Opening and sea

- **Evidence** The two lines and pause take 10 s. At 12 m/s Greywater parts 83 and 102 and Peninsula Sound have about 6.5, 9.2 and 9.6 s. The short interval probe consumed both lines without opening the pane there. A later coast can still open it.
- **To close** Select enough hidden distance at actual speed or delay the cue. Cover all ten approaches in eligible directions with a speed sweep and stops. Preserve the deliberate inland voice-only path and later physical moment.
- **Inspect** places.js:8–31, director.js:398,484–493, probes.json / interval

### VO03 · Record the two window lines

P1 · Missing · §04,10 · Audio · Needs VO01 · Voice and sound

- **Evidence** W01–02 exist as timed captions. This voice connects the opening to the silent final approach.
- **To close** Keep the same woman and an unhurried pause. Fit both lines to the hidden approach and let the real sea carry the next beat. Verify on the road and in the inland fallback.
- **Inspect** lines.js:41–42, window.js

### SEA02 · Hear the sea through the moving window

P1 · Verify · §02,04 · Audio · Needs SEA01, VO03 · Opening and sea

- **Evidence** The left glass and beads move 11.6 cm, the motor hesitates and acoustic mixing exists. Static before and after frames cannot prove timing or audibility.
- **To close** Record uncut cockpit and chase passes. Hear the sea, wind and rain change before sight of water. Check closure, real door operation, no passenger overlap, one retained approach, direction and sea identity after reload. Test the inland fallback independently.
- **Inspect** window.js:9–85, sound.js, review.md, tests/narrative-approach.mjs

## 03 The photographer

**Stage** Story

**Start** Try passing, pulling over and leaving mid-request. Finish the VO02 review, then drive with him and return to the turnout alone. Start the shared cast checks here.

**Chapter check** The player keeps control through the ride. A watched passenger stays visible until a safe exit. An unseen departure leaves one shutter click and an empty seat. A later visit catches the same light.

**Cues** B03, B05, B07, B08a, B08b, B09a, B09b, B10, B11

**Related** ARC03, ART01, ART02, ART03, ART04, VO11

### ARC05 · Resume the request at the window

P1 · Fix · §05,06 · Cabin · Needs – · Story continuity

- **Evidence** A pause 0.1 s into B03 cancels it. The actor can still board and go straight to B05. The asked flag was committed when speech started.
- **To close** If safely stopped, finish or repeat the request once before entry. If moving, abort gracefully. Test pause, blur, recovery, view switch and leaving on the first syllable.
- **Inspect** director.js:284–290,361–365, passenger-encounter.js:389–394

### RIDE01 · Meet the photographer without a prompt

P1 · Verify · §02,05 · Cabin · Needs ARC05 · Five passengers

- **Evidence** B01–04 have an off-road bay, approach, one wave and a voluntary two-second stop below 3 km/h within about 7.7 m. The continuous Jolt trip used a time advance and sensor substitutes.
- **To close** Drive normally to the first offer. Check preparation beyond sight, actual braking distance, safe left side, door clearance, wrong side, pass, cooldown, stop and departure mid-entry. No blocking, auto-alignment, forced angle or braking.
- **Inspect** turnouts.js:6–31, passenger-encounter.js:284–398, tests/narrative-trip.mjs:63–121

### VO02 · Direct the existing 20 performances

P1 · Partial · §03,05,10 · Audio · Needs – · Voice and sound

- **Evidence** 11 opening cues and 9 first-ride cues play. The woman may sound young. A listener found B08 pauses formal. Its written small laugh was omitted. Jaw movement follows loudness.
- **To close** Listen blind to A01–11 and B03 through B11 in order. Review age, lift in the quote, separation of thoughts, grief, subtle laugh and driver response. Adjust or document any creative omission. Check facial timing at normal viewing distance.
- **Inspect** voices.md, dialogue.json, tools/narrative/voice

### RIDE02 · Hold B05–B10 in real driving

P1 · Verify · §05 · QA · Needs RIDE01 · Five passengers

- **Evidence** The SLR stays low. The script counts 25.65 s of settled motion before the monologue. The 104 s review movie uses a simplified drive and mirrors.
- **To close** Capture an uninterrupted real pickup and ride. Confirm silence lasts 20–40 s of actual driving after manoeuvring. Check thumb on lever, bag, gaze out, smile fading and glance back. Speech must work even if the player never turns.
- **Inspect** director.js:22–27, character.js, voices.md, passenger.md

### RIDE03 · Keep every visible passenger present

P1 · Verify · §05,07 · Cabin · Needs RIDE01 · Five passengers

- **Evidence** There are conservative camera and mirror guards, a watched fallback and a single shutter in a simulated trip. That trip used a mirror substitute.
- **To close** Hold sight in cockpit, mirrors, windscreen, chase and orbit. Switch suddenly through a wipe. Only sustained invisibility may remove B11–12. Verify one faint click, no flash or slam, empty seat, bag gone, retracted belt, condensation and continuous road sound. Otherwise gesture and leave at a voluntary stop.
- **Inspect** passenger-cabin.js:45–78, passenger-encounter.js:188–215, tests/narrative-passenger.mjs

### RIDE04 · Return to his turnout in the same light

P1 · Partial · §02,05 · Geography · Needs RIDE03 · Five passengers

- **Evidence** The remembered site produces a local glint. Thirteen coastal sites target water. Lantern and Morrow use the wet shoulder because they are inland. A headland can conceal it.
- **To close** Record a same-site revisit after leaving and saving, at dusk and in rain. Keep the water glint visible from a plausible road view. Resolve the two inland exceptions explicitly, preserve a quiet return without UI or narration.
- **Inspect** turnouts.js:9–23, variants.js:25–49,138–151, environment.md

## 04 Familiar voices

**Stage** Story

**Start** Follow the first four broadcasts from the little car to the long absence. Visit Orchard twice and listen for the bakery memory.

**Chapter check** R01–R04 respect the drive and the order of the family story. The bakery appears only on a later approach after C01, outside the player’s view.

**Cues** R01a, R01b, R01c, R02a, R02b, R02c, R02d, R03a, R03b, R03c, R04a, R04b, R04c, C01

**Related** ENV04

### VO08 · Record R01–R04 and the bakery

P1 · Missing · §08,10 · Audio · Needs VO01 · Voice and sound

- **Evidence** 13 early radio lines plus C01 are caption-only.
- **To close** Perform the little car, hands, age gap, small laugh and forty-year pause. Keep C01 local to Orchard and match the woman and researcher to the opening. Verify transitions against road noise.
- **Inspect** lines.js:94–126, director.js:46–50

### AIR01 · Validate R01–R04 in context

P1 · Verify · §06,08 · Director · Needs – · Radio and places

- **Evidence** The little car, face, family and forty-year exchanges have conditions and captions. R03 uses a broad community radius. R04 depends on hearing R03.
- **To close** Prove an ordinary quiet start, R02 on a gentle road or parked view, R03 near plausible homes, R04 later and in order. Check long pauses, no collision with a passenger, window or difficult bend, no early identity labels.
- **Inspect** director.js:176–194, places.js:188–206, lines.js

### ENV03 · Return to the Orchard bakery

P1 · Verify · §08 · World · Needs – · Radio and places

- **Evidence** C01, the familiar cinema gate, deferred placement and a forced bakery capture exist.
- **To close** Meet the site before hearing C01. Drive away while looking back, then revisit and reload. Confirm a modest bakery opposite the screen without visible spawning, signs obstructing the lane or a new road hazard.
- **Inspect** director.js:489–513, restorations.js, review.md

## 05 The fisherman

**Stage** Story

**Start** Drive past the empty bend, then try a U-turn and a detour. Record all seven lines together. Rehearse F01–F05 now and keep RIDE06 open for the second journey in Chapter 12.

**Chapter check** Only a genuine crossing prompts the correction. The cottage returns out of sight and persists. Save a first-ride example to compare with F06–F07 after the reversal.

**Cues** F01, F02, F03, F04, F05

**Related** ARC04, RIDE06, ART03

### RIDE05 · Count a real pass of the fisherman’s house

P1 · Fix · §07,09 · Geography · Needs – · Five passengers

- **Evidence** The offset is relative to current heading. Turning around at station 149 on the Stillwater road changes ahead to passed without crossing the house at station 164.
- **To close** Require a continuous crossing in the relevant direction. U-turn, reverse, approach from the far side, reset and reload should never invent a visit. Guard both F04 and F06.
- **Inspect** places.js:188–205, director.js:428–445, turnouts.js

### VO04 · Record the fisherman and his return

P1 · Missing · §07,10 · Audio · Needs VO01 · Voice and sound

- **Evidence** F01–07 are caption-only, including the two lines after reversal.
- **To close** Deliver seven natural takes in one voice. Check the delay after the empty site, the long minute of driving, recognition on the return and the final short pause.
- **Inspect** lines.js:46–54, director.js:29–32

## 06 The schoolteacher

**Stage** Story

**Start** Clear the second approach to Departure Court. Hear the repeated names and watch the same row of houses on different visits.

**Chapter check** Both approaches are safe. The teacher repeats the names, pauses and changes subject. Only the intended neighbourhood gradually loses its individual details.

**Cues** T01, T02, T03, T04, T05, T06

**Related** ART03, QA03

### RIDE10 · Clear the secondary teacher approach

P1 · Fix · §07,12 · World · Needs – · Five passengers

- **Evidence** The prior survey hit an apartment at departure_court:journey:27 near station 231 in the decreasing lane. The tested bay uses the opposite approach. The existing obstruction remains.
- **To close** Confirm the intrusion against the current atlas. Correct the fixture and matching collision footprint locally, then drive both lanes and the recovery shoulder at speed without changing the route or bay geometry.
- **Inspect** environment.md:34, tests/narrative-driving.mjs, tests/narrative-places.mjs

### VO05 · Record the schoolteacher

P1 · Missing · §07,10 · Audio · Needs VO01 · Voice and sound

- **Evidence** T01–06 are caption-only.
- **To close** Cast a credible retired teacher. Repeat the same four names after the silence, then change subject naturally. Keep the name June unaccented.
- **Inspect** lines.js:46–92, director.js:33–36

### RIDE07 · Ride with the schoolteacher

P1 · Verify · §07 · QA · Needs RIDE10 · Five passengers

- **Evidence** T01–06 and a middle-drive shelter offer exist. A forced actor test covers the repeated names and pause.
- **To close** At the real Departure Court approach after eligibility, verify a voluntary stop, register and handbag, two identical recitations with a long pause, then the weather deflection. No early identification of June. Check an ignored and a watched exit.
- **Inspect** director.js:33–36,157–171, turnouts.js, tests/narrative-director.mjs:197–206

### ENV07 · Make the Court lose individuality

P1 · Partial · §08,09 · World · Needs – · Radio and places

- **Evidence** One row of curtains and door panels changes over time. The underlying residential variation and the transition have limited visual review.
- **To close** Compare the same drive and light before, midway and late, plus an unaffected street. Distinguish gradual authored sameness from LOD and streaming faults. Keep all essential wayfinding and geometry.
- **Inspect** variants.js:198–220, environment.md

## 07 The island remembers

**Stage** Story

**Start** Test a missed display before a successful one. Revisit Orchard, Blue Hour Baths and North Meridian in different conditions, including a reload.

**Chapter check** Only witnessed changes count. A recent road appears briefly on the screen, summer stays in the pool reflection and the amber window stays in the puddle. Ordinary visits remain quiet.

**Related** ENV03, ENV07, END04

### ENV01 · Only credit a change that was presented

P1 · Fix · §06,08,09 · World · Needs – · Radio and places

- **Evidence** The director marks inconsistency and a road change before presentation. The projector can mark itself flashed before a missing road returns null. The dome probe grants evidence with no renderer attached.
- **To close** Use a local acknowledgement of successful eligible display. Exercise missing roads, unavailable GLB, off-axis and occluded views, streaming delay and valid retries. An unavailable effect cannot advance the story.
- **Inspect** director.js:517–526, variants.js:166–170, recollections.js:135–146

### ENV02 · Preserve rarity across reloads

P1 · Partial · §06,08 · World · Needs ENV01 · Radio and places

- **Evidence** Persistent variant flags coexist with temporary swam, flashed and seen state. Crackle can rearm on each exit. Rapid re-entry and reloading can repeat a supposedly fleeting change.
- **To close** Persist consumption or a deliberate bounded cooldown. Check leaving, immediately returning, save, reload, hidden tab and reinstantiation. Keep most visits quiet without permanently losing an unseen event.
- **Inspect** variants.js:154–193, meridian.js:51–84, director.js:503–527

### ENV04 · Read a recent route at the cinema

P1 · Verify · §08 · World · Needs ENV01, ENV02 · Radio and places

- **Evidence** A local speaker crackle and a bounded 384 × 192 reconstruction exist. Evidence is mainly generated geometry and forced tests.
- **To close** Drive a recognisable bend. On a later natural approach check faint directional crackle and a brief passenger-eye projection of that route. No continuous recording, arbitrary substitute road, stretched texture or unreleased canvas.
- **Inspect** recollections.js:55–147, variants.js:154–178, tests/narrative-variants.mjs

### ENV05 · Keep the baths in the reflection

P1 · Verify · §08 · World · Needs ENV01, ENV02 · Radio and places

- **Evidence** The wet apron can show water, afternoon sun and parasols for 4.65 s. A forced image exists.
- **To close** Play the revisit in motion at different view angles and quality levels. Keep sunny water and faded yellow umbrellas confined to a plausible reflection. The direct pool stays empty. No pop, floating edge or change in the world outside it.
- **Inspect** recollections.js, variants.js, environment.md, review.md

### ENV06 · Connect Meridian to the radio and puddle

P1 · Verify · §08,09 · World · Needs ENV01, ENV02 · Radio and places

- **Evidence** The closed site, disconnected equipment, slow rotating shell, local signal and wet amber reflection exist. Still images do not verify their motion.
- **To close** Approach from weak reception, park wet and dry, check the slit, shell and stationary wing. Only the puddle shows amber until the drop. Confirm no new pass and a dark, still, silent observatory after loss and reload.
- **Inspect** meridian.js:20–84, places.js:194–203, sound.js, environment.md

### ENV08 · Check the quieter alternatives

P2 · Partial · §08 · World · Needs – · Radio and places

- **Evidence** The remembered weather blend and local glint exist. A distinct set of sparse silence, light or distant-window variations is not established by the captures.
- **To close** Audit reuse of existing atmospheric effects first. Keep a small geographically credible subset that reads on repeat visits. Verify long ordinary intervals without adding a global pass, forced incident or surprise sound.
- **Inspect** return.js:30–42, variants.js, src/main.js

## 08 The reluctant passenger

**Stage** Story

**Start** Approach Old-Growth Grove before and after an inconsistency. Keep driving beyond his last request and try stopping midway.

**Chapter check** The lift is optional. The driver and passenger sound distinct, the long silences survive stopping, and he stays until a credible departure.

**Cues** P01, P02, P03, P04, P05, P06, P07, P08

**Related** ART03, VO11

### VO06 · Record the reluctant passenger and driver

P1 · Missing · §07,10 · Audio · Needs VO01 · Voice and sound

- **Evidence** P01–08 are caption-only. Two replies belong to the driver.
- **To close** Keep the previous driver voice and a separate passenger. Test pauses while parked and after driving resumes. Preserve the extended ride.
- **Inspect** lines.js:46–92, director.js:37–40

### RIDE08 · Give the reluctant passenger time

P1 · Verify · §07 · QA · Needs – · Five passengers

- **Evidence** P01–08 wait for inconsistency and a forest offer. A synthetic test covers the long silence and extended occupancy.
- **To close** Before and after eligibility at Old-Growth Grove, check no early spawn, the two driver answers, a long quiet drive and his request to stay. Stop and resume, switch views and keep him aboard past the final phrase until a safe exit.
- **Inspect** director.js:37–40,157–171, tests/narrative-director.mjs:208–221

## 09 Roads she never knew

**Stage** Story

**Start** Try braking, accelerating, driving steadily, revisiting familiar ground and choosing a new road. Compare intentional scenic stops with involuntary ones.

**Chapter check** R05–R08 respond truthfully to motion and the view. A driver who never stops, accepts a passenger or visits Meridian can still discover independent behaviour.

**Cues** R05a, R05b, R05c, R05d, R05e, R05f, R06a, R06b, R06c, R06d, R07a, R07b, R07c, R08a, R08b, R08c, R08d, R08e

**Related** ARC01, ARC07

### AIR03 · Ground R08 in a voluntary view

P1 · Partial · §06,08 · Geography · Needs – · Radio and places

- **Evidence** A null-view stop after driving triggered R08a, R08b and R08e and earned observation. Unknown is a permitted answer, but any 13 s stop can qualify. The terrain sample cannot always see walls, fog or buildings.
- **To close** Distinguish intentional observation from an obstruction or involuntary standstill. Test water, mountain and genuinely ambiguous views from the current camera. Recheck after turning, rolling away and a visibility change.
- **Inspect** director.js:179–182,409–424,496–497, places.js:131–149, probes.json / stopWithoutView

### VO09 · Record the interactive broadcasts

P1 · Missing · §08,10 · Audio · Needs VO01 · Voice and sound

- **Evidence** 18 cues in R05–R08 are caption-only. The last three alternatives describe mutually exclusive views.
- **To close** Use the established woman, researcher and a distinguishable second researcher. Record all velocity responses and all three view answers separately. Listen to matched, aborted and interrupted exchanges in motion.
- **Inspect** lines.js:94–126, director.js:51–55

### AIR02 · Tie R05–R07 to observed behaviour

P1 · Verify · §06,08 · Director · Needs ARC01 · Radio and places

- **Evidence** Deceleration and acceleration gates exist. A road is unfamiliar by the bounded recent history. Re-entering a forgotten road may look new.
- **To close** Test coasting, stop, downhill, reversal, braking, crash recovery and steady speed. Never say an unmatched line. Try known roads, a genuinely new road and a loop beyond 32 roads. Keep an independent behaviour route to R07 without a passenger or dome.
- **Inspect** director.js:122–154,179–187,409–458, tests/narrative-director.mjs

## 10 The last hitchhiker

**Stage** Story

**Start** Test an early approach and a later one after awareness. Let the driver and stranger share a long stretch of road.

**Chapter check** He never appears early. The final thought follows 30–60 seconds of settled driving. The player can keep watching or simply drive on.

**Cues** H01, H02, H03, H04, H05, H06, H07, H08, H09, H10, H11, H12, H13

**Related** ART03, VO11

### VO07 · Record the final hitchhiker and driver

P1 · Missing · §07,10 · Audio · Needs VO01 · Voice and sound

- **Evidence** H01–13 are caption-only.
- **To close** Maintain distinct voices of comparable age. Leave the long silence before H13. Check that the driver replies remain conversational without announcing the premise.
- **Inspect** lines.js:46–92, director.js:41–45

### RIDE09 · Meet the final hitchhiker late

P1 · Verify · §07 · QA · Needs ARC01 · Five passengers

- **Evidence** H01–13 require observation and at least 70 active minutes. Script tests verify the last 43 s driving pause.
- **To close** Test absent before awareness, then a genuine late approach. Hold through the driver responses, 30–60 s of settled road before H13, no imposed interpretation, no repeated ending and a safe extended ride.
- **Inspect** director.js:41–45,157–171, tests/narrative-director.mjs:223–233

## 11 Losing the island

**Stage** Story

**Start** Compare long drives with different choices, including refusals. Review the five farewell lines and test a long delay before parking.

**Chapter check** Personal experience earns a gradual 15–25 minute decline. Navigation and handling remain reliable. Darkness waits for a safe stop and the ignition remains understandable even on mute.

**Cues** D01, D02, D03, D04, D05

**Related** QA04, QA05

### ARC08 · Protect silence and attention

P1 · Verify · §03,06 · QA · Needs ARC05 · Story continuity

- **Evidence** Current minima include a 20 s coastal cue, a 6 min first lift, 4 min between major events and 8–20 min between offers. The early window may compete with initial solitude.
- **To close** Log first 5–10 quiet minutes, early memories and rides at 10–35 min, anomalies at 25–65, observation at 50–100 and independence at 80–130. Test difficult bends, crash, AFK, map and recovery. One voice sequence and one rider only.
- **Inspect** director.js:329–338,469–499,594–647, index.js:70–86

### ARC07 · Earn the arc on different routes

P1 · Verify · §06,09 · Director · Needs ARC01 · Story continuity

- **Evidence** Nine internal phases, bounded road memory and alternate evidence paths exist. Scripted clocks can bypass natural attention, path repetition and missed offers.
- **To close** Record separate non-forced drives with no passengers, no dome, inland, a repeated district, out-of-order encounters and many refusals. Prove relationship, observation, independence and attachment precede decline. No ending on time alone.
- **Inspect** director.js:122–216,529–572, tests/narrative-director.mjs

### END01 · Stage the decline over a lived drive

P1 · Partial · §06,09 · Director · Needs ARC07 · Loss and return

- **Evidence** The 15–25 active minute timer, lettering, curtains, minor buildings, ambience, weather and cabin changes exist. New rider offers stop at the phase boundary. The staging has no full-drive evidence.
- **To close** Show earned onset and progressive loss, including an appropriate taper in opportunities, terrain last in the distance and cabin details late. Compare the same route in chase and cockpit, rain and clear. Keep the road, signs, map, collision, handling and feedback usable.
- **Inspect** director.js:469–474,529–572, variants.js:198–220, index.js:70–78

### VO10 · Record D01–05

P1 · Missing · §09,10 · Audio · Needs VO01 · Voice and sound

- **Evidence** The five farewell lines have no takes.
- **To close** Preserve the woman and researcher, space between rain and sea and long pause before the loss of recognition. Leave the source disconnect unannounced and the last window entirely silent of speech.
- **Inspect** lines.js, director.js, ending.js

### END02 · Make disconnection safe and readable

P1 · Verify · §09,12 · Cabin · Needs – · Loss and return

- **Evidence** D01–05, a post-farewell pause, a 1.5 s settled gate, simulated breath and a 5.7 s key hint exist. Near-black may resemble a freeze when muted.
- **To close** Drive onward without stopping, then test a slope, crash, restart, coast to rest and a safe park. Never brake for the player. Check subtle cabin feedback while muted, controls, hint and actual key using keyboard, touch and controller. No medical cue or death text.
- **Inspect** ending.js:26–53, director.js:529–572, tests/narrative-key.mjs

## 12 Turning the key

**Stage** Story

**Start** Restart with two different driving histories. Revisit the fisherman’s bend, comparing the first pass from Chapter 05 with the restored red house.

**Chapter check** The lights, dashboard, road and a remembered detail return in sequence. The world survives a reload, Meridian stays dark and the eligible fisherman recognises his house only once.

**Cues** F06, F07

**Related** VO04, ENV06

### ARC09 · Protect personal history across sessions

P1 · Verify · §06,09,12 · Director · Needs ARC02, ARC03 · Story continuity

- **Evidence** Separate versioned keys, a 32-road limit and local aggregates exist. Tests cover selected save points. A long session can evict roads or interrupt a phrase.
- **To close** Exercise quota errors, bad data, tab close, old saves, storage off, resuming each actor, an evicted road and pending variants. No raw movement history, invented discovery, broken county save or double event.
- **Inspect** flags.js:1–24, director.js:12–155, tests/narrative-session.mjs

### END03 · Reveal a personal place on restart

P1 · Partial · §09 · Cinematic · Needs END02 · Loss and return

- **Evidence** The current restart uses one fade. Weather recalls a remembered place immediately. A personal road is selected on a later eligible launch. Headlamps still depend on live conditions.
- **To close** Stage headlights, dashboard, road, then a discernible personal detail in the same session. Compare two different histories. Keep the real starter, no second ignition, forced relocation or changed geography.
- **Inspect** ending.js:26–53, return.js:8–42, src/main.js:577–579

### END04 · Retain the reconstructed world

P1 · Verify · §09 · Director · Needs ARC09, END03 · Loss and return

- **Evidence** Bounded preferences, personal weather and deferred return exist. A forced restart and isolated new-visit location were sampled.
- **To close** Test a favourite stop, repeated road, different weather, rider traces and an inland history across normal relaunches. Respect explicit starts and saves. Verify researchers stay silent, the dome remains dark and optional fisherman and free driving survive the final roll.
- **Inspect** return.js, director.js:475–482,529–572, meridian.js

### RIDE06 · Prove both fisherman journeys

P1 · Verify · §07,09 · QA · Needs ARC04, RIDE05, END03 · Five passengers

- **Evidence** Early and middle invitations and F01–07 have scripted coverage using supplied house signals. No complete natural return has been demonstrated.
- **To close** Drive a valid reservoir approach. F03 anticipates the empty bend, F04 follows it, F05 comes a driving minute later. Leave, restore the red cottage out of view, reload and revisit. After reversal allow F06–07 only once when passing the restored house.
- **Inspect** director.js:29–32,157–171, restorations.js, tests/narrative-director.mjs:237–281

## 13 The final window

**Stage** Story

**Start** Return to the earlier coast in both directions. Test a different coast, disabled memory, reloads and continued driving after the title.

**Chapter check** The pane moves without a voice or figure. The sea arrives before the view. The credits finish once across reloads and the road remains open indefinitely.

**Related** ARC02, SEA01, QA05

### ARC06 · Respect the memory flag at the end

P1 · Fix · §04,09,12 · Director · Needs ARC02 · Story continuity

- **Evidence** Originally memory-off committed credits without the pane. Chapter 00 now defers the window and preserves a suspended save. Verify the full ending and memory flag matrix here.
- **To close** Define the fallback when memory is off. Keep the unseen moment eligible when re-enabled. Exercise ending alone, memory alone, both off and cross-flag saves without a hang or duplicate roll.
- **Inspect** director.js:475–485, index.js:12–16, probes.json / coast

### SEA03 · Recognise the final coast

P1 · Verify · §04,09 · QA · Needs SEA02, ARC02, ARC06 · Opening and sea

- **Evidence** The director prefers the earlier approach and direction, then permits another coast after seven minutes. Timed credits and a silent pane are integrated.
- **To close** Return first from the wrong direction, then the remembered one. Also try an inland-only history and a much later coast. Hear the sea first, no voices, figure or forced view. Leave breathing room before the title, keep driving after it.
- **Inspect** director.js:312–324,475–482, window.js, ending.js

### END05 · Finish actual credits

P1 · Partial · §09,10 · Lead · Needs ARC02 · Loss and return

- **Evidence** The current 24 s roll has five lines including place and vendor credits. It has no recorded sign-off against contributors and asset notices.
- **To close** Reconcile actual authorship, voice, character, tools, materials and notices with the release build. Check discreet title, readable timing, uninterrupted steering, accessibility, save and resume, and no repeated roll.
- **Inspect** ending.js:11–12,54–62, public/credits.html, cast.json

## 14 Cast and sound

**Stage** Review

**Start** Work on each rider during their chapter. Compare all five together and listen to every recording batch against the same engine and weather mix.

**Chapter check** The five riders read as different people at road and cabin distances. Gestures, seat contacts, exits and exports pass on target hardware. Voices remain intelligible without masking the world.

**Related** VO02, VO03, VO04, VO05, VO06, VO07, VO08, VO09, VO10

### ART01 · Differentiate the five adults

P1 · Partial · §05,07,10 · Character · Needs – · Blender and cabin

- **Evidence** All five have Blender pipelines and GLBs. Two pairs share facial ancestry and heights span only about 1.67–1.70 m. The teacher looks young with a short coat. The brown jacket can merge into scrub.
- **To close** Compare each silhouette at roadside, medium range and seated in dark rain. Refine age, hair, garment cut, shoes and props. Retain the photographer’s stubble, cord collar and recognisable SLR across LODs. Save matched images for all five.
- **Inspect** characters.md:60–81, cast.json, tools/narrative/characters

### ART02 · Finish gestures, posture and exits

P1 · Partial · §05,07,10 · Character · Needs – · Blender and cabin

- **Evidence** Common motion clips cover the main actions. Normal exit reverses entry. Sampled fit does not cover soft straps, cloth self-contact or every pose between samples.
- **To close** Review full-speed and slow motion from both sides, on slopes. Fix planted steps, reach, duck, stow, natural slouch, breath, look, speech gestures, sitting weight and a credible stand and walk away. Check wrists, fingers, straps, basket and register throughout.
- **Inspect** character.js, passenger-encounter.js, characters.md, passenger.md

### ART03 · Fit, load and release all five safely

P1 · Verify · §05,07,10,12 · Cabin · Needs ART02 · Blender and cabin

- **Evidence** Real hinges, belt, buckles, glass, motor and passenger mass exist. All-rider tests are sampled at Greywater. A waiting person has no independent vehicle collider.
- **To close** Rehearse all five at representative rail, wall and verge bays in both views. Check head, shoulder, knee, foot, door arc, wipers, restraints and subtle mass on camber. Rush the bay, roll off, crash and recover without clipping, ejection, retained mass, input locks or handling changes.
- **Inspect** passenger-cabin.js, passenger-encounter.js, src/vehicle-jolt.js:189–194, tests/narrative-passenger.mjs:317–343

### ART04 · Validate exported assets on the target renderer

P1 · Verify · §10,11,12 · Character · Needs ART01, ART02 · Blender and cabin

- **Evidence** The source and licence register and measured triangle counts exist. Hardware decode cost, visible LOD changes and compression quality remain open.
- **To close** Rebuild from the recorded source. Check units, pivots, normals, invisible mesh, materials, clips, prop parenting, deformation and lightweight collision guards. Report 12–25k near, 4–8k medium, 1–2k far, mostly 1K maps, bytes, decode, VRAM and reuse or document each exception.
- **Inspect** cast.json, characters.md, tools/narrative/characters, character.js

### VO11 · Review the live mix and foley

P1 · Verify · §03,05,08,10 · Audio · Needs VO02 · Voice and sound

- **Evidence** Web Audio decoded the first 20 takes and measured pan. Device listening, mouth movement, unobtrusive foley and later bank levels remain unjudged.
- **To close** Review current clips now and repeat for every new bank. On headphones, laptop and phone, check cabin and exterior, closed glass, footsteps, cloth, hinge, buckle, shutter, breathing, rain, starter, idle, impact and skid. Verify separate dialogue, radio and effects gains, anonymous captions and silent play. No score.
- **Inspect** sound.js:110–244, foley.js, tests/narrative-sound.mjs, voices.md

## 15 Driving and performance

**Stage** Review

**Start** Use the baseline from preparation. Resolve the pool assertion, isolate slow frames and run the same route and weather tests with story features enabled and disabled.

**Chapter check** Record the 15 route comparisons, first-sound cost, long-session memory and driving regressions. Investigate missed budgets on actual hardware without reducing quality.

**Related** PERF03, ART04

### QA01 · Resolve the existing streaming test mismatch

P1 · Fix · §12 · QA · Needs – · Performance and release

- **Evidence** The separate test failed again with 13 retained buffers versus 8 expected. Size 900 is the county case, capped at 32. This predates the narrative work and is outside the 12 current tests.
- **To close** Establish intended capacity for each mode. Align the implementation and test with that contract, exercise actual overflow, reuse and disposal and rerun on both builds. Keep the test meaningful.
- **Inspect** tests/streaming-pool.mjs:9, src/world-resources.js:33, performance.md

### PERF02 · Isolate long physics and rendering frames

P1 · Verify · §12 · Performance · Needs PERF01 · Performance and release

- **Evidence** Prior fixed-step comparisons found 7 of 15 routes over +5% P95 and 8 over +10% P99. Steps over 50 ms went from 68 to 69. These are physics timings. Cause remains open.
- **To close** Repeat the 15 routes including Black Fell, reservoir, Greywater at 183 m and regional bends at 1,904 m. Separate collision slices, streaming and scheduler time. Target ordinary hardware frame P95 within 5%, investigate P99 over 10% and remove repeatable new stalls over 50 ms.
- **Inspect** performance.md:50–78, performance.json, tools/narrative/bench-routes.mjs

### PERF04 · Trace update cost and the first sounds

P1 · Verify · §10,12 · Performance · Needs PERF01 · Performance and release

- **Evidence** Synthetic scheduling means met the 0.5 ms target. Earlier probes saw 162.6 ms context, 62–78 ms director and 55–60 ms first breath outliers. Attribution in the live loop remains unknown.
- **To close** Instrument audio preparation, location query, director, physics, worker and streaming costs on device. Report mean director below 0.5 ms per frame and trace any repeat spike through the real first drive and transitions.
- **Inspect** performance.md:125–140, tools/narrative/bench-director.mjs

### PERF05 · Soak the caches through repeated encounters

P1 · Verify · §10,12 · Performance · Needs PERF01 · Performance and release

- **Evidence** A bounded update design, one actor, pooling and local effects exist. Sustained browser heap, GPU and decode behaviour remain unmeasured.
- **To close** Log heap, GPU estimates, draws, triangles, textures, requests, active voices and actor ownership through long drives, aborted requests, back navigation, weather, opening replays and all releases. Verify no sustained growth, eager cast, duplicate scene or permanent extra pass.
- **Inspect** index.js, passenger.js, variants.js, tests/narrative-environment-cost.mjs

### QA03 · Rerun the full regression matrix

P1 · Verify · §12 · QA · Needs QA01, RIDE10 · Performance and release

- **Evidence** 12 current narrative checks passed. Prior runs include 26 legacy, 212 quick and 37 contracts, with overlapping scope. The default suite omits device, all-rider and environment-cost passes.
- **To close** Repeat suites on candidate and baseline. Drive coast, junctions, Greyhaven, bridges, forest and summit. Check fixed step, steering, tyres, suspension, handbrake, barriers, recovery, camera, audio, starter, wipers, weather, map position and minimap, terrain, indexed queries, workers, pooling, collisions and adaptive quality.
- **Inspect** tools/run-checks.mjs:29–33, tools/narrative/bench-regressions.mjs, audit-suite.json

## 16 The full journey

**Stage** Review

**Start** Exercise independent flags and real controls, then give unbriefed players a fresh save. Keep their first interpretations separate from the production notes.

**Chapter check** The story remains optional and understandable on supported devices. Record unresolved issues, supporting evidence, licences, captures and build costs before release sign-off.

**Related** RIDE06, END05

### QA02 · Test flag isolation and production boundaries

P1 · Verify · §01,11,12 · QA · Needs ARC06 · Performance and release

- **Evidence** Seven flags, dev-only rehearsals and a separate save exist. Legacy caretaker and other isolated lab routes still exist intentionally.
- **To close** Run each switch independently, all off and mixed resume states. Confirm normal driving, saves, no old story leaking into a normal visit and no dev controls or storyboard media in production. Verify isolated inspect, force, advance, preview, pickup, variant, ending and reset tools.
- **Inspect** flags.js, lab.js, director.js:653–729, src/main.js:187–200,707

### QA04 · Run an actual input and accessibility pass

P1 · Verify · §03,05,09,12 · QA · Needs – · Performance and release

- **Evidence** Desktop simulation and key rehearsal exist. Mobile, real controllers, portrait and sound-off comprehension still need device checks.
- **To close** Verify keyboard, touch, controller, disconnect and reconnection, audio permission denial, phone rotation, safe areas, caption contrast and size, pause, background and resume during opening, pickup, mirror, collision and the dark restart. Ensure the live map stays usable.
- **Inspect** src/game-ui.js, opening.js, ending.js, tests/narrative-opening.mjs

### QA05 · Test the story without explaining it

P1 · Verify · §01,02,06,09,12 · Research · Needs ARC07, SEA03, END04, RIDE03 · Performance and release

- **Evidence** Technical tests and briefed review cannot establish whether people infer the private premise or want to pick someone up.
- **To close** Use unbriefed players for uninterrupted 90–150 minute or longer drives including refusals, watching continuously and avoiding the dome. Record their words before any explanation. Can they infer the sibling bond, independent choices, reversal and last window? Check solitude and surprise without requiring one reading, missions or forced control.
- **Inspect** Elsewhere-Main-Session.txt:8–18,100–104,254, review.md

### QA06 · Maintain the release evidence and handoff

P1 · Partial · §10,11,12 · Lead · Needs QA02, QA03, QA04, QA05, PERF02, PERF03, PERF04, PERF05, VO11, ART04 · Performance and release

- **Evidence** An integration log, registers, two review movies, reproducible tools and local captures exist. Clips are studies. There is no full release sign-off.
- **To close** At each milestone record roles, interfaces, files, costs, licences and tests. Before sign-off refresh registers, attach a playable build with uncut captures and compare boards and baseline. Review every remaining task and exception. Exclude private docs, references and tools from the game.
- **Inspect** README.md, cast.json, evidence.json, director.md, tools/narrative/voice/README.md
