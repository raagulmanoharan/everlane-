# Elsewhere · Open work by chapter

**79 open** · 12 closed · 17 chapters. Game `d99a1fa`. Story spoilers follow. Players can go anywhere.

**Open P0 checks** [MODE01](remaining.md#mode01--choose-elsewhere-or-free-drive-without-losing-a-save) Choose Elsewhere or Free Drive without losing a save · [SAVE01](remaining.md#save01--migrate-the-old-journey-and-preserve-addressable-roads) Migrate the old journey and preserve addressable roads · [MAP04](remaining.md#map04--close-spoilers-across-the-route-and-driving-interfaces) Close spoilers across the route and driving interfaces

[Work register](remaining.md) · [V3 brief](../Elsewhere-Implementation-Plan-V3.md) · [Acceptance cases](#acceptance-cases) · [Evidence](v3.md) · [Workbook](Elsewhere-Chapters.xlsx)

Edit the register and run `python3 tools/narrative/tracker.py --sync`. This index follows that file. **Verify** means the implementation still needs acceptance evidence.

| Chapter | Open | Next open item |
|---|---:|---|
| [00 Shared foundations](#chapter-00) | 4 | PERF01 · Measure the actual game on hardware |
| [01 Almost white](#chapter-01) | 8 | OP02 · Refine A01–A08 at normal exposure |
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
| [14 Cast and sound](#chapter-14) | 6 | ART01 · Differentiate the five adults |
| [15 Driving and performance](#chapter-15) | 6 | PERF02 · Isolate long physics and rendering frames |
| [16 The full journey](#chapter-16) | 6 | QA02 · Test flag isolation and production boundaries |

## Chapter 00

**[Shared foundations](remaining.md#00-shared-foundations)** · Review the legacy and new save cases first. Finish PERF01 on hardware in parallel. The Chapter 00 report includes the baseline, run commands and reasons to reject a comparison.

**Evidence so far** 8edac3b · Five of six original checks closed. At e7dc0be, a WebGPU return journey and cross-version browser migration also passed. Extended mode isolation and hardware runs remain open. See chapter-00.md and v3.md.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| [PERF01](remaining.md#perf01--measure-the-actual-game-on-hardware) · Measure the actual game on hardware | P1 | Partial | Performance | – | – |
| [AUD01](remaining.md#aud01--baseline-the-shared-county-and-agree-ownership) · Baseline the shared county and agree ownership | P1 | Verify | Lead integration | A | – |
| [MODE01](remaining.md#mode01--choose-elsewhere-or-free-drive-without-losing-a-save) · Choose Elsewhere or Free Drive without losing a save | P0 | Verify | Lead integration | B | AUD01 |
| [SAVE01](remaining.md#save01--migrate-the-old-journey-and-preserve-addressable-roads) · Migrate the old journey and preserve addressable roads | P0 | Verify | Memory and persistence | B | MODE01 |

## Chapter 01

**[Almost white](remaining.md#01-almost-white)** · Play the opening from a cold start. Review the eleven VO02 opening takes and the two new captioned lines here. Review the nine ride takes in Chapter 03.

**Evidence so far** The WebGPU drive reached the first bend. Navigation, geography and 18 route targets have automated coverage. Review the two new captioned lines and the initial view with a driver.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| [OP02](remaining.md#op02--refine-a01a08-at-normal-exposure) · Refine A01–A08 at normal exposure | P2 | Partial | Cinematic | – | – |
| [OP01](remaining.md#op01--verify-the-actual-first-launch-and-replay) · Verify the actual first launch and replay | P1 | Verify | Cinematic | – | – |
| [PERF03](remaining.md#perf03--recheck-startup-with-voices) · Recheck startup with voices | P1 | Verify | Performance | – | PERF01 |
| [MAP01](remaining.md#map01--let-the-first-bend-reveal-only-its-surroundings) · Let the first bend reveal only its surroundings | P1 | Verify | Map and navigation | C | SAVE01 |
| [MAP02](remaining.md#map02--learn-roads-at-speed-without-seeing-through-hills) · Learn roads at speed without seeing through hills | P1 | Verify | Memory and persistence | C | MAP01 |
| [MAP03](remaining.md#map03--recognise-a-place-before-naming-it) · Recognise a place before naming it | P1 | Verify | World design | C | MAP02 |
| [MAP04](remaining.md#map04--close-spoilers-across-the-route-and-driving-interfaces) · Close spoilers across the route and driving interfaces | P0 | Verify | Map and navigation | C | MAP03 |
| [MAP05](remaining.md#map05--end-the-opening-with-the-destination-question) · End the opening with the destination question | P1 | Partial | Narrative systems | D | OP01 |

## Chapter 02

**[A memory of the sea](remaining.md#02-a-memory-of-the-sea)** · Time both lines against the hidden coastline. Drive the short approaches and the inland alternative.

**Evidence so far** SEA01 passed 78 scripted approach cases. The window voices, spatial mix and view from a moving car still need review.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| [VO03](remaining.md#vo03--record-the-two-window-lines) · Record the two window lines | P1 | Missing | Audio | – | VO01 |
| [SEA02](remaining.md#sea02--hear-the-sea-through-the-moving-window) · Hear the sea through the moving window | P1 | Verify | Audio | – | SEA01, VO03 |
| [MEM01](remaining.md#mem01--remember-a-region-without-setting-a-destination) · Remember a region without setting a destination | P1 | Verify | Narrative systems | C | MAP03 |

## Chapter 03

**[The photographer](remaining.md#03-the-photographer)** · Try passing, pulling over and leaving mid-request. Finish the VO02 review, then drive with him and return to the turnout alone. Start the shared cast checks here.

**Evidence so far** ARC05 passed the interruption tests. The sampled Phase D journey reached the changed baths. A continuous ride with normal audio and mirrors remains open.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| [RIDE01](remaining.md#ride01--meet-the-photographer-without-a-prompt) · Meet the photographer without a prompt | P1 | Verify | Cabin | – | ARC05 |
| [VO02](remaining.md#vo02--direct-the-existing-20-performances) · Direct the existing 20 performances | P1 | Partial | Audio | – | – |
| [RIDE02](remaining.md#ride02--hold-b05b10-in-real-driving) · Hold B05–B10 in real driving | P1 | Verify | QA | – | RIDE01 |
| [RIDE03](remaining.md#ride03--keep-every-visible-passenger-present) · Keep every visible passenger present | P1 | Verify | Cabin | – | RIDE01 |
| [RIDE04](remaining.md#ride04--return-to-his-turnout-in-the-same-light) · Return to his turnout in the same light | P1 | Partial | Geography | – | RIDE03 |
| [PATH01](remaining.md#path01--drive-one-complete-discovery-journey) · Drive one complete discovery journey | P1 | Partial | Lead integration | D | MAP04, MAP05, MEM01, RIDE04 |

## Chapter 04

**[Familiar voices](remaining.md#04-familiar-voices)** · Follow the first four broadcasts from the little car to the long absence. Visit Orchard twice and listen for the bakery memory.

**Evidence so far** The cue inventory and regional hints have checks. Hearing the four broadcasts in context and returning to the bakery remain open.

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

**Evidence so far** ENV01 passed isolated depth and delayed display checks. Verify rarity and the actual images under rain on return visits.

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

**Evidence so far** R06 cancels on the wrong road or direction. A previous traversal survives history eviction. Judge the timing of the unfamiliar-road conversation while driving.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| [AIR03](remaining.md#air03--ground-r08-in-a-voluntary-view) · Ground R08 in a voluntary view | P1 | Partial | Geography | – | – |
| [VO09](remaining.md#vo09--record-the-interactive-broadcasts) · Record the interactive broadcasts | P1 | Missing | Audio | – | VO01 |
| [AIR02](remaining.md#air02--tie-r05r07-to-observed-behaviour) · Tie R05–R07 to observed behaviour | P1 | Verify | Director | – | ARC01 |
| [MEM03](remaining.md#mem03--recognise-a-road-june-never-took) · Recognise a road June never took | P1 | Verify | Narrative systems | E | MEM01, AIR02 |

## Chapter 10

**[The last hitchhiker](remaining.md#10-the-last-hitchhiker)** · Test an early approach and a later one after awareness. Let the driver and stranger share a long stretch of road.

**Evidence so far** Early access did not trigger research. Later offers and silence after reversal passed scripted checks. Verify the night and rain variations.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| [VO07](remaining.md#vo07--record-the-final-hitchhiker-and-driver) · Record the final hitchhiker and driver | P1 | Missing | Audio | – | VO01 |
| [RIDE09](remaining.md#ride09--meet-the-final-hitchhiker-late) · Meet the final hitchhiker late | P1 | Verify | QA | – | ARC01 |
| [SITE05](remaining.md#site05--visit-north-meridian-early-and-late) · Visit North Meridian early and late | P1 | Verify | Narrative systems | E | PATH01, RIDE09 |

## Chapter 11

**[Losing the island](remaining.md#11-losing-the-island)** · Compare long drives with different choices, including refusals. Review the five farewell lines and test a long delay before parking.

**Evidence so far** The browser restored the old journey at 45% decline. Play through the loss of contact without advancing the clock.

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

**Evidence so far** The reconstructed map retained the driver’s roads, lost the three recalled hints and accepted another visit. Compare two natural second ignitions.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| [ARC09](remaining.md#arc09--protect-personal-history-across-sessions) · Protect personal history across sessions | P1 | Verify | Director | – | ARC02, ARC03 |
| [END03](remaining.md#end03--reveal-a-personal-place-on-restart) · Reveal a personal place on restart | P1 | Partial | Cinematic | – | END02 |
| [END04](remaining.md#end04--retain-the-reconstructed-world) · Retain the reconstructed world | P1 | Verify | Director | – | ARC09, END03 |
| [RIDE06](remaining.md#ride06--prove-both-fisherman-journeys) · Prove both fisherman journeys | P1 | Verify | QA | – | ARC04, RIDE05, END03 |
| [FADE02](remaining.md#fade02--rebuild-from-personal-roads-after-ignition) · Rebuild from personal roads after ignition | P1 | Verify | Memory and persistence | F | FADE01, ARC09, END04 |

## Chapter 13

**[The final window](remaining.md#13-the-final-window)** · Return to the earlier coast in both directions. Test a different coast, disabled memory, reloads and continued driving after the title.

**Evidence so far** ARC06 passed all four flag combinations. Drive the two coast approaches with the real window and credits.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| [SEA03](remaining.md#sea03--recognise-the-final-coast) · Recognise the final coast | P1 | Verify | QA | – | SEA02, ARC02, ARC06 |
| [END05](remaining.md#end05--finish-actual-credits) · Finish actual credits | P1 | Partial | Lead | – | ARC02 |
| [FADE03](remaining.md#fade03--carry-the-reconstructed-map-past-the-final-window) · Carry the reconstructed map past the final window | P1 | Verify | Lead integration | F | FADE02, SEA03, END05 |

## Chapter 14

**[Cast and sound](remaining.md#14-cast-and-sound)** · Work on each rider during their chapter. Compare all five together and listen to every recording batch against the same engine and weather mix.

**Evidence so far** Five model hashes and 20 voice files match. The remaining 75 cues use captions. Review passengers and mix levels on supported devices.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| [ART01](remaining.md#art01--differentiate-the-five-adults) · Differentiate the five adults | P1 | Partial | Character | – | – |
| [ART02](remaining.md#art02--finish-gestures-posture-and-exits) · Finish gestures, posture and exits | P1 | Partial | Character | – | – |
| [ART03](remaining.md#art03--fit-load-and-release-all-five-safely) · Fit, load and release all five safely | P1 | Verify | Cabin | – | ART02 |
| [ART04](remaining.md#art04--validate-exported-assets-on-the-target-renderer) · Validate exported assets on the target renderer | P1 | Verify | Character | – | ART01, ART02 |
| [VO11](remaining.md#vo11--review-the-live-mix-and-foley) · Review the live mix and foley | P1 | Verify | Audio | – | VO02 |
| [UX01](remaining.md#ux01--compare-map-studies-and-in-car-cues) · Compare map studies and in-car cues | P1 | Verify | Map and navigation | G | MAP04, FADE02 |

## Chapter 15

**[Driving and performance](remaining.md#15-driving-and-performance)** · Use the Chapter 00 baseline and the two passing pool cases. Isolate slow frames and compare the same routes and weather in both modes.

**Evidence so far** A mode round trip, isolated map timings, urban junction runs and the targeted suites have evidence. Sustained hardware frame pacing remains open.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| [PERF02](remaining.md#perf02--isolate-long-physics-and-rendering-frames) · Isolate long physics and rendering frames | P1 | Verify | Performance | – | PERF01 |
| [PERF04](remaining.md#perf04--trace-update-cost-and-the-first-sounds) · Trace update cost and the first sounds | P1 | Verify | Performance | – | PERF01 |
| [PERF05](remaining.md#perf05--soak-the-caches-through-repeated-encounters) · Soak the caches through repeated encounters | P1 | Verify | Performance | – | PERF01 |
| [QA03](remaining.md#qa03--rerun-the-full-regression-matrix) · Rerun the full regression matrix | P1 | Verify | QA | – | QA01, RIDE10 |
| [PERF06](remaining.md#perf06--measure-exploration-against-the-original-map) · Measure exploration against the original map | P1 | Verify | Performance and QA | G | AUD01, MAP04 |
| [QA07](remaining.md#qa07--protect-driving-while-changing-map-knowledge) · Protect driving while changing map knowledge | P1 | Verify | Performance and QA | G | SAVE01, MAP04, QA03 |

## Chapter 16

**[The full journey](remaining.md#16-the-full-journey)** · Exercise independent flags and real controls, then give unbriefed players a fresh save. Keep their first interpretations separate from the production notes.

**Evidence so far** The reader covers 17 chapters, 91 tasks, 95 cues and 39 V3 cases. An unfamiliar player still needs to try this journey without directions.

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
| Discovery01 | Start a new narrative journey. | [MODE01](remaining.md#mode01--choose-elsewhere-or-free-drive-without-losing-a-save) | [Browser](v3-checks.json) | A fresh profile started New Journey and skipped into driving. Cancelling another start preserved the save. |
| Discovery02 | Open the map immediately. | [MAP01](remaining.md#map01--let-the-first-bend-reveal-only-its-surroundings) | [Browser](map-studies/README.md) | The first bend shows the car, local relief and nearby roads. Check legibility with an unfamiliar player. |
| Discovery03 | Verify that distant destinations remain hidden. | [MAP01](remaining.md#map01--let-the-first-bend-reveal-only-its-surroundings) | [Browser](../../../tests/v3-map-menu.mjs) | The fresh map and Places exposed no distant targets. Known labels appeared as knowledge changed. |
| Discovery04 | Drive down a previously unknown road. | [MAP02](remaining.md#map02--learn-roads-at-speed-without-seeing-through-hills) | [Simulated](../../../tests/v3-knowledge.mjs) | Traversal strengthens local intervals. Entering a long road does not reveal its far end. |
| Discovery05 | Discover a junction. | [MAP02](remaining.md#map02--learn-roads-at-speed-without-seeing-through-hills) | [Simulated](../../../tests/v3-knowledge.mjs) | Only connected branches extend from a junction. Recovery and long jumps do not join isolated samples. |
| Discovery06 | Reverse along the same road. | [MAP02](remaining.md#map02--learn-roads-at-speed-without-seeing-through-hills) | [Simulated](../../../tests/v3-knowledge.mjs) | Reversing along the sampled road preserves the travelled section. |
| Discovery07 | Discover parallel roads at different elevations. | [MAP02](remaining.md#map02--learn-roads-at-speed-without-seeing-through-hills) | [Simulated](../../../tests/v3-knowledge.mjs) | Overlapping roads and both decks of Return Crossing stayed separate in both directions. |
| Discovery08 | Drive through a tunnel. | [MAP02](remaining.md#map02--learn-roads-at-speed-without-seeing-through-hills) | [Simulated](../../../tests/v3-knowledge.mjs) | Underpass poses left the trunk 9 m above unknown. Check the transition from a driving camera. |
| Discovery09 | Visit a landmark from an unexpected direction. | [MAP03](remaining.md#map03--recognise-a-place-before-naming-it) | [Simulated](../../../tests/v3-world.mjs) | Twelve sites admit both directions in clear and wet samples. Sign and terrain tests still need foliage and driver review. |
| Discovery10 | Approach the observatory before other landmarks. | [SITE05](remaining.md#site05--visit-north-meridian-early-and-late) | [Simulated](../../../tests/v3-narrative.mjs) | An early summit visit leaves the research story dormant. The road remains open. |
| Discovery11 | Discover locations before their associated dialogue. | [MEM01](remaining.md#mem01--remember-a-region-without-setting-a-destination) | [Simulated](../../../tests/v3-narrative.mjs) | Prior physical discovery survives an interrupted or later conversation. |
| Discovery12 | Trigger a recollection after physical discovery. | [MEM01](remaining.md#mem01--remember-a-region-without-setting-a-destination) | [Simulated](../../../tests/v3-narrative.mjs) | Recalling a visited place adds no redundant target. An unvisited place can gain an approximate hint. |
| Discovery13 | Ignore all optional landmarks. | [QA08](remaining.md#qa08--observe-discovery-without-giving-instructions) | [Partial](probes.json) | The inland comparison ran 130 active minutes on the earlier director. Check the full current journey while ignoring every optional site. |
| Discovery14 | Explore without accepting passengers. | [SITE04](remaining.md#site04--keep-an-unfamiliar-journey-optional) | [Simulated](../../../tests/v3-narrative.mjs) | The alternate R07 sequence can establish independence without a lift or summit visit. Verify natural pacing. |
| Navigation01 | Navigate to a known location. | [MAP04](remaining.md#map04--close-spoilers-across-the-route-and-driving-interfaces) | [Browser](../../../tests/v3-map-menu.mjs) | Known destinations can be selected from the map. A cancellation or exit during planning leaves no stale route. |
| Navigation02 | Search for an undiscovered location. | [MAP04](remaining.md#map04--close-spoilers-across-the-route-and-driving-interfaces) | [Unavailable](../../../tests/v3-map-menu.mjs) | There is no text search or autocomplete. The existing selector filters unknown names. Repeat if typed search ships. |
| Navigation03 | Inspect route previews. | [MAP04](remaining.md#map04--close-spoilers-across-the-route-and-driving-interfaces) | [Simulated](../../../tests/v3-navigation.mjs) | The moving preview stops at 160 m. Previewing an unknown connection does not add personal history. |
| Navigation04 | Verify no undiscovered landmark information leaks. | [MAP04](remaining.md#map04--close-spoilers-across-the-route-and-driving-interfaces) | [Browser](../../../tests/v3-map-menu.mjs) | Checked marker text, Places and hidden controls through selection, cancellation and mode changes. Check paired controller use. |
| Navigation05 | Check the minimap against the main map. | [MAP04](remaining.md#map04--close-spoilers-across-the-route-and-driving-interfaces) | [Simulated](../../../tests/v3-map.mjs) | Map and minimap use the same clipped geography and suppress unknown segments. Check both on a real drive. |
| Navigation06 | Verify navigation remains usable when the known network is incomplete. | [MAP04](remaining.md#map04--close-spoilers-across-the-route-and-driving-interfaces) | [Simulated](../../../tests/v3-navigation.mjs) | Eighteen destinations across 164,122 sampled positions produced 126 anonymous nudges without losing the route or arriving early. |
| Persistence01 | Save and resume. | [SAVE01](remaining.md#save01--migrate-the-old-journey-and-preserve-addressable-roads) | [Simulated](../../../tests/v3-modes.mjs) | All twelve approaches and trunk positions restored on the intended surface facing the saved direction. |
| Persistence02 | Switch to Free Drive. | [MODE01](remaining.md#mode01--choose-elsewhere-or-free-drive-without-losing-a-save) | [Browser](v3-checks.json) | Free Drive opened the full list of 18 places without advancing the narrative. |
| Persistence03 | Explore the entire map in Free Drive. | [MODE01](remaining.md#mode01--choose-elsewhere-or-free-drive-without-losing-a-save) | [Simulated](../../../tests/v3-modes.mjs) | Free Drive attempted checkpoints across 25,772 atlas roads with story keys unchanged. A continuous county drive is outstanding. |
| Persistence04 | Return to Elsewhere. | [MODE01](remaining.md#mode01--choose-elsewhere-or-free-drive-without-losing-a-save) | [Browser](v3-checks.json) | Continue returned to the original coastal lane and direction with the story directory still empty. |
| Persistence05 | Verify narrative discoveries remain unchanged. | [MODE01](remaining.md#mode01--choose-elsewhere-or-free-drive-without-losing-a-save) | [Browser](../../../tools/narrative/journey-menu.mjs) | A populated legacy fixture kept story, geography and settings through a mode round trip. |
| Persistence06 | Resume an older save. | [SAVE01](remaining.md#save01--migrate-the-old-journey-and-preserve-addressable-roads) | [Browser](../../../tests/v3-browser-history.mjs) | A 284.62 km history from 6b0b622 survived a same-origin source upgrade with all 1,685 personal intervals and place levels intact. |
| Persistence07 | Resume during deterioration. | [FADE01](remaining.md#fade01--let-recalled-geography-lose-definition) | [Browser](../../../tests/v3-browser-history.mjs) | At supplied decline 0.45 the three hints and the attenuated source ranges survived reload. Test a naturally reached decline. |
| Persistence08 | Resume after reconstruction. | [FADE02](remaining.md#fade02--rebuild-from-personal-roads-after-ignition) | [Browser](../../../tests/v3-browser-history.mjs) | After supplied reversal, three hints faded out and a new Keeper Pier visit survived another reload. |
| Persistence09 | Verify no permanent loss of exploration history. | [SAVE01](remaining.md#save01--migrate-the-old-journey-and-preserve-addressable-roads) | [Browser](../../../tests/v3-browser-history.mjs) | Interrupted commits and quota tests preserved the old save. Two Chromium tabs confirmed that even a change to one partition blocks an older writer. |
| Performance01 | Initial map opening. | [PERF06](remaining.md#perf06--measure-exploration-against-the-original-map) | [Measured](v3.md) | Timed cold map opens and heap on identical atlas data. Separate map cost from WebGPU boot. |
| Performance02 | Repeated map opening. | [PERF06](remaining.md#perf06--measure-exploration-against-the-original-map) | [Measured](map-studies/README.md) | The initial 120 reopens reused the paths and painted once each. Follow-up waits are in the report. |
| Performance03 | Rapid zooming and panning. | [PERF06](remaining.md#perf06--measure-exploration-against-the-original-map) | [Partial](map-studies/README.md) | The chart is locked. Wheel and drag checks cover unwanted movement. Zoom and pan timings do not apply. |
| Performance04 | High-speed road discovery. | [MAP02](remaining.md#map02--learn-roads-at-speed-without-seeing-through-hills) | [Measured](map-studies/README.md) | The 42 m/s browser run includes discovery and minimap work. Swept samples also have scripted checks. |
| Performance05 | Long-distance exploration. | [PERF06](remaining.md#perf06--measure-exploration-against-the-original-map) | [Measured](../../../tests/v3-browser-history.mjs) | The 284.62 km journey used 92,734 pose updates. This measures history growth without simulating a continuous car drive. |
| Performance06 | Dense urban roads. | [PERF06](remaining.md#perf06--measure-exploration-against-the-original-map) | [Measured](../../../tools/narrative/bench-v3-urban.mjs) | Three paired comparisons across 16 connected Crosstown sections. In the final one, 4,000 updates took a median 150.0 ms per km versus 136.9 ms. Profile full frames on hardware. |
| Performance07 | Approaching multiple junctions. | [PERF06](remaining.md#perf06--measure-exploration-against-the-original-map) | [Measured](v3-checks.json) | Measured the 50 m approaching five connected junctions. The final p95 rose from 0.1 ms to 0.2 ms. Hardware timing is still open. |
| Performance08 | Large accumulated discovery history. | [PERF06](remaining.md#perf06--measure-exploration-against-the-original-map) | [Measured](v3-checks.json) | Timed a real browser restore and changed save. The larger in-memory fixture writes 28,144 bytes from a 440,508-byte history. |
| Performance09 | Map changes during deterioration. | [FADE01](remaining.md#fade01--let-recalled-geography-lose-definition) | [Measured](map-studies/README.md) | The fading and reconstructed studies keep the same personal distance. The map test also checks path reuse. |
| Performance10 | Reconstruction after ignition. | [FADE02](remaining.md#fade02--rebuild-from-personal-roads-after-ignition) | [Partial](../../../tests/v3-browser-history.mjs) | The restored map accepts new geography after simulated reversal. Measure the actual ignition, window and map together on hardware. |

<!-- reader inputs ec11ffbb69ec6cd2f59707c0baf96c521948cd6153c86358739a953e2c27bd3d -->
<!-- reader outputs 8d7e54582974fdb8771823a95bbc8952fcacb5b5a6b3388df00133fdabd02aab -->
