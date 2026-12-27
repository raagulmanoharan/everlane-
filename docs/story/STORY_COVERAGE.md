# Elsewhere · Story Mode V6 coverage

[Source of truth](../elsewhere-narrative/STORY_MODE_V6.md) · [Status and owners](PROGRESS.md) · [Recording sheet](SCRIPT.md) · [Route](ROUTE.md) · [Prior play evidence](QA_REPORT.md) · [New checks](../../tests/story-v6-coverage.mjs)

**The story has all 18 director entries and all 122 approved lines.** Eight simulated journeys reached continued driving after the credits. One important exception survives. A driver who never approaches a hidden coast before the interview can reach the final window without having experienced the first. Keep that route playable. A voice describing a coast in the middle of the hills would give away the mechanism.

The audit started at `4b26a39` and includes the local director changes. The implementation follows the current [rider decision](IMPLEMENTATION_PLAN.md). A normal approach initiates a cinematic pull-in, the actual boarding waits for a safe stop and the player retains the option of taking another road. V6 has **two** roadside characters, three other speaking roles and one ending. The earlier caretaker, June as a child in the car, additional riders, errands and archival summer film are superseded. None are outstanding character builds for this script.

## What could still break the story

| Priority | Finding | Decision and acceptance |
| --- | --- | --- |
| High · V6 01 and finale | The first window used to expire at 47 minutes, including an eligible return just as the destination conversation became due. | **Fixed and tested** in the [director](../../src/narrative/v6-director.js). A valid bend can now precede the destination exchange or follow its uninterrupted minute of driving before the reveal. Verify the late approach with real steering, sea sound and actual glass in view. |
| High · V6 01 | Turning inland six seconds into the window exchange and returning repeated its first three lines. Changing direction during the last line could pair two different lane addresses. | **Fixed and tested.** Finish the spoken recollection once. Invalidate that opening and wait for a fresh, hidden stretch before moving the glass. A detour, momentary reverse and change of direction each passed with a reload, visible sea and a new eligible address. |
| High · finale | The first window could open with only about 20 m of cover at walking speed. After restarting, normal acceleration could use that entire distance during the five-second return fade and leave the credits pending. | **Fixed and tested.** The host now finds a safe start farther back on the same hidden lane only under black. The desired pane mark is preserved. A short stretch can begin the regulator during the fade, which finishes on its own clock. 78 simulated short returns on the actual atlas reached continued driving. No change to driver input or post-restart location. |
| High · V6 01 and finale | A completely inland drive or a stale saved approach has no usable address. The gap affects the meaning of the ending. | **Fallback tested, experiential gap open.** Under blackout the [host](../../src/main.js) can use the surveyed Headland Approach at station 62. No new interview after the reveal. Review wrong turns and an immediate turn away after restarting. The credits require a suitable coast, the remembered direction when available and then 30 s of movement. Driving away can defer them indefinitely. |
| High · V6 04 | A driver could hear about the house, leave before passing the plot and generate a *new* house after the second ignition. | **Fixed and tested.** Freeze the existing state on reversal. Tested newly empty and previously restored plots through a later crossing and reload. Confirm on an unprompted return with a mirror in view. |
| High · WR01–04 | Passing the script and recording checks cannot establish who an unbriefed listener thinks answered June, how the Photographer handles the camera or how the Stranger reacts to the page. | **Partial.** [Blind rehearsals and dry listening](CAST_AUDIT.md) identified three independent voices at the reveal. Check the change of acoustic space, speech against engine load and the held exit in a complete unprompted run. |
| Medium · WR05–08 | Location and speed legitimately change the edit. A bend can pass too early. The research approach can occur too late. The returned board can be missed. | **Conditional by design.** Sample filmed approaches with fresh readers before broadening a trigger. The surveyed route uses Greyhaven Picture Field and an adapted research frontage. It bypasses the original Orchard screen, suspension bridge and observatory. The brief expresses a route preference, without requiring entry at those places. |
| Medium · WR09–13 | Prior desktop evidence predates the latest local changes. No new end-to-end hardware measurement or first-person comprehension study is included here. | **Open acceptance.** Run ordinary, faster and slower uninterrupted drives, including both declined rides and the late approach. Check frame pacing, sightlines, deterioration, map return, touch ignition and the carried memory. |

## What an unbriefed reader understood

In a caption-only reading of the route missing every optional encounter, the reader understood the reconstruction and June's brother but felt like an observer. After the complete transcript, the Stranger hearing the interviewer at 33:10 and the observed stop at 41:54 made the driver a participant. The reader recognised the player as the brother at 50:42. The 42 seconds between “There was someone with me” and “I can't remember who” felt ambiguous without the changing world.

Another agent heard the opening, revelation and loss recordings with pauses removed. They heard three distinct voices, understood who answered “Yes” and recognised June as the one forgetting. They were less certain about “Leave it running.” These two checks separately test the written arc and vocal identities. They do not measure comprehension in the running mix.

A fresh source audit found a chase-camera problem. If the driver kept looking at the Photographer after his request to leave, his presence prevented the entire town exchange. [Regression cases](../../tests/story-v6-sequence.mjs) now keep him visible and silent through the house, cinema and engine, preserve his seat through a second bay and defer the second shutter until the car is empty. A stop at 45:02 can now produce the echo after the protected minute of driving following “Nowhere”. An occupied seat still rules out a second lift. Once the revelation has begun, its prescribed silence takes precedence over a late shutter.

## Scene by scene

IDs are internal. Line ranges refer to the [runtime script](../../src/narrative/v6-lines.js). The [sequence](../../src/narrative/v6-sequence.js) defines silence and time gates. Its [director](../../src/narrative/v6-director.js) owns completion, expiry, interruption and persistence. Each row below has a runtime path and automated coverage. The last column records the boundary of the check or remaining field work.

| Scene and lines | Trigger and consequence | Verification and limit |
| --- | --- | --- |
| Opening · opening01–15 | [Six marks](../../src/narrative/opening.js), 45 s. Page, chair, rain, off-white car, passenger glass, destination question and title. Skip or completion hands the parked car to the player for ignition. | Opening tests cover each skip boundary, held tabs, reduced motion and replay. Listen for the separate room before the rain. |
| 01 · window01–04 | ≥120 s of forward driving, clock ≥180 s, verified hidden sea and sufficient headroom. [Physical pane](../../src/narrative/window.js) uses one regulator curve and mixes the ocean into the cabin. Retain lane, direction and opening point. | 140 coast and return combinations and 78 short return cases. Late and entirely missed cases below. Surveyed through a forward field, side views remain a risk. |
| 02 · familiarity01–04 | A [surveyed turn](../../src/narrative/v6-route.js) at 7–9 min. Wait for the actual bend. Changing road or direction cancels confirmation. | Twelve bends sampled at 25, 50 and 75 km/h. This optional exchange often expires on faster drives. |
| Photographer · photographer01–14 | Coastal turnout at 10–20 min. Waiting, appeal, stationary boarding, door, weight and belt. “Lovely” waits for the seat. Wait 20 driving seconds before the light, 30 s in the story, then shutter, apology and 45 s before the request to leave. | [Rider](../../tests/story-v6-riders.mjs) and [pull-in](../../tests/story-v6-pull-in.mjs) tests cover poses, contacts, cuts, hazards and exits. Review hand transfer, gaze and camera contact at full speed. |
| 03 · echo | Same shutter ≥120 s after actual departure while alone. A missed lift or a subsequent boarding prevents the echo. | Reload between departure and echo. Two shutter requests on accepted routes, zero on declined routes. Review whether the second sound is audible without a sting. |
| 04 · house01–04 | First valid forward approach to the gap in Greyhaven. The plot can stay empty. A continuous crossing, absence from view and distance permit the restored house. | Tested plots, mirrors, saved return and post-reversal state. Confirm that a new player recognises the same site. |
| 05 · cinema01–03 | Forward screen view or suitable parked view of the open-air field. The earlier town memory expires if the screen comes first. | [Sightline](../../tests/story-v6-geography.mjs) and [route](../../tests/story-v6-reach.mjs) tests. Check the entrance and screen at actual speed. |
| 06 · driver01–04 | Engine running on a quiet stretch. An earlier coastal drive after declining the Photographer or a voluntary detour can supply the exchange once. | Conditional and no-engine paths tested. The script leaves radio and volume settings alone. |
| Stranger · stranger01–19 | Upland turnout at 30–40 min. Silent boarding, 30 driving seconds, longer silences, page four seconds after “Wait”, warning and unseen or stopped exit. | The sound test checks sample reuse. A visible rider may stay in the seat, even into later interview scenes. Check stillness, hands, mirror and whether the warning reads as ordinary speech. |
| 07 · road01–05 | New traversal during observation, from the [driven journal](../../src/narrative/knowledge.js). No claim on an already driven road. | Route tests and negative path. A witnessed voluntary stop can take precedence over this question. |
| 08 · stop01–04 | The driver was rolling, braked, stopped safely for several seconds and remains stopped at each relevant line. Only a timely departure gets the last reply. | Surveyed 38 stop cases. Tested both short and sustained stops. A person continuing to drive hears no stop claim. |
| 09 · meridian01–06 | Actual facility approach or loaded summit. A surveyed early arrival can advance the exchange. No required entrance. | A 52 km/h survey reached the sign in time. A 45 km/h survey missed the optional exchange. Check lettering in weather. |
| 10 · destination01–09 | Essential around minute 47, after quiet. “Nowhere” and the ordinary afternoons. Store the actual moving clock. | All eight journeys. Driving time after the answer survives a 40 s stop. |
| Reveal · reveal01–23 | Essential after the drive. Room, recorder, chair, page, first naming of June, 20 driving seconds, the Driver's “Yes”, five seconds without room tone, breath and “Leave it running.” | Ordered playback and acoustic transitions tested. Steering stays available. Blind interpretation of the final replies is a separate criterion. |
| Loss · loss01–08 | Essential near minute 55. [Climate](../../src/narrative/v6-weather.js), map and ambience decline. Last recollection, interrupted room and silence. | Timing and preservation of personal roads tested. Check late visibility, light and sound continuity under motion. |
| Disconnection | The [ending](../../src/narrative/ending.js) fades ambience and motor, covers the screen before relocating, holds silence about eight seconds, then offers the real ignition. | Session and sequence tests cover blackout, reload and key. No automatic restart. Confirm dashboard and prompt legibility. |
| Final | Restore personal geography and soft light. Same window motion and sound on the saved coast. No return of the interview. | Positive and missed-first-window branches tested. Actual composition and meaning remain viewer questions. |
| Credits | After 30 s of driving, five brief cards over movement, then continued exploration with no new speech. | All eight branches reached continued play. The seven reload runs also checked later crossings and silence. |

## Environmental clues and navigation

The [place survey](../../src/narrative/places.js), [print and scenery code](../../src/narrative/v6-clues.js) and [station addresses](../../src/narrative/v6-route.js) implement the eight clues. The [asset register](ASSET_REGISTER.md) links earlier images. These clues are independent of the ending conditions.

| Clue | Runtime evidence and residual check |
| --- | --- |
| 1 and 8 | One VISIT MERE COUNTY board on `coast-feeder-88` station 25, same slogan on return. The alternative coast can miss this board. |
| 2 | FENWICK 35, “Keep the moment.” on `greywater-coast/part-86-1` station 26. Check whether a viewer notices the camera connection. |
| 3 | THE LONG AFTERNOON, “Last showing 8:30” at `coast-feeder-68` station 637. The [field](OPEN_AIR.md) is open-air and has a drivable approach. |
| 4 | [Uncaptioned road image](../../public/assets/story/greywater.webp) at part 84-1 station 61. Check visibility at walking speed. |
| 5 | Shelter at `belt--24-4/part-1-2` station 28 with the participant request and autobiographical-memory study in small print. |
| 6 | NORTH MERIDIAN, Research Facility, Authorised access only at `belt--24-4/part-7-2` station 138. |
| 7 | The cottage at town station 463 uses the real plot and a presentation variation. The site remains accessible without hearing the line. |

[Session modes](../../src/narrative/modes.js) and [flags](../../src/narrative/flags.js) isolate Story and Free Roam. [The chart](../../src/narrative/reach-memory.js) combines observed and recalled geography. Only the driver's own discoveries survive loss of source detail. The route check covered six signed exits, 18 optional county associations plus the cinema, saved charts and reconstitution. Connecting every destination in one compulsory hour would undermine the no-objectives brief.

## Evidence from this audit

Run with Node 24 in the repository. The new [coverage test](../../tests/story-v6-coverage.mjs) uses production scheduling, line tables and save parsing, with supplied places, motion and actor signals. It advances ordinary 0.2 s steps without QA jumps, deadline edits or forced scene calls. The opening handoff is represented by its watched or skipped duration. No GPU, mixer output or human driver is implied.

| Journey | Lines after opening | Outcome |
| --- | ---: | --- |
| Both board | 107 | Both departures, two shutters, Stranger page and saved coastal return |
| Photographer only | 88 | Two shutters, no Stranger page |
| Stranger only | 93 | No shutters, Stranger page |
| Neither | 74 | Optional geographical exchanges still play |
| First suitable coast at 47:00 | 74 | Window exchange at 2820.2 s, destination 2910.4 s, reveal 3040.4 s |
| Coast at 48:20 with a 40 s stop | 74 | Destination at 2820.2 s, window exchange 2974.0 s, reveal 3065.4 s |
| Inland until blackout | 70 | No invented first exchange. Fallback coast after ignition |
| All optional sites bypassed | 44 | Engine, destination, reveal, loss and silent final pane. Hidden, paused, loading and collision intervals held the clock |

The first seven include six en-route save and reload checks, a reload at blackout and one after credits. The recording sheet, 15 opening cues, 107 later cues and available MP3 filenames agree with no orphaned files. The sound suite checks SHA-256, model revision, duration and role. Cast `7b0e2bb1004e` has 36 Researcher, 51 June, 8 Driver, 13 Photographer and 14 Stranger recordings. The two passenger scenes also contain Driver lines. There is no added score.

| Commands run | Result and scope |
| --- | --- |
| `node tests/story-v6-coverage.mjs` | Passed. Eight director journeys, three interrupted window exchanges and recording-sheet consistency. |
| `node tests/story-v6-sequence.mjs --coasts` | Passed. Script versus brief, gates, interruptions, saves, visible rider, decline routes, cutoff, credits and 140 sampled speed combinations plus 78 starts with little remaining cover. |
| `node tests/story-v6-foundation.mjs` | Three passed. Existing progress, independent slots, weather clock and developer bookmarks. |
| `node tests/story-v6-geography.mjs` and `node tests/story-v6-reach.mjs` | Passed. Real atlas, sampled lanes, approaches, plot, screen, mirrors, memory, detours and route lengths. |
| `node tests/narrative-opening.mjs`, `node tests/narrative-sound.mjs`, `node tests/narrative-session.mjs` | Nine opening and 29 sound tests plus the session checks passed. Clock, effects, cast, ignition, window geometry and fallback. |
| `node tests/story-v6-riders.mjs` and `node tests/story-v6-pull-in.mjs` | Passed during the audit. Non-raster rig and Jolt checks. Both high-speed approaches reached boarding and driving. Impact and recovery aborted the respective tests as intended. |

For a blind reading, set `STORY_TRANSCRIPTS` to an output directory when running the coverage test. The two files contain only time and caption text. Both include the opening. File 01 bypasses all optional sites and file 02 follows the complete script. These readings cannot communicate the glass moving, the page sound or the silent return.

**Current browser evidence** · [Three drive traces](evidence/cast/run.json) and [build boundaries](QA_REPORT.md#browser-drives-for-this-change). The desktop drive joined all 18 events and all 122 cues. A separate run skipped the opening and arrived too early for the optional bend. Its explicit expectation failed. Slowing the coast to 42.5 km/h let the third run complete all 17 later events with the opening skipped. The latest changes to fingers and contact shading have separate rig and visual checks.

**Earlier browser evidence** includes the [native-clock opening drive](evidence/wr4-native.json), [stepped opening drive](evidence/wr4-drive.json) and [declined route](evidence/wr2solo.json). The native-opening record lists 18 completed events and 122 ordered captions with successful audio responses in 3502.6 active seconds. Its own scope states that simulation advanced between selected frames and that the build predates later edits. This report does not count earlier footage as a fresh live test. The [ongoing tracker](PROGRESS.md) owns human and device acceptance.
