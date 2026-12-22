# Elsewhere · V3 work archive

**Superseded by [Story Mode V6](../STORY_MODE_V6.md).** Use the [current scene register](../../story/PROGRESS.md) and [QA report](../../story/QA_REPORT.md). Counts below are historical.

**90 open** · 19 closed · 17 chapters. Game `f6bdb1d`. Story spoilers follow. Players can go anywhere.

**Open P0 checks** [MAP04](remaining.md#map04--close-spoilers-across-the-route-and-driving-interfaces) Close spoilers across the route and driving interfaces

[Work register](remaining.md) · [V3 brief](../Elsewhere-Implementation-Plan-V3.md) · [Acceptance cases](#acceptance-cases) · [Evidence](v3.md) · [Workbook](Elsewhere-Chapters.xlsx)

Edit the register and run `python3 tools/narrative/tracker.py --sync`. This index follows that file. **Verify** means the implementation still needs acceptance evidence.

| Chapter | Open | Next open item |
|---|---:|---|
| [00 Shared foundations](#chapter-00) | 1 | PERF01 · Measure the actual game on hardware |
| [01 Almost white](#chapter-01) | 8 | OP02 · Review the continuous pullback at normal exposure |
| [02 A memory of the sea](#chapter-02) | 3 | VO03 · Record the two window lines |
| [03 The photographer](#chapter-03) | 6 | RIDE01 · Meet the photographer without a prompt |
| [04 Familiar voices](#chapter-04) | 4 | VO08 · Record R01–R04 and the bakery |
| [05 The fisherman](#chapter-05) | 2 | VO04 · Record the fisherman and his return |
| [06 The schoolteacher](#chapter-06) | 4 | VO05 · Record the schoolteacher |
| [07 The island remembers](#chapter-07) | 6 | ENV02 · Preserve rarity across reloads |
| [08 The reluctant passenger](#chapter-08) | 3 | VO06 · Record the reluctant passenger and driver |
| [09 Roads she never knew](#chapter-09) | 4 | AIR03 · Ground R08 in a voluntary view |
| [10 The last hitchhiker](#chapter-10) | 3 | VO07 · Record the final hitchhiker and driver |
| [11 Losing the island](#chapter-11) | 6 | ARC08 · Protect silence and attention |
| [12 Turning the key](#chapter-12) | 5 | ARC09 · Protect personal history across sessions |
| [13 The final window](#chapter-13) | 3 | SEA03 · Recognise the final coast |
| [14 Cast and sound](#chapter-14) | 7 | ART01 · Differentiate the five adults |
| [15 Driving and performance](#chapter-15) | 19 | PERF02 · Isolate long physics and rendering frames |
| [16 The full journey](#chapter-16) | 6 | QA02 · Test flag isolation and production boundaries |

## Chapter 00

**[Shared foundations](remaining.md#00-shared-foundations)** · Run PERF01 on a physical WebGPU desktop and a phone. Use chapter-00.md for the pinned builds, interleaved runs and rejection criteria. Device availability does not block Chapter 01.

**Evidence so far** [f6bdb1d](phone-motion/README.md) Passed 32 phone checks, a WebKit drive and the first kilometre of touch input. FPS on a physical iPhone remains open. [3359571](mobile-clarity/README.md) passed 31 phone, 17 narrative and 12 exploration checks. Hardware acceptance remains open. [2f5baba](mobile-pacing/README.md) adds phone coverage and CPU data. PERF01 still needs hardware. c3acbe2 · Eight of nine closed. The four continuity fixes and on-demand speech retain their original evidence. Matched driving, a populated WebGPU mode switch and two generations of browser migration passed. Only PERF01 remains open. See chapter-00.md and chapter-00.json. At a38d392, [PERF09](phone/README.md) enables on-device play. The earlier copy-link limitation now applies to unsupported browsers. [V6 open work](../../story/PROGRESS.md#west-reach-open-work) WR12 records start, memory and audio on the target devices. [V6 cast review](../../story/QA_REPORT.md#west-reach-cast) · V6 retains separate mode slots and replaces all 122 recordings. Browser title replay, skip, manual ignition and throttle passed. Device resume is outstanding.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| [PERF01](remaining.md#perf01--measure-the-actual-game-on-hardware) · Measure the actual game on hardware | P1 | Partial | Performance | – | – |

## Chapter 01

**[Almost white](remaining.md#01-almost-white)** · Listen to all thirteen lines on a cold start with motion enabled. Compare the bonnet, the empty seat and the title to the [single-take study](trial/README.md). Keep the nine ride performances in Chapter 03.

**Evidence so far** [f6bdb1d](phone-motion/README.md) WebKit skipped into a running engine, reached 55.3 km/h and resumed after the map. The latest optical run covers driving only. [3359571](mobile-clarity/README.md) played the opening with all 13 speech requests in WebKit and sharpened the first map. [2f5baba](mobile-pacing/webkit.json) passed after skipping on WebKit. [f3463bf](mobile-streaming/README.md) passed the WebKit handoff to driving after both watching and skipping, with the engine running. Physical iPhone acceptance remains open. [8317ecc](iphone-drive/README.md) covers an accessible retry after graphics loss during the opening and a full rendered kilometre after skipping. [7f890d4](driving-memory/README.md) adds touch driving beyond the opening handoff and a graphics loss check. [bf2336b](recordings/README.md) ties recorded rain and wiper strokes to the title and opening and simplifies the touch controls at handoff. [79f490e](lowcloud/west-start.jpg) introduces the control labels at the opening handoff. [1694eaa](lowcloud/README.md) replaces the title layer with a loop filmed inside the sedan. The earlier [b8c35c3 title](storm/README.md) releases its canvas and audio on entry. The West Reach touch test passed New Journey and Skip. A single 32 s path replaces the eight cuts. Both voices, the destination exchange and yellow captions are in the game. The 17 narrative checks passed, including a simulated renderer stall. The earlier first-bend drive and 18 route checks still stand. Live results and outstanding hardware review are in [Trial two](trial/README.md). [Phone entry](phone/README.md) passed opening and skipping by touch. The abc0c9d layout check prevents a second title during the menu fade. [Phase 5](../../story/QA_REPORT.md#phase-5) V6 now holds for the key after the seat and road shots. [V6 scene direction](../../story/QA_REPORT.md#scene-direction) Full and skipped openings ran in Chromium. Confirm the opening on a phone speaker. [V6 open work](../../story/PROGRESS.md#west-reach-open-work) WR04 checks the voices from the first interview. WR13 compares watch, skip and replay. [V6 cast review](../../story/QA_REPORT.md#west-reach-cast) · All 15 opening cues share the same two room voices as the later conversation. Playback and skip passed. Check first sound on iPhone.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| [OP02](remaining.md#op02--review-the-continuous-pullback-at-normal-exposure) · Review the continuous pullback at normal exposure | P2 | Verify | Cinematic | – | – |
| [OP01](remaining.md#op01--verify-the-actual-first-launch-and-replay) · Verify the actual first launch and replay | P1 | Verify | Cinematic | – | – |
| [PERF03](remaining.md#perf03--recheck-startup-with-voices) · Recheck startup with voices | P1 | Verify | Performance | – | PERF01 |
| [MAP01](remaining.md#map01--let-the-first-bend-reveal-only-its-surroundings) · Let the first bend reveal only its surroundings | P1 | Verify | Map and navigation | C | SAVE01 |
| [MAP02](remaining.md#map02--learn-roads-at-speed-without-seeing-through-hills) · Learn roads at speed without seeing through hills | P1 | Verify | Memory and persistence | C | MAP01 |
| [MAP03](remaining.md#map03--recognise-a-place-before-naming-it) · Recognise a place before naming it | P1 | Verify | World design | C | MAP02 |
| [MAP04](remaining.md#map04--close-spoilers-across-the-route-and-driving-interfaces) · Close spoilers across the route and driving interfaces | P0 | Verify | Map and navigation | C | MAP03 |
| [MAP05](remaining.md#map05--end-the-opening-with-the-destination-question) · End the opening with the destination question | P1 | Verify | Narrative systems | D | OP01 |

## Chapter 02

**[A memory of the sea](remaining.md#02-a-memory-of-the-sea)** · Time both lines against the hidden coastline. Drive the short approaches and the inland alternative.

**Evidence so far** SEA01 passed 78 scripted approach cases. The window voices, spatial mix and view from a moving car still need review. [Phase 5](../../story/QA_REPORT.md#phase-5) V6 retains the physical window and the hearing-before-seeing line. [V6 scene direction](../../story/QA_REPORT.md#scene-direction) Both window events passed 140 coastal speed combinations. Review the echo at display speed. [V6 open work](../../story/PROGRESS.md#west-reach-open-work) WR08 tests whether the predicted turn can be seen when the reply plays. [V6 cast review](../../story/QA_REPORT.md#west-reach-cast) · The revised mix preserved the first and last window. Try both coast approaches on a physical phone.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| [VO03](remaining.md#vo03--record-the-two-window-lines) · Record the two window lines | P1 | Missing | Audio | – | VO01 |
| [SEA02](remaining.md#sea02--hear-the-sea-through-the-moving-window) · Hear the sea through the moving window | P1 | Verify | Audio | – | SEA01, VO03 |
| [MEM01](remaining.md#mem01--remember-a-region-without-setting-a-destination) · Remember a region without setting a destination | P1 | Verify | Narrative systems | C | MAP03 |

## Chapter 03

**[The photographer](remaining.md#03-the-photographer)** · Try passing, pulling over and leaving mid-request. Finish the VO02 review, then drive with him and return to the turnout alone. Start the shared cast checks here.

**Evidence so far** [f6bdb1d](phone-motion/README.md) The touch drive showed the first bearing with the photographer waiting at 47.1 s from first throttle, with 3D calls suppressed. [3359571](mobile-clarity/README.md) offers the photographer after 45 seconds of driving on Headland Approach. Both continuous stop and pass ran without advancing the director clock. This replaces the former memory-first timing. RIDE13 passed a stop and pass at The Narrows, including driver input during boarding and return to the saved view. [Pickup evidence](photographer/README.md#a-voluntary-pickup-at-the-narrows). ARC05 passed the interruption tests. The sampled Phase D journey reached the changed baths. At 75e5ca4 the director found him on both exits and the Jolt driver could stop or pass. See [pickup and camera checks](photographer/README.md). A continuous unscripted ride with normal audio and mirrors remains open. [Phase 5](../../story/QA_REPORT.md#phase-5) V6 now takes the photographer on a safe approach and preserves the wide-pass alternative. [V6 scene direction](../../story/QA_REPORT.md#scene-direction) The revised wrist, console clearance and automatic pickup passed the fitted rig checks. Review case contact at speed. [V6 open work](../../story/PROGRESS.md#west-reach-open-work) WR02 covers case weight, wrist, strap, belt and the later shutter. [V6 cast review](../../story/QA_REPORT.md#west-reach-cast) · V6 pickup triggered without braking. Fine grip, floor and restraint checks passed. Check the new dashboard move, mirror and buckle at full speed.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| [RIDE01](remaining.md#ride01--meet-the-photographer-without-a-prompt) · Meet the photographer without a prompt | P1 | Verify | Cabin | – | ARC05 |
| [VO02](remaining.md#vo02--direct-the-existing-22-performances) · Direct the existing 22 performances | P1 | Partial | Audio | – | – |
| [RIDE02](remaining.md#ride02--hold-b05b10-in-real-driving) · Hold B05–B10 in real driving | P1 | Verify | QA | – | RIDE01 |
| [RIDE03](remaining.md#ride03--keep-every-visible-passenger-present) · Keep every visible passenger present | P1 | Verify | Cabin | – | RIDE01 |
| [RIDE04](remaining.md#ride04--return-to-his-turnout-in-the-same-light) · Return to his turnout in the same light | P1 | Partial | Geography | – | RIDE03 |
| [PATH01](remaining.md#path01--drive-one-complete-discovery-journey) · Drive one complete discovery journey | P1 | Partial | Lead integration | D | MAP04, MAP05, MEM01, RIDE04 |

## Chapter 04

**[Familiar voices](remaining.md#04-familiar-voices)** · Follow the first four broadcasts from the little car to the long absence. Visit Orchard twice and listen for the bakery memory.

**Evidence so far** The cue inventory and regional hints have checks. Hearing the four broadcasts in context and returning to the bakery remain open. [V6 scene direction](../../story/QA_REPORT.md#scene-direction) Both pickups, the page and observer responses ran. The voluntary stop and restart now have separate evidence. [V6 open work](../../story/PROGRESS.md#west-reach-open-work) WR05 checks whether a driver could actually see the film from the road. [V6 cast review](../../story/QA_REPORT.md#west-reach-cast) · Each V6 role has a fixed reference. The driver remains distinct from the room interviewer in the final listening panel. Verify on device.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| [VO08](remaining.md#vo08--record-r01r04-and-the-bakery) · Record R01–R04 and the bakery | P1 | Missing | Audio | – | VO01 |
| [AIR01](remaining.md#air01--validate-r01r04-in-context) · Validate R01–R04 in context | P1 | Verify | Director | – | – |
| [ENV03](remaining.md#env03--return-to-the-orchard-bakery) · Return to the Orchard bakery | P1 | Verify | World | – | – |
| [MEM02](remaining.md#mem02--return-to-the-cinema-and-baths-as-ordinary-places) · Return to the cinema and baths as ordinary places | P1 | Partial | Narrative systems | E | MEM01, ENV03 |

## Chapter 05

**[The fisherman](remaining.md#05-the-fisherman)** · Drive past the empty bend, then try a U-turn and a detour. Record all seven lines together. Rehearse F01–F05 now and keep RIDE06 open for the second journey in Chapter 12.

**Evidence so far** RIDE05 passed the station, U-turn and interruption tests. Witness the cottage, then check the optional second ride after reconstruction.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| [VO04](remaining.md#vo04--record-the-fisherman-and-his-return) · Record the fisherman and his return | P1 | Missing | Audio | – | VO01 |
| [SITE01](remaining.md#site01--trace-the-wharf-and-gauge-house-from-the-road) · Trace the wharf and gauge house from the road | P1 | Partial | World design | E | PATH01, RIDE05 |

## Chapter 06

**[The schoolteacher](remaining.md#06-the-schoolteacher)** · Drive the repaired approach to Departure Court. Listen for the repeated names and watch the same row of houses on different visits.

**Evidence so far** RIDE10 passed six Jolt drives. Review sightlines, passenger clearance and the changing neighbourhood from both directions.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| [VO05](remaining.md#vo05--record-the-schoolteacher) · Record the schoolteacher | P1 | Missing | Audio | – | VO01 |
| [RIDE07](remaining.md#ride07--ride-with-the-schoolteacher) · Ride with the schoolteacher | P1 | Verify | QA | – | RIDE10 |
| [ENV07](remaining.md#env07--make-the-court-lose-individuality) · Make the Court lose individuality | P1 | Partial | World | – | – |
| [SITE02](remaining.md#site02--find-the-winter-garden-and-departure-court-out-of-order) · Find the winter garden and departure court out of order | P1 | Partial | World design | E | PATH01, RIDE10 |

## Chapter 07

**[The island remembers](remaining.md#07-the-island-remembers)** · Test a missed display before a successful one. Revisit Orchard, Blue Hour Baths and North Meridian in different conditions, including a reload.

**Evidence so far** ENV01 passed isolated depth and delayed display checks. Verify rarity and the actual images under rain on return visits. [V6 scene direction](../../story/QA_REPORT.md#scene-direction) The empty site, restored cottage, cinema and facility use real county addresses. Check a human return to the plot. [V6 open work](../../story/PROGRESS.md#west-reach-open-work) WR06 keeps the gate stable and tests the cottage on an unprompted return. [V6 cast review](../../story/QA_REPORT.md#west-reach-cast) · The V6 house needs a previous pass. The cinema requires the screen in view. Fixed studies, projected points and trigger runs are separate evidence. Natural return remains open.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| [ENV02](remaining.md#env02--preserve-rarity-across-reloads) · Preserve rarity across reloads | P1 | Verify | World | – | ENV01 |
| [ENV04](remaining.md#env04--read-a-recent-route-at-the-cinema) · Read a recent route at the cinema | P1 | Verify | World | – | ENV01, ENV02 |
| [ENV05](remaining.md#env05--keep-the-baths-in-the-reflection) · Keep the baths in the reflection | P1 | Verify | World | – | ENV01, ENV02 |
| [ENV06](remaining.md#env06--connect-meridian-to-the-radio-and-puddle) · Connect Meridian to the radio and puddle | P1 | Verify | World | – | ENV01, ENV02 |
| [ENV08](remaining.md#env08--check-the-quieter-alternatives) · Check the quieter alternatives | P2 | Partial | World | – | – |
| [SITE03](remaining.md#site03--audit-the-twelve-landmark-approaches-and-quieter-roads) · Audit the twelve landmark approaches and quieter roads | P1 | Partial | World design | E | PATH01, MAP03 |

## Chapter 08

**[The reluctant passenger](remaining.md#08-the-reluctant-passenger)** · Approach Old-Growth Grove before and after an inconsistency. Keep driving beyond his last request and try stopping midway.

**Evidence so far** Declining a lift still allows independence. Review the full ride, including voluntary stops and a watched exit.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| [VO06](remaining.md#vo06--record-the-reluctant-passenger-and-driver) · Record the reluctant passenger and driver | P1 | Missing | Audio | – | VO01 |
| [RIDE08](remaining.md#ride08--give-the-reluctant-passenger-time) · Give the reluctant passenger time | P1 | Verify | QA | – | – |
| [SITE04](remaining.md#site04--keep-an-unfamiliar-journey-optional) · Keep an unfamiliar journey optional | P1 | Verify | Narrative systems | E | PATH01, RIDE08 |

## Chapter 09

**[Roads she never knew](remaining.md#09-roads-she-never-knew)** · Try braking, accelerating, driving steadily, revisiting familiar ground and choosing a new road. Compare intentional scenic stops with involuntary ones.

**Evidence so far** R06 cancels on the wrong road or direction. A previous traversal survives history eviction. Judge the timing of the unfamiliar-road conversation while driving. [V6 scene direction](../../story/QA_REPORT.md#scene-direction) The first unfamiliar road ran at 40 minutes. The research room reacts to the driver while control stays live. [V6 open work](../../story/PROGRESS.md#west-reach-open-work) WR07 tests North Meridian at speed. WR10 compares the stopped and moving mix. [V6 cast review](../../story/QA_REPORT.md#west-reach-cast) · V6 now tests twelve projected turns at 25, 50 and 75 km/h. An early crossing can correctly miss the line. Review moving visibility.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| [AIR03](remaining.md#air03--ground-r08-in-a-voluntary-view) · Ground R08 in a voluntary view | P1 | Partial | Geography | – | – |
| [VO09](remaining.md#vo09--record-the-interactive-broadcasts) · Record the interactive broadcasts | P1 | Missing | Audio | – | VO01 |
| [AIR02](remaining.md#air02--tie-r05r07-to-observed-behaviour) · Tie R05–R07 to observed behaviour | P1 | Verify | Director | – | ARC01 |
| [MEM03](remaining.md#mem03--recognise-a-road-june-never-took) · Recognise a road June never took | P1 | Verify | Narrative systems | E | MEM01, AIR02 |

## Chapter 10

**[The last hitchhiker](remaining.md#10-the-last-hitchhiker)** · Test an early approach and a later one after awareness. Let the driver and stranger share a long stretch of road.

**Evidence so far** Early access did not trigger research. Later offers and silence after reversal passed scripted checks. Verify the night and rain variations. [V6 scene direction](../../story/QA_REPORT.md#scene-direction) The V6 Stranger uses a roadside camera, a page reaction and a matched empty seat. Review collar motion and gaze. [V6 open work](../../story/PROGRESS.md#west-reach-open-work) WR01 and WR03 cover the V6 Stranger’s page reaction, hands and phrasing. [V6 cast review](../../story/QA_REPORT.md#west-reach-cast) · V6 follows the Stranger and the research facility. Both ride and no-ride paths reached the reveal. Retest the late collar, hand contact and facility from a moving car.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| [VO07](remaining.md#vo07--record-the-final-hitchhiker-and-driver) · Record the final hitchhiker and driver | P1 | Missing | Audio | – | VO01 |
| [RIDE09](remaining.md#ride09--meet-the-final-hitchhiker-late) · Meet the final hitchhiker late | P1 | Verify | QA | – | ARC01 |
| [SITE05](remaining.md#site05--visit-north-meridian-early-and-late) · Visit North Meridian early and late | P1 | Verify | Narrative systems | E | PATH01, RIDE09 |

## Chapter 11

**[Losing the island](remaining.md#11-losing-the-island)** · Compare long drives with different choices, including refusals. Review the five farewell lines and test a long delay before parking.

**Evidence so far** The browser restored the old journey at 45% decline. Play through the loss of contact without advancing the clock. [V6 scene direction](../../story/QA_REPORT.md#scene-direction) Blackout and sound decay ran. The offline listen check verifies 7.6 seconds inside the eight-second hold. [V6 open work](../../story/PROGRESS.md#west-reach-open-work) WR04 separates the two male voices. WR09 tests visibility through loss. [V6 cast review](../../story/QA_REPORT.md#west-reach-cast) · The V6 late mist and interview mix were retuned. The offline master retained 7.6 s of decoded silence within the blackout. Distant crowns and physical device playback remain open.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| [ARC08](remaining.md#arc08--protect-silence-and-attention) · Protect silence and attention | P1 | Verify | QA | – | ARC05 |
| [ARC07](remaining.md#arc07--earn-the-arc-on-different-routes) · Earn the arc on different routes | P1 | Verify | Director | – | ARC01 |
| [END01](remaining.md#end01--stage-the-decline-over-a-lived-drive) · Stage the decline over a lived drive | P1 | Partial | Director | – | ARC07 |
| [VO10](remaining.md#vo10--record-d0105) · Record D01–05 | P1 | Missing | Audio | – | VO01 |
| [END02](remaining.md#end02--make-disconnection-safe-and-readable) · Make disconnection safe and readable | P1 | Verify | Cabin | – | – |
| [FADE01](remaining.md#fade01--let-recalled-geography-lose-definition) · Let recalled geography lose definition | P1 | Verify | Memory and persistence | F | MEM03, END01 |

## Chapter 12

**[Turning the key](remaining.md#12-turning-the-key)** · Restart with two different driving histories. Revisit the fisherman’s bend, comparing the first pass from Chapter 05 with the restored red house.

**Evidence so far** The reconstructed map retained the driver’s roads, lost the three recalled hints and accepted another visit. Compare two natural second ignitions. [V6 scene direction](../../story/QA_REPORT.md#scene-direction) The glove follows the ignition barrel across 31 poses. Check turning and regripping in motion on hardware. [V6 open work](../../story/PROGRESS.md#west-reach-open-work) WR11 checks glove, dials, clearing rain and touch visibility during the restart. [V6 cast review](../../story/QA_REPORT.md#west-reach-cast) · The V6 second key by touch passed on both runs, with brighter hand and instrument fill. Check physical display contrast.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| [ARC09](remaining.md#arc09--protect-personal-history-across-sessions) · Protect personal history across sessions | P1 | Verify | Director | – | ARC02, ARC03 |
| [END03](remaining.md#end03--reveal-a-personal-place-on-restart) · Reveal a personal place on restart | P1 | Partial | Cinematic | – | END02 |
| [END04](remaining.md#end04--retain-the-reconstructed-world) · Retain the reconstructed world | P1 | Verify | Director | – | ARC09, END03 |
| [RIDE06](remaining.md#ride06--prove-both-fisherman-journeys) · Prove both fisherman journeys | P1 | Verify | QA | – | ARC04, RIDE05, END03 |
| [FADE02](remaining.md#fade02--rebuild-from-personal-roads-after-ignition) · Rebuild from personal roads after ignition | P1 | Verify | Memory and persistence | F | FADE01, ARC09, END04 |

## Chapter 13

**[The final window](remaining.md#13-the-final-window)** · Return to the earlier coast in both directions. Test a different coast, disabled memory, reloads and continued driving after the title.

**Evidence so far** ARC06 passed all four flag combinations. Drive the two coast approaches with the real window and credits. [Phase 5](../../story/QA_REPORT.md#phase-5) V6 returns to the actual window after the second key. [V6 scene direction](../../story/QA_REPORT.md#scene-direction) The actual second key, window, credits and resumed driving ran in Chromium. Human interpretation remains open. [V6 open work](../../story/PROGRESS.md#west-reach-open-work) WR11 and WR13 compare both window events and continued driving. [V6 cast review](../../story/QA_REPORT.md#west-reach-cast) · Both final-bank drives restored the window and continued after credits. Review at real speed on the target displays.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| [SEA03](remaining.md#sea03--recognise-the-final-coast) · Recognise the final coast | P1 | Verify | QA | – | SEA02, ARC02, ARC06 |
| [END05](remaining.md#end05--finish-actual-credits) · Finish actual credits | P1 | Partial | Lead | – | ARC02 |
| [FADE03](remaining.md#fade03--carry-the-reconstructed-map-past-the-final-window) · Carry the reconstructed map past the final window | P1 | Verify | Lead integration | F | FADE02, SEA03, END05 |

## Chapter 14

**[Cast and sound](remaining.md#14-cast-and-sound)** · Work on each rider during their chapter. Compare all five together and listen to every recording batch against the same engine and weather mix.

**Evidence so far** [3359571](mobile-clarity/README.md) measured audio for 22 existing lines in each browser. Speaker output and direction still need listening tests. [bf2336b](recordings/README.md) adds recorded rain, wipers, a light switch, handbrake and longer cabin and exterior idle takes. The browser mix passed. Speaker and headphone review remains open. ART06 passed a second approach signal, held stop, fitted shoulder motion, belt and roof on the rig. Six [pickup frames](photographer/README.md#a-voluntary-pickup-at-the-narrows) show the framing. Five model hashes and 20 voice files match. The remaining 75 cues use captions. Review passengers and mix levels on supported devices. [Phase 5](../../story/QA_REPORT.md#phase-5) V6 has 122 recordings, a separate Stranger voice and two blind listening passes. [V6 scene direction](../../story/QA_REPORT.md#scene-direction) The blind listening passes covered 122 cues. The final listener also confirmed the restored name in the question to June. Check uncompressed pacing and phone speakers. [V6 open work](../../story/PROGRESS.md#west-reach-open-work) WR01–WR04 cover the two V6 riders and the interview. WR10 needs a live mix. [V6 cast review](../../story/QA_REPORT.md#west-reach-cast) · One pinned offline model, five voice references, 122 new clips at 1,742,776 bytes. No missing clip across two V6 runs. Two of three listeners preferred the older shortened ride edit. Phone listening remains open.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| [ART01](remaining.md#art01--differentiate-the-five-adults) · Differentiate the five adults | P1 | Partial | Character | – | – |
| [ART02](remaining.md#art02--finish-gestures-posture-and-exits) · Finish gestures, posture and exits | P1 | Partial | Character | – | – |
| [ART03](remaining.md#art03--fit-load-and-release-all-five-safely) · Fit, load and release all five safely | P1 | Verify | Cabin | – | ART02 |
| [ART04](remaining.md#art04--validate-exported-assets-on-the-target-renderer) · Validate exported assets on the target renderer | P1 | Verify | Character | – | ART01, ART02 |
| [ART06](remaining.md#art06--make-the-photographer-hail-clearly-and-show-the-cold) · Make the photographer hail clearly and show the cold | P1 | Verify | Cabin | – | ART02 |
| [VO11](remaining.md#vo11--review-the-live-mix-and-foley) · Review the live mix and foley | P1 | Verify | Audio | – | VO02 |
| [UX01](remaining.md#ux01--compare-map-studies-and-in-car-cues) · Compare map studies and in-car cues | P1 | Verify | Map and navigation | G | MAP04, FADE02 |

## Chapter 15

**[Driving and performance](remaining.md#15-driving-and-performance)** · Use the Chapter 00 baseline and the two passing pool cases. Isolate slow frames and compare the same routes and weather in both modes.

**Evidence so far** [f6bdb1d](phone-motion/README.md) At the same 1080 × 499 resolution the matched drive submitted 11.4% fewer triangles and showed 53% fewer short brightness reversals. Some tree stippling remains. [3359571](mobile-clarity/README.md) raised normal iPhone pixels by 108% while keeping emergency graphics for retries. Both map engines passed the bend test. [2f5baba](mobile-pacing/README.md) passed 29 phone checks. On the coast at 555 m, the rendered run kept 36 tiles versus five in the previous capture. The [1,051 m drive](mobile-pacing/render.json) finished with 27 tiles versus three, with no missing car-ground updates. The town overlap and physical frame times remain open. [f3463bf](mobile-streaming/README.md) passed the 25 phone checks. On a matched 80 m drive, retained JS fell from 114.8 to 90.8 MB. Follow up on hardware memory and streaming under sustained load. [cbc2832](iphone-drive/rotation-after.json) passed WebKit rotation with zero canvas dimension changes. [8317ecc](iphone-drive/README.md) passed 20 phone checks and a rendered first kilometre with the iPhone settings. A field check is outstanding. [7f890d4](driving-memory/README.md) passed all 19 phone checks, including road and vehicle buffer equivalence. The mobile crash report remains open for physical reproduction. [bf2336b](recordings/phone.json) passed all 18 phone checks with the shorter driving toolbar and car controls in Settings. [79f490e](lowcloud/README.md) introduces first-use labels with no change to the driving view after input. [1694eaa](lowcloud/README.md) uses a size-selected title film and compact touch controls. [ART14 and PERF09](storm/README.md) add the rain-swept title, source occlusion and proportional controls at b8c35c3. All 18 phone checks passed. [PERF09 on a38d392 and abc0c9d](phone/README.md) drove, opened the map and changed view by touch. Tracked graphics bytes fell 67% on the Greywater comparison. Physical frame pacing and heat remain unverified. [ART12 and ART13 at 50fe050](../../performance/greywater/saw-creek/README.md) cover the rerendered finish and the existing Sound crossing. The 54 deck sections retained their grade. Both 590 m simulated drives and the asset failure test passed. The [live West Reach run](../../performance/greywater/saw-creek/preview.json) loaded identical bridge bytes and accelerated from rest to 7.08 km/h with W. The [44 targeted checks](../../performance/greywater/saw-creek/checks.json) and [frame measurements](../../performance/greywater/saw-creek/comparison.json) separate car and crossing costs. The dated findings below describe earlier revisions. [ART12 at 27f3e2f](../../performance/greywater/windward/README.md) covers three more visual passes on tree shape, bark, glass, enamel and contact shadows. [Checks](../../performance/greywater/windward/checks.json) include 50 distinct focused checks, 17 narrative checks and 12 exploration checks. The corrected survey rejects stale display frames. The [West Reach run](../../performance/greywater/windward/preview.json) reached 3.95 km/h with W. Three fresh blind reviewers narrowly preferred the new car. The canopy verdict was mixed. The [sightline test](../../performance/greywater/windward/contact.mjs) found that lowering the camera hides more road without revealing the rear contacts. [ART12](../../performance/greywater/wildbank/README.md) covers five visual iterations at ee9e00e and thirteen independent blind reviews. A fresh [preview test](../../performance/greywater/wildbank/preview.json) loaded Greywater, started in lane and accelerated with W. PERF08 reduced the cost of copying the same collision data into Jolt. The final build passed 21 focused checks including two corrected test cases, 17 narrative checks and 12 exploration checks. Sustained hardware frame times remain open. The [West Reach preview](../../performance/greywater/passage/preview.json) at 393f664 loaded the eight compact files and accepted acceleration. PERF07 saves 10,354,919 bytes. The county test passed 30,121 surface samples. ART11 has [four matched views and pass counts](../../performance/greywater/passage/README.md) at f142659. Total geometry fell by 13.3% across those frames. All 45 focused tests, 17 narrative checks and 12 exploration checks passed. Hardware timing remains open. ART10 now has [headlamp and fog measurements](../../performance/greywater/headlamps/README.md) at aea77da. A native WebGPU test covers glare, blocked views and light continuity across receding pavement. All 21 related Node checks passed. The [coast follow-up](../../performance/greywater/coast/README.md) at 9235579 removes repeated bright rows in the sampled water at Greywater and The Narrows. Twenty focused checks passed in addition to the two-way physics and roadside surveys. All 303 rock placements kept their clearance. ART08 and ART09 have 18 passing material, driving and performance checks. The follow-up at 3bbd1f6 passed all 17 narrative and 12 exploration checks. [The surface comparison](../../performance/greywater/surfaces/README.md) records the wet rock cut and the bend. ART07 passed the reflection scheduling checks and sampled [exterior views](photographer/README.md#a-voluntary-pickup-at-the-narrows) with 17 narrative and 12 exploration checks. A mode round trip, isolated map timings, urban junction runs and the targeted suites have evidence. [Greywater](../../performance/greywater/README.md) adds five paired WebGPU views and two-way Touring Jolt runs. The [road survey](photographer/README.md) cleared the measured envelopes on two coastal runs and a road-class sample. Sustained hardware frame pacing and a full moving visual review remain open. [Phase 5](../../story/QA_REPORT.md#phase-5) V6 uses the existing analogue inputs for both pickups. At 1080 × 499 on software WebGL the [benchmark](../../story/evidence/phase5.json) finished at 189 calls and 412,047 triangles. Median CPU rose from 53.8 to 59.65 ms. Physical phone measurements remain open. [V6 scene direction](../../story/QA_REPORT.md#scene-direction) [Software checks](../../story/QA_REPORT.md#matched-cost) show median CPU of 70.9 ms before and 86.9 then 73.8 ms after. Check the 626.8 ms outlier and sustained device budgets. [V6 open work](../../story/PROGRESS.md#west-reach-open-work) WR09–WR12 need matched iPhone and Intel Mac traces at normal speed. [V6 cast review](../../story/QA_REPORT.md#west-reach-cast) · The V6 place-query benchmark returned 4.50 µs p95 over 168,036 samples. A software-rendered phone profile cannot close sustained hardware checks.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| [PERF02](remaining.md#perf02--isolate-long-physics-and-rendering-frames) · Isolate long physics and rendering frames | P1 | Verify | Performance | – | PERF01 |
| [PERF04](remaining.md#perf04--trace-update-cost-and-the-first-sounds) · Trace update cost and the first sounds | P1 | Verify | Performance | – | PERF01 |
| [PERF05](remaining.md#perf05--soak-the-caches-through-repeated-encounters) · Soak the caches through repeated encounters | P1 | Verify | Performance | – | PERF01 |
| [QA03](remaining.md#qa03--rerun-the-full-regression-matrix) · Rerun the full regression matrix | P1 | Verify | QA | – | QA01, RIDE10 |
| [PERF06](remaining.md#perf06--measure-exploration-against-the-original-map) · Measure exploration against the original map | P1 | Verify | Performance and QA | G | AUD01, MAP04 |
| [QA07](remaining.md#qa07--protect-driving-while-changing-map-knowledge) · Protect driving while changing map knowledge | P1 | Verify | Performance and QA | G | SAVE01, MAP04, QA03 |
| [QA11](remaining.md#qa11--measure-coverage-of-vegetation-checks-across-the-county) · Measure coverage of vegetation checks across the county | P1 | Partial | QA | – | QA10 |
| [ART05](remaining.md#art05--check-greywater-before-extending-the-graphics-trial) · Check Greywater before extending the graphics trial | P2 | Verify | Rendering | – | PERF02 |
| [ART07](remaining.md#art07--reflect-the-moving-landscape-in-the-weathered-sedan) · Reflect the moving landscape in the weathered sedan | P1 | Verify | Rendering | – | ART05 |
| [ART08](remaining.md#art08--align-wet-asphalt-drainage-and-reflections) · Align wet asphalt, drainage and reflections | P1 | Verify | Rendering | – | ART05 |
| [ART09](remaining.md#art09--expose-stone-on-the-roadside-banks) · Expose stone on the roadside banks | P1 | Verify | Rendering | – | ART05 |
| [ART10](remaining.md#art10--give-the-dipped-beams-reach-in-fog) · Give the dipped beams reach in fog | P1 | Verify | Rendering | – | ART05 |
| [ART11](remaining.md#art11--keep-the-coast-readable-in-rain-at-lower-geometry-cost) · Keep the coast readable in rain at lower geometry cost | P1 | Verify | Rendering | – | ART05 |
| [ART12](remaining.md#art12--ground-the-roadside-and-sedan-in-the-same-weather) · Ground the roadside and sedan in the same weather | P1 | Verify | Rendering | – | ART11 |
| [ART13](remaining.md#art13--fit-the-suspension-bridge-and-service-pavement-to-saw-creek) · Fit the suspension bridge and service pavement to Saw Creek | P1 | Verify | World | – | ART12 |
| [PERF07](remaining.md#perf07--deliver-the-same-roads-and-terrain-with-fewer-bytes) · Deliver the same roads and terrain with fewer bytes | P1 | Verify | Performance | – | PERF01 |
| [PERF08](remaining.md#perf08--reduce-collision-preparation-time-on-long-drives) · Reduce collision preparation time on long drives | P1 | Verify | Performance | – | PERF02 |
| [PERF09](remaining.md#perf09--sustain-direct-play-on-phones) · Sustain direct play on phones | P1 | Verify | Performance | – | PERF01, PERF07 |
| [ART14](remaining.md#art14--check-the-storm-title-and-lens-response-on-devices) · Check the storm title and lens response on devices | P1 | Verify | Performance | – | PERF09 |

## Chapter 16

**[The full journey](remaining.md#16-the-full-journey)** · Exercise independent flags and real controls, then give unbriefed players a fresh save. Keep their first interpretations separate from the production notes.

**Evidence so far** [f6bdb1d](phone-motion/README.md) The phone regressions passed, including a graphics retry 7.71 m from the last sample. Hardware and unbriefed driving checks remain open. [3359571](mobile-clarity/README.md) passed continuous first-ride choices, restored a parked car after context loss and checked touch entry. The full human journey remains open. [QA04 at 2f5baba](mobile-pacing/webkit.json) passed map and rotation during the WebKit drive. [QA04 at f3463bf](mobile-streaming/README.md) includes touch control, post-map driving and WebKit rotation. Physical device confirmation remains open. [QA04 at cbc2832](iphone-drive/rotation-after.jpg) retained the car, road and controls through WebKit rotation at 54 km/h. [QA04 at 8317ecc](iphone-drive/README.md) covers iPhone-profile acceleration, a map round trip, graphics recovery controls and steering under memory pressure. [QA04 at 7f890d4](driving-memory/README.md) covers a 1.05 km steered run, deliberate graphics interruption, 19 phone checks and mobile renderer selection. The field crash remains unconfirmed. [QA04 at bf2336b](recordings/README.md) covers four touch sizes, car settings, sound activation and release of driving input. The [West Reach drive](recordings/west-webgl.json) passed on a fresh journey. [QA04 at 79f490e](lowcloud/README.md) covers the four-size touch check, three blind reviews and the label-to-symbol change. The reader covers 17 chapters, 109 tasks, 95 cues and 39 V3 cases. QA09 includes the West Reach additions. [QA04](phone/README.md) passed emulated phone controls and map checks. The [b8c35c3 recheck](storm/README.md) includes two simultaneous analogue controls and reduced motion. Device accessibility and longer journey tests remain. An unfamiliar player still needs to try this journey without directions. [Phase 5](../../story/QA_REPORT.md#phase-5) V6 has through-drives with both automatic arrivals and with the photographer missed. [67 checks](../../story/evidence/p5checks.json) passed. The phone layout now checks clearance between map and dialogue. The [last ridge and grip review](../../story/QA_REPORT.md#ridge-and-buckle-recheck) cleared the sky on that approach. Finger contact and the distant silhouette remain open. [V6 scene direction](../../story/QA_REPORT.md#scene-direction) Three accelerated browser drives recorded all 18 entries. The blind combined review scored clarity 8.5 and visual realism 5 out of 10. Run an unbriefed real-time playthrough on physical hardware. [V6 open work](../../story/PROGRESS.md#west-reach-open-work) WR13 requires independent first impressions, a full-speed run and timestamped retests. [V6 cast review](../../story/QA_REPORT.md#west-reach-cast) · The V6 passes reached continued play with both riders and with neither. Unprompted human judgement and hardware benchmarks remain open.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| [QA02](remaining.md#qa02--test-flag-isolation-and-production-boundaries) · Test flag isolation and production boundaries | P1 | Verify | QA | – | ARC06 |
| [QA04](remaining.md#qa04--run-an-actual-input-and-accessibility-pass) · Run an actual input and accessibility pass | P1 | Verify | QA | – | – |
| [QA05](remaining.md#qa05--test-the-story-without-explaining-it) · Test the story without explaining it | P1 | Verify | Research | – | ARC07, SEA03, END04, RIDE03 |
| [QA06](remaining.md#qa06--maintain-the-release-evidence-and-handoff) · Maintain the release evidence and handoff | P1 | Partial | Lead | – | QA02, QA03, QA04, QA05, PERF02, PERF03, PERF04, PERF05, VO11, ART04 |
| [QA08](remaining.md#qa08--observe-discovery-without-giving-instructions) · Observe discovery without giving instructions | P1 | Missing | Performance and QA | G | PATH01, SITE03, FADE03, QA05 |
| [QA09](remaining.md#qa09--maintain-the-chapter-record-in-git) · Maintain the chapter record in Git | P1 | Verify | Lead integration | G | AUD01, QA06 |

## Acceptance cases

Each V3 §17 case links to its owning task and evidence. Scope describes what was exercised. The task stays open until its own acceptance criteria are met.

| Case | Exercise | Work | Evidence | Result and remaining check |
|---|---|---|---|---|
| Discovery01 | Start a new narrative journey. | [MODE01](remaining.md#mode01--choose-elsewhere-or-free-drive-without-losing-a-save) | [Browser](../../../tests/v3-legacy-browser.mjs) | [Phone handoff](phone-motion/webkit.json) skipped to an engine-on drive at up to 55.3 km/h. [3359571](mobile-clarity/full-opening.json) finished all 13 interview requests then drove in Elsewhere. [2f5baba](mobile-pacing/webkit.json) reached 50.4 km/h after a skipped opening. [f3463bf](mobile-streaming/webkit.json) reached 50.6 km/h in New Journey after skipping. [8317ecc](iphone-drive/rendered.json) drove 1,051.52 m in New Journey on touch with WebGL drawing enabled, no resets and a fixed pixel budget. [7f890d4](driving-memory/kilometre.json) drove 1.05 km through the opening bends from New Journey with touch steering, real physics, audio and WebGL drawing suppressed. [West Reach 7f890d4](driving-memory/west.jpg) also rendered the first acceleration after Skip. [West Reach bf2336b](recordings/west-webgl.json) passed New Journey, touch Skip and [wet driving](recordings/west.jpg) with recorded sound. New Journey, Escape at the visible Skip control and throttle passed on West Reach at c3acbe2. The [79f490e West Reach capture](lowcloud/west-start.jpg) shows the controls after New Journey and Skip. The prior 1694eaa preview check timed out at the handoff. The fresh WebGL 2 phone previews at a38d392, abc0c9d and b8c35c3 passed New Journey, touch Skip, Drive and steering in tests/phone-driving.cjs. The upgrade check covered cancellation, a failed write and a confirmed fresh slot. The isolated 1db288e opening returned to third person after 32.149 s and W moved the car without a save. See trial/live.json. |
| Discovery02 | Open the map immediately. | [MAP01](remaining.md#map01--let-the-first-bend-reveal-only-its-surroundings) | [Browser](map-studies/README.md) | [Phone chart crop](mobile-clarity/map-after.png) preserves local context at native phone density. The first bend shows the car, local relief and nearby roads. See phone/journey-map.jpg for the touch preview. Check legibility with an unfamiliar player. |
| Discovery03 | Verify that distant destinations remain hidden. | [MAP01](remaining.md#map01--let-the-first-bend-reveal-only-its-surroundings) | [Browser](../../../tests/v3-map-menu.mjs) | The West Reach preview showed the car and zero destinations on a fresh journey. Known labels appeared as knowledge changed in the map test. |
| Discovery04 | Drive down a previously unknown road. | [MAP02](remaining.md#map02--learn-roads-at-speed-without-seeing-through-hills) | [Simulated](../../../tests/v3-knowledge.mjs) | Traversal strengthens local intervals. Entering a long road does not reveal its far end. |
| Discovery05 | Discover a junction. | [MAP02](remaining.md#map02--learn-roads-at-speed-without-seeing-through-hills) | [Simulated](../../../tests/v3-knowledge.mjs) | Only connected branches extend from a junction. Recovery and long jumps do not join isolated samples. |
| Discovery06 | Reverse along the same road. | [MAP02](remaining.md#map02--learn-roads-at-speed-without-seeing-through-hills) | [Simulated](../../../tests/v3-knowledge.mjs) | Reversing along the sampled road preserves the travelled section. |
| Discovery07 | Discover parallel roads at different elevations. | [MAP02](remaining.md#map02--learn-roads-at-speed-without-seeing-through-hills) | [Simulated](../../../tests/v3-knowledge.mjs) | Overlapping roads and both decks of Return Crossing stayed separate in both directions. |
| Discovery08 | Drive through a tunnel. | [MAP02](remaining.md#map02--learn-roads-at-speed-without-seeing-through-hills) | [Simulated](../../../tests/v3-knowledge.mjs) | Underpass poses left the trunk 9 m above unknown. Check the transition from a driving camera. |
| Discovery09 | Visit a landmark from an unexpected direction. | [MAP03](remaining.md#map03--recognise-a-place-before-naming-it) | [Simulated](../../../tests/v3-world.mjs) | Twelve sites admit both directions in clear and wet samples. Sign and terrain tests still need foliage and driver review. [V6 cast review](../../story/QA_REPORT.md#west-reach-cast) · The V6 survey separately checks forward and reverse views of the cinema. The marquee alone is insufficient. |
| Discovery10 | Approach the observatory before other landmarks. | [SITE05](remaining.md#site05--visit-north-meridian-early-and-late) | [Simulated](../../../tests/v3-narrative.mjs) | An early summit visit leaves the research story dormant. The road remains open. |
| Discovery11 | Discover locations before their associated dialogue. | [MEM01](remaining.md#mem01--remember-a-region-without-setting-a-destination) | [Simulated](../../../tests/v3-narrative.mjs) | Prior physical discovery survives an interrupted or later conversation. |
| Discovery12 | Trigger a recollection after physical discovery. | [MEM01](remaining.md#mem01--remember-a-region-without-setting-a-destination) | [Simulated](../../../tests/v3-narrative.mjs) | Recalling a visited place adds no redundant target. An unvisited place can gain an approximate hint. |
| Discovery13 | Ignore all optional landmarks. | [QA08](remaining.md#qa08--observe-discovery-without-giving-instructions) | [Partial](probes.json) | The inland comparison ran 130 active minutes on the earlier director. Check the full current journey while ignoring every optional site. |
| Discovery14 | Explore without accepting passengers. | [SITE04](remaining.md#site04--keep-an-unfamiliar-journey-optional) | [Simulated](../../../tests/narrative-trip.mjs) | [Headland pass](mobile-clarity/pass.txt) used no clock jump, boarding or speech. At 75e5ca4 the --pass drive passed the photographer without speech or boarding. His story remained available. tests/v3-narrative.mjs also verifies independence without a lift or summit visit. Natural pacing still needs review. [V6 cast review](../../story/QA_REPORT.md#west-reach-cast) · The V6 other-lane run passed both passengers, heard no extra shutter and reached continued play. The test disabled raster. |
| Navigation01 | Navigate to a known location. | [MAP04](remaining.md#map04--close-spoilers-across-the-route-and-driving-interfaces) | [Browser](../../../tests/v3-map-menu.mjs) | [Phone handoff](phone-motion/webkit.json) resumed from the map at 54.5 km/h and survived rotation. [WebKit](mobile-clarity/full-opening.json) resumed after opening the map at 53.7 km/h. [2f5baba](mobile-pacing/webkit.json) resumed at 54.8 km/h with all 49 tiles. [f3463bf](mobile-streaming/webkit.json) resumed from the map at 53.7 km/h. All 49 chunks and the canvas size survived both rotations. [cbc2832](iphone-drive/rotation-after.json) kept the road visible during toolbar and orientation changes after map resume. [WebKit 26.5](iphone-drive/webkit.json) with an iPhone profile opened the map during acceleration and resumed with controls visible on 8317ecc. [7f890d4 on West Reach](driving-memory/west-webgl.json) passed steering, map, resume and cockpit after a [first attempt timed out before driving](driving-memory/README.md). [WebGL 2 on West Reach](recordings/west-webgl.json) passed two-thumb driving, map pause, resume and cockpit entry at bf2336b. [Local WebGPU](recordings/free-webgpu.json) clears held throttle on map open and switches to cockpit view through Settings after resume. Known destinations can be selected from the map. A cancellation or exit during planning leaves no stale route. Touch selection, clearing and return passed at four sizes in tests/phone-layout.mjs. The throttle rail and steering arc release on pause in tests/phone-driving.cjs. The [79f490e preview](lowcloud/west-webgl.json) passed concurrent acceleration and steering, clearing held power on map open, resume, settings, camera and audio. The input checks cover first-use labels, the bottom controls, a protected reset and the compact control layout at four sizes. |
| Navigation02 | Search for an undiscovered location. | [MAP04](remaining.md#map04--close-spoilers-across-the-route-and-driving-interfaces) | [Unavailable](../../../tests/v3-map-menu.mjs) | There is no text search or autocomplete. The existing selector filters unknown names. Repeat if typed search ships. |
| Navigation03 | Inspect route previews. | [MAP04](remaining.md#map04--close-spoilers-across-the-route-and-driving-interfaces) | [Simulated](../../../tests/v3-navigation.mjs) | The moving preview stops at 160 m. Previewing an unknown connection does not add personal history. |
| Navigation04 | Verify no undiscovered landmark information leaks. | [MAP04](remaining.md#map04--close-spoilers-across-the-route-and-driving-interfaces) | [Browser](../../../tests/v3-map-menu.mjs) | Checked marker text, Places and hidden controls through selection, cancellation and mode changes. Touch layout and hidden destinations passed the phone menu fixture. Check paired controller use. |
| Navigation05 | Check the minimap against the main map. | [MAP04](remaining.md#map04--close-spoilers-across-the-route-and-driving-interfaces) | [Browser](../../../tests/phone-maps.mjs) | [Touch route](phone-motion/touch-km.json) found a visible bearing and a waiting photographer at 47.1 s after first throttle. [Two browser engines](mobile-clarity/maps.txt) retained the same knowledge with a temporary bearing and zero scan-line dropouts over 300 samples each. Map and minimap use the same clipped geography and suppress unknown segments. Check both on a real drive. |
| Navigation06 | Verify navigation remains usable when the known network is incomplete. | [MAP04](remaining.md#map04--close-spoilers-across-the-route-and-driving-interfaces) | [Simulated](../../../tests/v3-navigation.mjs) | Eighteen destinations across 164,122 sampled positions produced 126 anonymous nudges without losing the route or arriving early. |
| Persistence01 | Save and resume. | [SAVE01](remaining.md#save01--migrate-the-old-journey-and-preserve-addressable-roads) | [Simulated](../../../tests/v3-mode-drive.mjs) | [Graphics retry](phone-motion/retry.json) returned parked within 7.71 m and accelerated again. [3359571](mobile-clarity/retry.json) continued parked within 9.64 m after forced device loss and accelerated again. [f3463bf](mobile-streaming/retry.json) resumed within 8.27 m after forced graphics loss at 136 m and drove away. [8317ecc](iphone-drive/rendered.json) handled a forced disconnect after a rendered kilometre. The [opening interruption](iphone-drive/intro-loss.json) left the retry control exposed. [The 7f890d4 simulated WebGL disconnect](driving-memory/kilometre.json) left a saved lane address and suspended input and audio. [Retry and Continue](driving-memory/continue.json) resumed within 8.7 m and accelerated again. The [touch-only repeat](driving-memory/touch-retry.json) resumed within 5.5 m. Both 1.11 km drives reloaded their own safe lane. Manual recovery settled 4.2 mm from the last safe pose. The separate mode suite covers reversed approaches and the trunk. |
| Persistence02 | Switch to Free Drive. | [MODE01](remaining.md#mode01--choose-elsewhere-or-free-drive-without-losing-a-save) | [Browser](../../../tests/v3-live-journey.mjs) | The full game switched from 9 known places to all 18. The empty profile in v3-checks.json also exposed 18. No opening replay or loss of stored radio settings. |
| Persistence03 | Explore the entire map in Free Drive. | [MODE01](remaining.md#mode01--choose-elsewhere-or-free-drive-without-losing-a-save) | [Simulated](../../../tests/v3-mode-drive.mjs) | Checked 959,377 atlas stations, 10,936 approach stations and 17,881 trunk samples. All 26 protected records survived 35,909 Free Drive saves. Continuous car simulation covered a separate 1.11 km. |
| Persistence04 | Return to Elsewhere. | [MODE01](remaining.md#mode01--choose-elsewhere-or-free-drive-without-losing-a-save) | [Browser](../../../tests/v3-live-journey.mjs) | Continue restored the coastal lane, direction and nine known destinations. The separate Free Drive position persisted. |
| Persistence05 | Verify narrative discoveries remain unchanged. | [MODE01](remaining.md#mode01--choose-elsewhere-or-free-drive-without-losing-a-save) | [Browser](../../../tests/v3-live-journey.mjs) | The 284.62 km browser fixture kept its story, positions, geography and dialogue across the switch. New tests/v3-modes.mjs coverage separately verified the photographer preview with a populated story, Free Drive bookmark and mode preference. |
| Persistence06 | Resume an older save. | [SAVE01](remaining.md#save01--migrate-the-old-journey-and-preserve-addressable-roads) | [Browser](../../../tests/v3-legacy-browser.mjs) | The original cad16b4 writer retained its opening, dialogue, first window and settings through a same-origin upgrade. The separate v3-browser-history test retained all 1,685 intervals from 6b0b622. |
| Persistence07 | Resume during deterioration. | [FADE01](remaining.md#fade01--let-recalled-geography-lose-definition) | [Browser](../../../tests/v3-browser-history.mjs) | At supplied decline 0.45 the three hints and the attenuated source ranges survived reload. Test a naturally reached decline. |
| Persistence08 | Resume after reconstruction. | [FADE02](remaining.md#fade02--rebuild-from-personal-roads-after-ignition) | [Browser](../../../tests/v3-browser-history.mjs) | After supplied reversal, three hints faded out and a new Keeper Pier visit survived another reload. |
| Persistence09 | Verify no permanent loss of exploration history. | [SAVE01](remaining.md#save01--migrate-the-old-journey-and-preserve-addressable-roads) | [Browser](../../../tests/v3-browser-history.mjs) | Interrupted commits, quota failure and a stale single-road writer preserved the journey. The legacy browser test also rejected a failed slot change and a retired checkpoint. |
| Performance01 | Initial map opening. | [PERF06](remaining.md#perf06--measure-exploration-against-the-original-map) | [Measured](v3.md) | [Memory run](phone-motion/takeoff.json) sampled 141.0 MB of graphics. The [comparison](phone-motion/README.md) records one slower cold start. [3359571](mobile-clarity/takeoff.json) sampled 141.5 MB of graphics and 91.9 MB of retained JS through first throttle. [2f5baba](mobile-pacing/takeoff.json) retained 90.3 MB of JS after first acceleration under the 96 MiB old-space limit. [f3463bf](mobile-streaming/README.md) reduced peak tracked graphics from 162.6 to 128.6 MB on the same coastal start. [Constrained Chromium](iphone-drive/heap.json) stopped during view preparation on 7f890d4 at a 128 MiB V8 old-space cap. The compact build passed. [8317ecc](iphone-drive/README.md) completed a full rendered drive under that cap. [7f890d4](driving-memory/README.md) bounds phone pavement storage at 22,025,840 bytes. The initial Three.js counter fell from 226.2 to 187.5 MB in the same scene. [West Reach](driving-memory/west-webgl.json) measured 187.5 MB against 227.8 MB while steering at frame 14. [bf2336b](recordings/README.md) measures 277,116 encoded bytes for both rain perspectives and car controls, with a separate 10,337 byte increase for longer engine idles. Timed cold map opens and heap on identical atlas data. Separate map cost from WebGPU boot. PERF09 records a separate first-scene sample and a touch pause with no held keys. The b8c35c3 Greywater run retained 280 calls and two colour targets on its first menu frame. The [title and controller review](lowcloud/README.md) records the follow-up resource costs. See storm/README.md. Physical phone timing remains open. |
| Performance02 | Repeated map opening. | [PERF06](remaining.md#perf06--measure-exploration-against-the-original-map) | [Measured](map-studies/README.md) | [Chart](mobile-clarity/maps.txt) uses 2532 × 1026 on an 844 × 342 DPR 3 phone viewport. Four immediate reopens caused zero blanks or size writes per browser. The initial 120 reopens reused the paths and painted once each. Follow-up waits are in the report. |
| Performance03 | Rapid zooming and panning. | [PERF06](remaining.md#perf06--measure-exploration-against-the-original-map) | [Partial](map-studies/README.md) | The chart is locked. Wheel and drag checks cover unwanted movement. Zoom and pan timings do not apply. |
| Performance04 | High-speed road discovery. | [MAP02](remaining.md#map02--learn-roads-at-speed-without-seeing-through-hills) | [Measured](map-studies/README.md) | [2f5baba](mobile-pacing/world-updates.json) also tested scenery at 1.75 m per update, with zero missing-ground updates and no misses in 13 nearby checks. The 42 m/s browser run includes discovery and minimap work. Swept samples also have scripted checks. |
| Performance05 | Long-distance exploration. | [PERF06](remaining.md#perf06--measure-exploration-against-the-original-map) | [Measured](../../../tests/v3-browser-history.mjs) | [Touch drive](phone-motion/touch-km.json) covers the opening kilometre without 3D calls. [Rendered departure](phone-motion/score.json) separately measures 32 frames at matching poses. [Headland drive](mobile-clarity/touch-km.json) checked the bearing, audio and streaming through one kilometre with 3D draws suppressed. The [mobile coastal drive](mobile-pacing/README.md) checks scenery coverage separately from save growth. The 284.62 km journey used 92,734 pose updates. This measures history growth without simulating a continuous car drive. [V6 cast review](../../story/QA_REPORT.md#west-reach-cast) · V6 retested the 1080 × 499 reference departure with software rendering. No physical hardware claim. |
| Performance06 | Dense urban roads. | [PERF06](remaining.md#perf06--measure-exploration-against-the-original-map) | [Measured](../../../tools/narrative/bench-v3-urban.mjs) | [Crosstown scenery](mobile-pacing/README.md) kept ground for 900 of 900 updates. Retaining fallback streets raised the shared-atlas update p99 to 20.2 ms. Three paired comparisons across 16 connected Crosstown sections. In the final one, 4,000 updates took a median 150.0 ms per km versus 136.9 ms. Profile full frames on hardware. [V6 cast review](../../story/QA_REPORT.md#west-reach-cast) · V6 site checks reached 4.50 µs p95, including the new direction checks. This is independent of map timings. |
| Performance07 | Approaching multiple junctions. | [PERF06](remaining.md#perf06--measure-exploration-against-the-original-map) | [Measured](v3-checks.json) | Measured the 50 m approaching five connected junctions. The final p95 rose from 0.1 ms to 0.2 ms. Hardware timing is still open. |
| Performance08 | Large accumulated discovery history. | [PERF06](remaining.md#perf06--measure-exploration-against-the-original-map) | [Measured](v3-checks.json) | Timed a real browser restore and changed save. The larger in-memory fixture writes 28,144 bytes from a 440,508-byte history. |
| Performance09 | Map changes during deterioration. | [FADE01](remaining.md#fade01--let-recalled-geography-lose-definition) | [Measured](map-studies/README.md) | The fading and reconstructed studies keep the same personal distance. The map test also checks path reuse. |
| Performance10 | Reconstruction after ignition. | [FADE02](remaining.md#fade02--rebuild-from-personal-roads-after-ignition) | [Partial](../../../tests/v3-browser-history.mjs) | The restored map accepts new geography after simulated reversal. Measure the actual ignition, window and map together on hardware. |

<!-- reader inputs 860e64beb7a2a2e671783196bee9e9d5d725f672734793367de6de9a60f644ba -->
<!-- reader outputs 4d7c7d9ab9f6158f4a254e3436bcdd0c28fb2a176904e9857dbe4f56205ef6e0 -->
