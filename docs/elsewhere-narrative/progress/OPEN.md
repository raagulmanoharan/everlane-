# Elsewhere · Open work by chapter

**85 open** · 6 closed · 17 chapters. Story spoilers follow. Chapters organise development. Players can go anywhere.

[Work register](remaining.md) · [V3 brief](../Elsewhere-Implementation-Plan-V3.md) · [Acceptance cases](#acceptance-cases) · [Evidence](v3.md) · [Workbook](Elsewhere-Chapters.xlsx)

Edit the register and run `python3 tools/narrative/tracker.py --sync`. This index follows that file. **Verify** means the implementation still needs acceptance evidence.

| Chapter | Open | Next open item |
|---|---:|---|
| [00 Shared foundations](#chapter-00) | 4 | PERF01 · Measure the actual game on hardware |
| [01 Almost white](#chapter-01) | 8 | OP02 · Refine A01–A08 at normal exposure |
| [02 A memory of the sea](#chapter-02) | 4 | SEA01 · Fit the words and the glass before the reveal |
| [03 The photographer](#chapter-03) | 7 | ARC05 · Resume the request at the window |
| [04 Familiar voices](#chapter-04) | 4 | VO08 · Record R01–R04 and the bakery |
| [05 The fisherman](#chapter-05) | 3 | RIDE05 · Count a real pass of the fisherman’s house |
| [06 The schoolteacher](#chapter-06) | 5 | RIDE10 · Clear the secondary teacher approach |
| [07 The island remembers](#chapter-07) | 7 | ENV01 · Only credit a change that was presented |
| [08 The reluctant passenger](#chapter-08) | 3 | VO06 · Record the reluctant passenger and driver |
| [09 Roads she never knew](#chapter-09) | 4 | AIR03 · Ground R08 in a voluntary view |
| [10 The last hitchhiker](#chapter-10) | 3 | VO07 · Record the final hitchhiker and driver |
| [11 Losing the island](#chapter-11) | 6 | ARC08 · Protect silence and attention |
| [12 Turning the key](#chapter-12) | 5 | ARC09 · Protect personal history across sessions |
| [13 The final window](#chapter-13) | 4 | ARC06 · Respect the memory flag at the end |
| [14 Cast and sound](#chapter-14) | 6 | ART01 · Differentiate the five adults |
| [15 Driving and performance](#chapter-15) | 6 | PERF02 · Isolate long physics and rendering frames |
| [16 The full journey](#chapter-16) | 6 | QA02 · Test flag isolation and production boundaries |

## Chapter 00

**[Shared foundations](remaining.md#00-shared-foundations)** · Review the legacy and new save cases first. Finish PERF01 on hardware in parallel. The Chapter 00 report includes the baseline, run commands and reasons to reject a comparison.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| PERF01 · Measure the actual game on hardware | P1 | Partial | Performance | – | – |
| AUD01 · Baseline the shared county and agree ownership | P1 | Verify | Lead integration | A | – |
| MODE01 · Choose Elsewhere or Free Drive without losing a save | P0 | Verify | Lead integration | B | AUD01 |
| SAVE01 · Migrate the old journey and preserve addressable roads | P0 | Verify | Memory and persistence | B | MODE01 |

## Chapter 01

**[Almost white](remaining.md#01-almost-white)** · Play the opening from a cold start. Review the first eleven takes of VO02 here and the nine ride takes in Chapter 03.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| OP02 · Refine A01–A08 at normal exposure | P2 | Partial | Cinematic | – | – |
| OP01 · Verify the actual first launch and replay | P1 | Verify | Cinematic | – | – |
| PERF03 · Recheck startup with voices | P1 | Verify | Performance | – | PERF01 |
| MAP01 · Let the first bend reveal only its surroundings | P1 | Verify | Map and navigation | C | SAVE01 |
| MAP02 · Learn roads at speed without seeing through hills | P1 | Verify | Memory and persistence | C | MAP01 |
| MAP03 · Recognise a place before naming it | P1 | Verify | World design | C | MAP02 |
| MAP04 · Close spoilers across the route and driving interfaces | P0 | Verify | Map and navigation | C | MAP03 |
| MAP05 · End the opening with the destination question | P1 | Partial | Narrative systems | D | OP01 |

## Chapter 02

**[A memory of the sea](remaining.md#02-a-memory-of-the-sea)** · Time both lines against the hidden coastline. Drive the short approaches and the inland alternative.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| SEA01 · Fit the words and the glass before the reveal | P1 | Fix | Geography | – | – |
| VO03 · Record the two window lines | P1 | Missing | Audio | – | VO01 |
| SEA02 · Hear the sea through the moving window | P1 | Verify | Audio | – | SEA01, VO03 |
| MEM01 · Remember a region without setting a destination | P1 | Verify | Narrative systems | C | MAP03 |

## Chapter 03

**[The photographer](remaining.md#03-the-photographer)** · Try passing, pulling over and leaving mid-request. Finish the VO02 review, then drive with him and return to the turnout alone. Start the shared cast checks here.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| ARC05 · Resume the request at the window | P1 | Fix | Cabin | – | – |
| RIDE01 · Meet the photographer without a prompt | P1 | Verify | Cabin | – | ARC05 |
| VO02 · Direct the existing 20 performances | P1 | Partial | Audio | – | – |
| RIDE02 · Hold B05–B10 in real driving | P1 | Verify | QA | – | RIDE01 |
| RIDE03 · Keep every visible passenger present | P1 | Verify | Cabin | – | RIDE01 |
| RIDE04 · Return to his turnout in the same light | P1 | Partial | Geography | – | RIDE03 |
| PATH01 · Drive one complete discovery journey | P1 | Partial | Lead integration | D | MAP04, MAP05, MEM01, RIDE04 |

## Chapter 04

**[Familiar voices](remaining.md#04-familiar-voices)** · Follow the first four broadcasts from the little car to the long absence. Visit Orchard twice and listen for the bakery memory.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| VO08 · Record R01–R04 and the bakery | P1 | Missing | Audio | – | VO01 |
| AIR01 · Validate R01–R04 in context | P1 | Verify | Director | – | – |
| ENV03 · Return to the Orchard bakery | P1 | Verify | World | – | – |
| MEM02 · Return to the cinema and baths as ordinary places | P1 | Partial | Narrative systems | E | MEM01, ENV03 |

## Chapter 05

**[The fisherman](remaining.md#05-the-fisherman)** · Drive past the empty bend, then try a U-turn and a detour. Record all seven lines together. Rehearse F01–F05 now and keep RIDE06 open for the second journey in Chapter 12.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| RIDE05 · Count a real pass of the fisherman’s house | P1 | Fix | Geography | – | – |
| VO04 · Record the fisherman and his return | P1 | Missing | Audio | – | VO01 |
| SITE01 · Trace the wharf and gauge house from the road | P1 | Partial | World design | E | PATH01, RIDE05 |

## Chapter 06

**[The schoolteacher](remaining.md#06-the-schoolteacher)** · Clear the second approach to Departure Court. Hear the repeated names and watch the same row of houses on different visits.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| RIDE10 · Clear the secondary teacher approach | P1 | Fix | World | – | – |
| VO05 · Record the schoolteacher | P1 | Missing | Audio | – | VO01 |
| RIDE07 · Ride with the schoolteacher | P1 | Verify | QA | – | RIDE10 |
| ENV07 · Make the Court lose individuality | P1 | Partial | World | – | – |
| SITE02 · Find the winter garden and departure court out of order | P1 | Partial | World design | E | PATH01, RIDE10 |

## Chapter 07

**[The island remembers](remaining.md#07-the-island-remembers)** · Test a missed display before a successful one. Revisit Orchard, Blue Hour Baths and North Meridian in different conditions, including a reload.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| ENV01 · Only credit a change that was presented | P1 | Fix | World | – | – |
| ENV02 · Preserve rarity across reloads | P1 | Partial | World | – | ENV01 |
| ENV04 · Read a recent route at the cinema | P1 | Verify | World | – | ENV01, ENV02 |
| ENV05 · Keep the baths in the reflection | P1 | Verify | World | – | ENV01, ENV02 |
| ENV06 · Connect Meridian to the radio and puddle | P1 | Verify | World | – | ENV01, ENV02 |
| ENV08 · Check the quieter alternatives | P2 | Partial | World | – | – |
| SITE03 · Audit the twelve landmark approaches and quieter roads | P1 | Partial | World design | E | PATH01, MAP03 |

## Chapter 08

**[The reluctant passenger](remaining.md#08-the-reluctant-passenger)** · Approach Old-Growth Grove before and after an inconsistency. Keep driving beyond his last request and try stopping midway.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| VO06 · Record the reluctant passenger and driver | P1 | Missing | Audio | – | VO01 |
| RIDE08 · Give the reluctant passenger time | P1 | Verify | QA | – | – |
| SITE04 · Keep an unfamiliar journey optional | P1 | Verify | Narrative systems | E | PATH01, RIDE08 |

## Chapter 09

**[Roads she never knew](remaining.md#09-roads-she-never-knew)** · Try braking, accelerating, driving steadily, revisiting familiar ground and choosing a new road. Compare intentional scenic stops with involuntary ones.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| AIR03 · Ground R08 in a voluntary view | P1 | Partial | Geography | – | – |
| VO09 · Record the interactive broadcasts | P1 | Missing | Audio | – | VO01 |
| AIR02 · Tie R05–R07 to observed behaviour | P1 | Verify | Director | – | ARC01 |
| MEM03 · Recognise a road June never took | P1 | Verify | Narrative systems | E | MEM01, AIR02 |

## Chapter 10

**[The last hitchhiker](remaining.md#10-the-last-hitchhiker)** · Test an early approach and a later one after awareness. Let the driver and stranger share a long stretch of road.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| VO07 · Record the final hitchhiker and driver | P1 | Missing | Audio | – | VO01 |
| RIDE09 · Meet the final hitchhiker late | P1 | Verify | QA | – | ARC01 |
| SITE05 · Visit North Meridian early and late | P1 | Verify | Narrative systems | E | PATH01, RIDE09 |

## Chapter 11

**[Losing the island](remaining.md#11-losing-the-island)** · Compare long drives with different choices, including refusals. Review the five farewell lines and test a long delay before parking.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| ARC08 · Protect silence and attention | P1 | Verify | QA | – | ARC05 |
| ARC07 · Earn the arc on different routes | P1 | Verify | Director | – | ARC01 |
| END01 · Stage the decline over a lived drive | P1 | Partial | Director | – | ARC07 |
| VO10 · Record D01–05 | P1 | Missing | Audio | – | VO01 |
| END02 · Make disconnection safe and readable | P1 | Verify | Cabin | – | – |
| FADE01 · Let recalled geography lose definition | P1 | Verify | Memory and persistence | F | MEM03, END01 |

## Chapter 12

**[Turning the key](remaining.md#12-turning-the-key)** · Restart with two different driving histories. Revisit the fisherman’s bend, comparing the first pass from Chapter 05 with the restored red house.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| ARC09 · Protect personal history across sessions | P1 | Verify | Director | – | ARC02, ARC03 |
| END03 · Reveal a personal place on restart | P1 | Partial | Cinematic | – | END02 |
| END04 · Retain the reconstructed world | P1 | Verify | Director | – | ARC09, END03 |
| RIDE06 · Prove both fisherman journeys | P1 | Verify | QA | – | ARC04, RIDE05, END03 |
| FADE02 · Rebuild from personal roads after ignition | P1 | Verify | Memory and persistence | F | FADE01, ARC09, END04 |

## Chapter 13

**[The final window](remaining.md#13-the-final-window)** · Return to the earlier coast in both directions. Test a different coast, disabled memory, reloads and continued driving after the title.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| ARC06 · Respect the memory flag at the end | P1 | Fix | Director | – | ARC02 |
| SEA03 · Recognise the final coast | P1 | Verify | QA | – | SEA02, ARC02, ARC06 |
| END05 · Finish actual credits | P1 | Partial | Lead | – | ARC02 |
| FADE03 · Carry the reconstructed map past the final window | P1 | Verify | Lead integration | F | FADE02, SEA03, END05 |

## Chapter 14

**[Cast and sound](remaining.md#14-cast-and-sound)** · Work on each rider during their chapter. Compare all five together and listen to every recording batch against the same engine and weather mix.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| ART01 · Differentiate the five adults | P1 | Partial | Character | – | – |
| ART02 · Finish gestures, posture and exits | P1 | Partial | Character | – | – |
| ART03 · Fit, load and release all five safely | P1 | Verify | Cabin | – | ART02 |
| ART04 · Validate exported assets on the target renderer | P1 | Verify | Character | – | ART01, ART02 |
| VO11 · Review the live mix and foley | P1 | Verify | Audio | – | VO02 |
| UX01 · Compare map studies and in-car cues | P1 | Verify | Map and navigation | G | MAP04, FADE02 |

## Chapter 15

**[Driving and performance](remaining.md#15-driving-and-performance)** · Use the baseline from preparation. Resolve the pool assertion, isolate slow frames and run the same route and weather tests with story features enabled and disabled.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| PERF02 · Isolate long physics and rendering frames | P1 | Verify | Performance | – | PERF01 |
| PERF04 · Trace update cost and the first sounds | P1 | Verify | Performance | – | PERF01 |
| PERF05 · Soak the caches through repeated encounters | P1 | Verify | Performance | – | PERF01 |
| QA03 · Rerun the full regression matrix | P1 | Verify | QA | – | QA01, RIDE10 |
| PERF06 · Measure exploration against the original map | P1 | Verify | Performance and QA | G | AUD01, MAP04 |
| QA07 · Protect driving while changing map knowledge | P1 | Verify | Performance and QA | G | SAVE01, MAP04, QA03 |

## Chapter 16

**[The full journey](remaining.md#16-the-full-journey)** · Exercise independent flags and real controls, then give unbriefed players a fresh save. Keep their first interpretations separate from the production notes.

| Work | Priority | Status | Responsibility | Phase | Needs |
|---|---|---|---|---|---|
| QA02 · Test flag isolation and production boundaries | P1 | Verify | QA | – | ARC06 |
| QA04 · Run an actual input and accessibility pass | P1 | Verify | QA | – | – |
| QA05 · Test the story without explaining it | P1 | Verify | Research | – | ARC07, SEA03, END04, RIDE03 |
| QA06 · Maintain the release evidence and handoff | P1 | Partial | Lead | – | QA02, QA03, QA04, QA05, PERF02, PERF03, PERF04, PERF05, VO11, ART04 |
| QA08 · Observe discovery without giving instructions | P1 | Missing | Performance and QA | G | PATH01, SITE03, FADE03, QA05 |
| QA09 · Maintain the chapter record in Git | P1 | Verify | Lead integration | G | AUD01, QA06 |

## Acceptance cases

These are assignments from V3 §17. Each link leads to the chapter with the owner, evidence, outstanding checks and acceptance criteria. Assignment alone does not establish a pass.

| Case | Exercise | Work |
|---|---|---|
| Discovery01 | Start a new narrative journey. | [MODE01](#chapter-00) |
| Discovery02 | Open the map immediately. | [MAP01](#chapter-01) |
| Discovery03 | Verify that distant destinations remain hidden. | [MAP01](#chapter-01) |
| Discovery04 | Drive down a previously unknown road. | [MAP02](#chapter-01) |
| Discovery05 | Discover a junction. | [MAP02](#chapter-01) |
| Discovery06 | Reverse along the same road. | [MAP02](#chapter-01) |
| Discovery07 | Discover parallel roads at different elevations. | [MAP02](#chapter-01) |
| Discovery08 | Drive through a tunnel. | [MAP02](#chapter-01) |
| Discovery09 | Visit a landmark from an unexpected direction. | [MAP03](#chapter-01) |
| Discovery10 | Approach the observatory before other landmarks. | [SITE05](#chapter-10) |
| Discovery11 | Discover locations before their associated dialogue. | [MEM01](#chapter-02) |
| Discovery12 | Trigger a recollection after physical discovery. | [MEM01](#chapter-02) |
| Discovery13 | Ignore all optional landmarks. | [QA08](#chapter-16) |
| Discovery14 | Explore without accepting passengers. | [SITE04](#chapter-08) |
| Navigation01 | Navigate to a known location. | [MAP04](#chapter-01) |
| Navigation02 | Search for an undiscovered location. | [MAP04](#chapter-01) |
| Navigation03 | Inspect route previews. | [MAP04](#chapter-01) |
| Navigation04 | Verify no undiscovered landmark information leaks. | [MAP04](#chapter-01) |
| Navigation05 | Check the minimap against the main map. | [MAP04](#chapter-01) |
| Navigation06 | Verify navigation remains usable when the known network is incomplete. | [MAP04](#chapter-01) |
| Persistence01 | Save and resume. | [SAVE01](#chapter-00) |
| Persistence02 | Switch to Free Drive. | [MODE01](#chapter-00) |
| Persistence03 | Explore the entire map in Free Drive. | [MODE01](#chapter-00) |
| Persistence04 | Return to Elsewhere. | [MODE01](#chapter-00) |
| Persistence05 | Verify narrative discoveries remain unchanged. | [MODE01](#chapter-00) |
| Persistence06 | Resume an older save. | [SAVE01](#chapter-00) |
| Persistence07 | Resume during deterioration. | [FADE01](#chapter-11) |
| Persistence08 | Resume after reconstruction. | [FADE02](#chapter-12) |
| Persistence09 | Verify no permanent loss of exploration history. | [SAVE01](#chapter-00) |
| Performance01 | Initial map opening. | [PERF06](#chapter-15) |
| Performance02 | Repeated map opening. | [PERF06](#chapter-15) |
| Performance03 | Rapid zooming and panning. | [PERF06](#chapter-15) |
| Performance04 | High-speed road discovery. | [MAP02](#chapter-01) |
| Performance05 | Long-distance exploration. | [PERF06](#chapter-15) |
| Performance06 | Dense urban roads. | [PERF06](#chapter-15) |
| Performance07 | Approaching multiple junctions. | [PERF06](#chapter-15) |
| Performance08 | Large accumulated discovery history. | [PERF06](#chapter-15) |
| Performance09 | Map changes during deterioration. | [FADE01](#chapter-11) |
| Performance10 | Reconstruction after ignition. | [FADE02](#chapter-12) |

<!-- reader inputs 4f7f04c505312da46ba2e7e2643694c47a34365803b6ed0b07616dbc2f03ac40 -->
