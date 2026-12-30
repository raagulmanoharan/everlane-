# West Reach · Story Mode V6

## Open road · After hours

[Rain and low mist](../art-direction/after-hours/mist/README.md) · Open Drive · Wet roads keep their blacks, with stronger drifting fog in the middle distance. Eighteen renderer, terrain and water checks passed. See the matched WebGL2 views and limitations. Story acceptance is unchanged.

[The signal](../art-direction/after-hours/tide/film/README.md) · Two promotional edits of Open Drive at dc95cda. Twenty-two camera scenes, fifteen local sets, an editable title and two timed Cycles cuts. This checkpoint leaves the driving build unchanged.

[The harbour at dusk](../art-direction/after-hours/tide/README.md) · Open Drive, following a09ac61. The coastal profile, wind waves, surface sampling and camera response are implemented. Site, material and light tests passed. The running browser supplied the road and cabin frames. Story triggers and saves are unchanged.

[Weather and approaches](../art-direction/after-hours/weather/README.md) · Open Drive 318b8a6, based on ef8fba5. Packaged drive, map and resume passed. Restored relief at street scale, repaired approach clearances and refined the road materials, light and weather. Automated drives and browser captures are separate from human playtesting. No narrative or save changes.

[Fieldbook](../art-direction/after-hours/Elsewhere-Fieldbook.pdf) · Documents 537c060. One plate and one approach page for each of the twelve destinations. First-person and chase stills, separate from the Jolt test runs.

[The last turn](../art-direction/after-hours/README.md#the-last-turn) · Following 984b3d6. Twelve dressed approach roads, a dry road behind the beacon and nineteen stop surveys. Automated vehicle runs, desktop and touch map checks and game stills complete. Physical device and human review outstanding.

[Island survey and Blender sources](../art-direction/after-hours/README.md) · Integrated and tested on a feature branch. A single default drive, full public map, 12 rebuilt foregrounds and seven new lanes. The old story records below describe optional archived URLs. Desktop hardware and physical touch review remain open.

## V7 production

- [V7 07 · The long way home in twenty minutes](../elsewhere-narrative/still/PRODUCTION.md#twenty-minute-drive) · Separate story clock and save. Playable, with provisional character voices and staging. Historical evidence remains below.

- [V7 07 · Review the revised ending in context](../elsewhere-narrative/v7/STATUS.md#task-07) · provisional, historical results retained.

- [V7 07 · Play The long way home in its own save](../elsewhere-narrative/v7/STATUS.md#task-07) · provisional, historical results retained.

- [V7 07 · The long way home structure](../elsewhere-narrative/v7/STATUS.md#task-07) · provisional, historical results retained.

- [V7 07 · Audition the island voices and sketch the last crossing](../elsewhere-narrative/v7/STATUS.md#task-07) · provisional, historical results retained.

- [V7 07 · Compare the V7 cast and the separate ferry reading with Whisper](../elsewhere-narrative/v7/STATUS.md#task-07) · provisional, historical results retained.

- [V7 07 · Record independent first drives and dialogue timing comparisons](../elsewhere-narrative/v7/STATUS.md#task-07) · provisional, historical results retained.

- [V7 07 · Restore direct access to the illustrated report and recordings](../elsewhere-narrative/v7/STATUS.md#task-07) · provisional, historical results retained.

- [V7 07 · Deliver the V7 review build and production report](../elsewhere-narrative/v7/STATUS.md#task-07) · provisional, historical results retained.

- [V7 07 · Keep the outer boot planted through the step](../elsewhere-narrative/v7/STATUS.md#task-07) · provisional, historical results retained.

- [V7 07 · Recover the V7 launch when Chrome has no GPU adapter](../elsewhere-narrative/v7/STATUS.md#task-07) · provisional, historical results retained.

- [V7 07 · Clear the tunnel mouth and let both passengers settle](../elsewhere-narrative/v7/STATUS.md#task-07) · provisional, historical results retained.

- [V7 07 · Screen the revised door and the last minute](../elsewhere-narrative/v7/STATUS.md#task-07) · provisional, historical results retained.

- [V7 07 · Protect short captions and refresh the hinged pane](../elsewhere-narrative/v7/STATUS.md#task-07) · provisional, historical results retained.

- [V7 07 · Keep the listener still when another voice speaks](../elsewhere-narrative/v7/STATUS.md#task-07) · provisional, historical results retained.

- [V7 07 · Whole-game integration and acceptance pass](../elsewhere-narrative/v7/STATUS.md#task-07) · provisional, historical results retained.

- [V7 06 · Recognition · the last mile](../elsewhere-narrative/v7/STATUS.md#task-06) · provisional, historical results retained.

- [V7 05 · Seven witnesses and audio recovery](../elsewhere-narrative/v7/STATUS.md#task-05) · provisional, historical results retained.

- [V7 04 · Picture Field and the reel](../elsewhere-narrative/v7/STATUS.md#task-04) · provisional, historical results retained.

- [V7 03 · Familiarity · seat both passengers at a safe stop](../elsewhere-narrative/v7/STATUS.md#task-03) · provisional, historical results retained.

- [V7 02 · Absence · leave the question open](../elsewhere-narrative/v7/STATUS.md#task-02) · provisional, historical results retained.

- [V7 01 · Run a separate hour with exact takes and seven road memories](../elsewhere-narrative/v7/STATUS.md#task-01) · provisional, historical results retained.

- [V7 00 · Pin the screenplay and survey the live county](../elsewhere-narrative/v7/STATUS.md#task-00) · provisional, historical results retained.

## Historical record

[Sole narrative brief](../elsewhere-narrative/STORY_MODE_V6.md) · [Owners and phases](IMPLEMENTATION_PLAN.md) · [Script](SCRIPT.md) · [Assets](ASSET_REGISTER.md) · [QA and limitations](QA_REPORT.md)

**Implemented** means code or assets are present. **Tested** refers to the stated automated checks. **Driven** means a path was exercised in the actual browser build with Jolt. **Seen** means a rendered frame was inspected. Neither label implies a hardware benchmark or blind player approval. Scene numbers and statuses are internal only.

## The two passenger performances

[Before and after with dialogue](evidence/cast/takes.mp4) · [Tool audit and blind review](CAST_AUDIT.md) · [Acting by cue](PERFORMANCES.md) · [Story and clue coverage](STORY_COVERAGE.md) · [Run log](QA_REPORT.md#the-two-passenger-performances)

| Scope | Owner and evidence | Remaining acceptance |
| --- | --- | --- |
| WR01, WR02 · Two riders | Character and animation · Implemented, tested, seen in rehearsal and in browser captures. Blender adapted both desktop and phone GLBs. 480 additional close triangles per actor. Same draw counts. The Photographer passes the case, settles the base on the floor and presses the release. The Stranger listens and relaxes his hands. | A blind reader still questioned the case handoff. Independent readers favoured the thinner crown and the new palm shading. The Stranger shares some of the driver’s profile. Recheck his free hand near the windscreen pillar and the finger spacing. Check occlusion in wet moving shots, off-axis seat contact, visible exits and sustained GPU cost. |
| WR03, WR04, WR10 · Five voices | Sound · Tested. 122 original files. Bounded startup for the first word. The interview becomes clearer as the drive progresses. Independent dry audio review separated the three reveal voices. | Listen inside a moving car, especially over rain, a late load and a second ignition. The unchanged subtitle treatment alone did not resolve the disembodied reply for one reader. |
| WR05, WR06, WR08 · Passing the town | Story · Tested. A visible silent passenger no longer suppresses the cinema, house or engine. A late second shutter waits for a real departure. No new cottage after reversal. | Check a spontaneous mirror return and a playthrough that never parks for the Stranger. A passenger still visible in chase cannot disappear to vacate the seat. |
| WR11, WR13 · Window and ending | Director and QA · Tested. Eight simulated journeys, interrupted questions, 140 sampled coastal combinations, 78 short returns and saved restarts. | Remain honest about drivers who avoid every surveyed coast. Without the first window the final gesture loses its echo. After ignition a deliberate detour can defer the credits. See the [exceptions](STORY_COVERAGE.md#what-could-still-break-the-story). |
| WR12 · Startup | Integration · Fixed an audio cleanup exception if the renderer is lost before audio listeners bind. | The underlying software graphics-device loss on one adapter is unresolved. A successful run on another adapter does not prove device recovery or hardware FPS. |

**Driven and seen** · [Desktop and skipped-opening checks](QA_REPORT.md#browser-drives-for-this-change) cover a 50.46 km route. The stepped desktop run reached all 18 events with 122 captions in order. Both skipped-opening routes continued after the credits. One missed the optional bend and failed its explicit expectation. The slower route played it. The last finger and shade changes have isolated checks only. [Actor timings](QA_REPORT.md#seated-animation-cost) are CPU measurements. Human understanding and device frame pacing remain open.

## Visitor drives

[Approach study and blind reviews](../art-direction/site-design/discovery.md) · [Chapter film](../art-direction/site-design/approaches/approaches.mp4) · [Latest checks](QA_REPORT.md#the-turn-you-almost-miss)

[Field guide](../art-direction/site-design/Visitor-Drives.pdf) · [Site plans and views](../art-direction/site-design/arrivals.md) · [Test scope](QA_REPORT.md#visitor-drives)

| Scope | Owner and status | Change and evidence | Remaining checks |
| --- | --- | --- | --- |
| WR05 · Greyhaven | World and story · Tested | Two advance signs, a marked fork, upper bays, original strip and the relocated projection room. Camera, terrain, both directions and stop memory checked in the [approach study](../art-direction/site-design/arrivals.md). | The follow-up reader chose right at the revised Port board. Check recognition time at full speed and watch the memory from both parking areas in native play. |
| WR12 · Driving | World and integration · Tested | 145 local panels. [Ten wet drives](../art-direction/site-design/drives/checks.json), 24 [road-to-road tests](../art-direction/site-design/arrival-campus.md) and [22 parking runs](../art-direction/site-design/parking.md) with the Touring sedan. The parking drives cover the eleven outstanding branches. Return Crossing parking is included in the 24. | Late merges remain tight. Measure native GPU times and streamed transitions during continuous manual drives. |
| WR13 · Optional sites | Map and narrative · Tested and seen | High Pass and Crescent now climb away behind trees. [Branch details and vegetation](../art-direction/site-design/drives/sightlines.json), closer plates, tapered seams, two longer parking spurs and real arrival checks. Existing discovery IDs survive. Map-free agent reviews of recorded approaches. | A fresh human playthrough should check early commitment in fog, both sign faces at speed, late merges and reading the market frontage. |

## Sites of Mere County

[Design register and desktop views](../art-direction/site-design/README.md) · [Site checks](QA_REPORT.md#sites-of-mere-county) · [Measurements](../art-direction/site-design/checks.json)

| Scope | Owner and status | Evidence | Still open |
| --- | --- | --- | --- |
| WR05, WR06, WR07 · Greyhaven and research clues | Story sites · Implemented and tested | Seven Blender additions share the existing prints and story state. Field in both modes, four parking runs and two camera surveys. The inspector caught a walkway crossing the screen. On the revised approach a second reader recognised the cinema and picked out the bay. Revised the gate and handrails after that review. | Repeat the approach with a new driver, including shadow and rain. Observe house and instrument frontage on an unassisted return. |
| WR13 · Detours | Community and public works · Implemented and tested | Twelve site additions. Geometry plates, preserved template budgets, gate clearances, unchanged destination IDs and memory checks. | Inspect each route at speed and revisit through deterioration. No new discovery or progression requirements. |
| WR12 · Streaming and driving | Roadside and integration · Tested | Six more locations. Twelve Touring Jolt runs at 45 km/h target. A single shared finish and a single draw per loaded addition. Rain, snow and terrain come from the county. | Time first sight, rapid repeated passes and long-session residency on real graphics hardware. |

## The road he remembers

[Desktop field notes](ROAD_MEMORY.md) · [Coverage, timing and reproduction](QA_REPORT.md#the-road-he-remembers) · [The survey](ROUTE.md)

| ID | Owner and state | Change and evidence | Still to check |
| --- | --- | --- | --- |
| WR03, WR04 | D · Tested | One small yellow line style across the opening, pickups and normal play. [Opening frame](evidence/wr4-caption.jpg) and computed desktop styles checked. Existing takes and dialogue stay intact. | Read at normal speed against brighter sky and wet glass. The [unbriefed reader](QA_REPORT.md#a-reading-of-the-complete-arc) followed the story but struggled to assign the last replies without sound. Check with a first-time listener. |
| WR05 | B · Driven | Greyhaven Picture Field now shares an asphalt parking bay between Story and Free Roam. [Destination and route](evidence/wr4-free.jpg) selected in the desktop Places menu. Four local Jolt drives entered, parked and exited. [Entrance](evidence/wr4-approach.jpg) and [parking marks](evidence/wr4-bay.jpg) revised after the first reading. | The returning reader recognised the bay but was unsure how far forward to park. Check whether a new player notices the entrance at speed and chooses to stop. |
| WR06, WR07 | A, B · Tested | House, screen and research conversations follow valid approaches across a wider speed range. The actual trees and sign remain at their surveyed positions. | Validate the rush past the house and research lettering at real speed. A late arrival can miss the optional exchange. |
| WR13 | A, Lead · Tested and seen | [Seven chart states and an interaction](ROAD_MEMORY.md). Nine road addresses, six signed forks, personal incident positions and 18 optional associations. Tested 36 visit and stop combinations, including [Blue Hour Baths](evidence/wr4-detour.jpg). Real chart interaction and automatic tests cover loss and return. | Compare two unprompted drives with different choices. Confirm comprehension without access to this page. |
| WR12 | Lead · Driven · Verify | [Stepped opening](evidence/wr4-drive.json) and [native opening](evidence/wr4-native.json) · Each completed 18 events, 122 ordered lines, 122 successful audio responses, restart and a moving return from the map. The chart uses the existing relief cache, local station runs and save slots. No added frame pass. Desktop CPU and test scope are recorded in QA. | Confirm frame pacing and long-session behaviour on physical hardware. |

The V6 scene order below is the nominal edit. The updated local windows and detour rules in [the circuit notes](ROUTE.md#following-the-places) take precedence at their actual locations. Earlier reviews are retained for comparison.

## Desktop story review

**Earlier pass** · [Open-air theatre and blind readings](OPEN_AIR.md) · [Desktop review PDF](West-Reach-Desktop.pdf?raw=1) · [Test record](QA_REPORT.md#desktop-approach) · [First drive protocol](IMPLEMENTATION_PLAN.md#first-drive-protocol)

| ID | State | What changed | What would close it |
| --- | --- | --- | --- |
| WR01 · C | Fix | One reader found the Stranger’s hands stiff. | Check the hands and page turn at real speed from the seat and in the mirror. |
| WR02 · C | Verify | The photographer’s face leaves the boarding frame. Both readers thought the rear seats looked empty on departure. | Check entry and departure at normal speed. Preserve the hand insert if the surrounding shots establish his face. |
| WR03 and WR04 · D | Verify | Both readers confused “I think so” early. The listener separated the men by the page sound. The text reader still had trouble attributing the final replies. | Distinguish the two acoustic spaces. Test a restrained caption treatment without exposing names. Check the live cabin separately from the offline mix. |
| WR05 · B | Verify | [Twice seen in the desktop game](OPEN_AIR.md). At 19.716 km a freestanding outdoor screen and open benches replace the Greyhaven court. Tested both directions, both cameras, sightlines, trees, supports and cue gating. | An unfamiliar driver sees a film field from the road at normal speed and understands the line without a prompt. |
| WR06 and WR07 · B | Verify | Both readers questioned the trees at the red-house line and missed the facility name. | Check the moving view at house03 and measure the readable interval for the research sign from a real driving seat. |
| WR12 · Lead | Verify | [Full desktop route](evidence/wr3native.json) and keyboard restart checked independently of the earlier phone work. | Benchmark an uninterrupted drive on a physical desktop GPU. Keep iPhone reliability as its own test. |
| WR13 · A and D | Verify | The native opening run passed all 18 events and 122 captions. Two blind reviewers correctly predicted independent action before the reveal. Both understood the second ignition and the reversal. The earlier missed-ride path left 17:31 between early voice cues. Early voice distinction, long stretches without dialogue and the last recognition need attention. | Three first drives and unprompted accounts. Verify who speaks at the end and what the last window means. |

The two previous field reports retain the findings at those revisions. Their court shots have been superseded.

## West Reach open work

[Phone review](WEST_REACH_REVIEW.md) · [Annotated PDF](West-Reach-Field-Report.pdf) · [Original findings](Elsewhere-Realism-Review.pdf) · [Execution order and review method](IMPLEMENTATION_PLAN.md#improving-the-four-review-scores) · [Original blind findings](QA_REPORT.md#blind-review)

**13 open items at [c5d1411](https://github.com/raagulmanoharan/everlane-/commit/c5d14114136fd36f8e7b832676248b8a6d905835)** · 5 priority fixes, 2 further fixes, 4 findings to reproduce in motion and 2 verification tasks. Scope is V6 only. The archived chapter counts are unchanged. The PDF is a dated snapshot. Change status here and add a revision, evidence and a reviewer result when work passes. Hardware and human checks stay open until performed.

### Second field review

**Game revision [12a80aa](https://github.com/raagulmanoharan/everlane-/commit/12a80aa1a53acf4392f5294d0626673100a84225)** · [Checks and cost](QA_REPORT.md#west-reach-second-review) · [Keyboard](evidence/wr2final.json) · [Touch and images](evidence/wr2shot.json) · [Missed rides](evidence/wr2solo.json) · [Cast 7b0e2bb1004e](../../tools/narrative/voice/v6-cast.json)

**Two fixes still need visual work. Eleven items await verification.** Compare the same shots at normal speed before closing the two visual issues. Next run the device checks together on a fresh save, including speaker interruptions, and collect three independent human accounts before publishing scores. Earlier issue descriptions and plan targets are preserved below.

**Scope** · The previous West Reach preview was `e0a3300`. This pass keeps all identifiers and the approved script. Review samples are from automated runs and independent AI critics. The targets below remain targets. The project has no new full-game score or physical handset result.

| ID | State | Change and evidence | Remaining acceptance |
|---|---|---|---|
| [WR01](evidence/wr2-paper-cabin.jpg) | Fix | The Stranger now varies pressure at the knuckles and follows his eyes with a lighter shoulder movement. Both rig levels passed [rider checks](../../tests/story-v6-riders.mjs). | Soften the collar and stare. Watch “Wait” through the empty seat at normal speed, including reflected movement. |
| [WR02](evidence/wr2-photographer-middle.jpg) | Verify | Photographer grip, transfer, case support and step framing revised. Three of three blind reviewers preferred the new entry. | The case bottom and buckle remain partly hidden. Review hand clearance in motion, including the portrait insert. |
| WR03 | Verify | Rehearsed two variants of the three reflective Stranger lines. The previous performance won both blind comparisons. Kept its recordings and breath. | Listen to the whole conversation on phone speakers. The pause can still sound rehearsed. |
| WR04 | Verify | [Four replacement lines](../../tools/narrative/voice/v6-cast.json) in the final loss sequence. Three blind votes for the firmer call. The earlier revelation performance won out. [Full mixer check](evidence/wr2-rides.json) passed. | Full live cabin, headphones and phone transcription. June’s last word divided the second panel. |
| [WR05](evidence/wr2-cinema-lane.jpg) | Verify | Framed the court screen, added raked seating and broke up the concrete beneath it. Forward cockpit and chase, reverse, pier and sign-only tests in [geography](../../tests/story-v6-geography.mjs). | Human recognition of the screen through the full approach. |
| [WR06](evidence/wr2-cottage.jpg) | Verify | Hold the empty site in cabin mirrors. Reverse and saved returns passed. Eleven mills changed. The two behind the house keep their original windows after three reviewers preferred the quieter background. | Observe both revisits without QA positioning. |
| [WR07](evidence/wr2-meridian.jpg) | Verify | Three reviewers preferred Meridian’s revised entrance. Title projection passed in 12 speed, direction and view combinations. | Timed reading by an unfamiliar driver and tile time on hardware. |
| [WR08](evidence/wr2-bend.jpg) | Verify | A reply now requires a current view with forward motion. Departures while the prediction plays invalidate it. Stops, reverse, direction change, missed road and timeout pass in [sequence](../../tests/story-v6-sequence.mjs). | Unscripted turnoffs and reversals on the road. |
| [WR09](evidence/wr2-trees-rain-0--15.jpg) | Fix | Tree rotation now seeds distant crown variation in the existing [card shader](../../src/render/forest-nodes.js). No extra sample, texture or draw. | Check the [detached treetop](evidence/wr2-continued.jpg) seen in [both builds](evidence/wr-continued.jpg), plus crown clumps during continuous movement through both levels of detail on device. |
| WR10 | Verify | [WebKit and Chromium](evidence/wr2-audio.json) passed the gesture, visibility and suspended-start tests. No new sample requests on return. | Physical lock screen, speaker, Bluetooth and call interruptions during a drive. |
| [WR11](evidence/wr2-second-key.jpg) | Verify | The existing cabin light now follows the key and the phone prompt is larger. Early key, keyboard restart, touch restart and map handoff at 52.36 km/h checked. | Hand contact and outdoor contrast on hardware. |
| WR12 | Verify | [First](evidence/wr2perf.json) and [second](evidence/wr2repeat.json) starts took 94.5/94.7 s. The [earlier build](evidence/wr2control.json) and [immediate retest](evidence/wr2after.json) took 64.5/63.3 s. Same 16-frame throttle in software WebGL. | Trace startup variability, one extra draw, heat and timing with both passengers on iPhone and Intel Mac. |
| [WR13](evidence/wr2-return.jpg) | Verify | [Regression results](evidence/wr2-checks.json) include one layout retry. Full route and both missed rides reached continued play. Anonymous comparisons covered excerpts. | Three first-time human accounts, uninterrupted full-speed drives, matched scores and both devices. |

### West Reach cast revision

[Previous evidence, frames and blind comparisons](QA_REPORT.md#west-reach-cast) · [Test register](evidence/wr-checks.json) · [Cast 19448080cd46](https://github.com/raagulmanoharan/everlane-/blob/e0a3300741e6ec3637468a35ed339a5bb3ab689a/tools/narrative/voice/v6-cast.json)

Every item below has an implementation or a targeted check. Acceptance still requires human or device work. The original issue descriptions, targets, owners and closing criteria below remain the baseline.

| Item | Completed and tested | Open acceptance |
| --- | --- | --- |
| WR01 | Stranger gaze precedes the head, collar refitted and hand lowered to knee. [Page](evidence/wr-paper-cabin.jpg) and [exit](evidence/wr-stranger-last.jpg) preferred in a blind still review. | Loosen the fingers. Verify the shoulder, mirror and silent reaction through continuous footage. |
| WR02 | Grip follows weight into the footwell. [Lean](evidence/wr-photographer-lean.jpg), [release](evidence/wr-photographer-release.jpg) and [belt](evidence/wr-photographer-settled.jpg) recaptured after a camera revision. Two rig levels checked. | A brief overlap near the door reads as an extra hand. Inspect the transfer, side mirror and latch at normal speed and in slow motion. |
| WR03 | Recast the whole Stranger role. All three final paired listeners preferred the questions. [Full-pace rides](evidence/wr-rides.json) retain the silences. | Two reflective lines still sound rehearsed. Retest stress and timing on a phone. |
| WR04 | Fixed one shared identity for June, one for the researcher and one for the driver. 122 new recordings. Three listeners distinguished the answer. | Compare the second call to June on phone and headphones. Check full conversations in a live cabin. |
| WR05 | [Actual court screen](evidence/wr-cinema-lane.jpg) required in view. Forward and reverse camera, pier and signage tests passed. | The screen can still read as a billboard. Check legibility from both moving views. |
| WR06 | [Fixed gate](evidence/wr-empty.jpg) and [restored cottage](evidence/wr-cottage.jpg) captured separately. New glazing, sill and damp edge. | Check both natural returns, reload and mirror. Nearby housing still repeats. |
| WR07 | [Entrance and posts](evidence/wr-meridian.jpg) updated in the local batch. Facility lines heard on valid routes only in the tested cases. | Matched passes at three speeds, sign recognition and streamed tile cost. |
| WR08 | [Bend](evidence/wr-bend.jpg) now measures 59 px instead of 7. Twelve stations checked at three speeds. Both positive and expiry runs passed. | Recheck stops, wrong turns and reversals in live driving. |
| WR09 | Distance-based atlas coverage, moderated late mist and running lamps. [Road](evidence/wr-loss05.jpg) and [continued drive](evidence/wr-continued.jpg) inspected. | Distant crowns still clump. Inspect moving seams, rain and dry pans at two scales. |
| WR10 | [Touring mixer tests](evidence/wr-motor.json) with measured Jolt telemetry, stop and no-stop paths, two views, ordinary weather and rain. No base engine retune. | Confirm mobile audio unlock, idle cues, background and resume. |
| WR11 | [Second key](evidence/wr-second-key.jpg) touched, instruments and hand relit, less intrusive inactive handbrake. [Return](evidence/wr-return.jpg) and credits passed. | Real-phone contrast, hand contact, keyboard and map handoff at speed. |
| WR12 | [Software baseline](evidence/wrprev.json) and [repeat](evidence/wrnext.json) on the same input. No hardware rating inferred. | Repeated cold and warm loads, sustained iPhone Safari and Intel Mac Chrome, both passengers, heat and frame spikes. |
| WR13 | [All 18 events and 122 clips](evidence/wrplay.json), [two riders](evidence/wrfinal.json), [other lane](evidence/wrlone.json), [release replay](evidence/replay-wr.json), automated regressions and AI excerpt panels. | Uninterrupted normal-speed journey, independent human summaries, repeatable full-game scores. |

| Review measure | Previous / 10 | Proposed next median / 10 | Work to review |
| --- | ---: | ---: | --- |
| Character performances | 5 | 7 | WR01, WR02, WR03 |
| Visual realism | 5 | 7 | WR01, WR02, WR05, WR06, WR07, WR09, WR11 |
| Sound realism | 6.5 | 7.5 | WR03, WR04, WR10, WR11 |
| Story clarity | 8.5 | 9 | WR04, WR05, WR06, WR08, WR13 |

The earlier combined scores came from one unbriefed AI reviewer of audio excerpts and sampled images. Keep the other reviewers’ scene scores separate. These are planning targets. A fresh paired baseline is required for a comparison.

**Owners** · A handles narrative timing, B world and sightlines, C character animation, D voice and sound, E independent testing. Lead owns integration and acceptance. Begin with [matched captures](#verification-across-scenes) before editing.

### Priority fixes

#### WR01 · Stranger at the page turn

*P0 · Fix · C with D · 30–40 min · PDF 03*

The [listening pose](evidence/direction-page.jpg) and [last look](evidence/direction-last.jpg) show wide eyes, lifted shoulders and similar fingers. Record the existing reaction first. In [character](../../src/narrative/character.js) and [passenger performance](../../src/passenger-performance.js), direct the eyes before the head, let one hand relax into the knee and vary the blink with the line. Use the existing seated rig. Sync after WR03 selects a take. **Close** with continuous cabin, exterior and mirror views from “Wait” through the [vacant seat](evidence/direction-vacant.jpg). A listener must read the reaction with sound off. No visible pop, collar penetration or rigid hand hold through the turn.

#### WR02 · Photographer and case

*P0 · Fix · C · 10–20 min · PDF 04*

The [case](evidence/direction-case.jpg) still looks pinched after the measured wrist change from 99° to 36°. Fit the thumb opposite the fingers, angle the elbow under the load and release only when supported. Retain the [buckle shot](evidence/direction-latch.jpg) and separate the camera strap from the coat. Reuse the [cabin rig](../../src/narrative/passenger-cabin.js). **Close** with [rig checks](../../tests/story-v6-riders.mjs), fine samples across release, normal playback and a slow replay at both detail levels. Show continuous handle contact to release, no lid or console intersection and no visible foot slide or coat snag. Recheck boarding and the later shutter from inside and outside.

#### WR03 · Stranger’s delivery

*P0 · Fix · D · 30–40 min · PDF 05*

The accent shifts on “Where did you start?” The later questions have similar spacing. Direct [stranger03, 06, 07 and 13](../../src/narrative/v6-lines.js) as a conversation, then edit within the existing silences and test the page cue. Use [offline takes](../../tools/narrative/voice/v6.py). Preserve the Photographer quoting his wife as a reference. **Close** when an unbriefed majority prefers the retake to the original in a level-matched comparison, hears one consistent speaker and can transcribe all four lines on phone speakers. Verify captions, exact words and no overlap with the driver. No runtime synthesis.

#### WR04 · Researcher and driver

*P0 · Fix · D with A · 00–01 and 50–57 min · PDF 06*

The first listener confused the two men. [“June” was restored](../../public/audio/story-v6/reveal13.mp3) and heard correctly on recheck. Compare the opening and reveal with the interviewer a little further into the room and the driver dry and close. Rehearse the researcher's next question after [“Yes”](evidence/direction-yes.jpg) in the [mix](../../src/narrative/sound.js). **Close** when fresh listeners identify the person who answered, hear both questions to June and catch “Leave it running” on phone and headphones. Keep five seconds of the car alone, anonymous subtitles, live steering and no new explanation. Verify all 122 cues after edits.

#### WR05 · Cinema sightline

*P0 · Fix · B with A · 23–27 min · PDF 07*

[The sign](evidence/direction-cinema.jpg) can satisfy [screenFacing](../../src/narrative/places.js) without a view of a screen. Survey the road, check occlusion and frame an existing screen edge through a credible opening. Otherwise defer or expire this optional cue. Keep the footprint and road clear. **Close** with cockpit and chase passes in both directions. A captured approach must show how the film could be watched from the road before cinema03. Sign-only and obstructed passes must stay quiet. Add positive and negative [geography tests](../../tests/story-v6-geography.mjs). Check only on the relevant approach.

### Environment and playback

#### WR06 · Red house and Greyhaven

*P1 · Fix · B · 20–23 min · PDF 08*

[Same gate](evidence/direction-empty.jpg), [restored house](evidence/direction-house.jpg). Break the uniform panes and repeated blocks with sky response, varied reveals, recessed sills and a damp footing. Keep the gate fixed. Reuse [local batches](../../src/narrative/v6-clues.js) and existing materials. **Close** with an unprompted return from both sides, a held look, a mirror check and a reload. The site may stay empty. Any restoration must happen off camera. Show that a viewer recognises the site and that no gap in collision or new persistent draw pass appears.

#### WR07 · North Meridian approach

*P1 · Fix · B · 40–50 min · PDF 09*

The [research entrance](evidence/direction-facility.jpg) recedes into the facade, with the same wall rhythm as the cinema. After WR05, distinguish the side door, service access, sign contrast and contact shade in the existing batch. Keep the facility dark. **Close** at slow, normal and fast approaches with readable identity before passing, no compulsory zoom or marker, unchanged collision and no line on a missed approach. Compare loaded tiles, draws and triangles at the same station.

#### WR08 · “Like that?”

*P1 · Reproduce · A with B · 07–09 min · PDF 10*

The [road appears straight](evidence/direction-bend.jpg). [sampleBend](../../src/narrative/v6-route.js) uses signed distance to a station. Capture the approach, heading, speed, sightline and the actual onset of familiarity02. Correct suspect stations or defer the line if the turn is obscured. **Close** with both directions at 25, 50 and 75 km/h, a stop, a reversal and a missed turn. Each played response needs a visible bend and suppressed passes must leave later cues eligible. Do not force the camera or scan the county.

#### WR09 · Distant weather and trees

*P1 · Reproduce · B with E · 50–57 min · PDF 11*

[Blue hills](evidence/direction-yes.jpg), [solid crowns](evidence/direction-loss.jpg) and [returning coast](evidence/direction-continue.jpg) need matched moving checks. Isolate atlas coverage, height variation, fog and lamp spill one at a time. If confirmed, vary the crown gaps and soften the transition between distance bands inside the current detail budget. **Close** with a slow pan and continuous dry and wet driving at two render scales. Show stable edges, no atlas streaks or visible swaps and a legible road through loss. Preserve WR12 costs.

#### WR10 · Changing vehicle sound

*P1 · Reproduce · D with E · 40–50 min · PDF 12*

[Stopped](evidence/direction-stop.jpg) and [moving](evidence/direction-moving.jpg) responses work. The [offline mix](evidence/listening.json) uses representative speed and RPM. Compare live sound with speed, load, surface and wiper telemetry before adjusting [recorded car](../../src/recorded-car-audio.js), [road](../../src/road-audio.js) or [weather](../../src/weather-audio.js) levels. **Close** with rain, idle, roll, acceleration and a no-stop control in cockpit and chase. Blind listeners can distinguish idle from pulling away with the picture hidden. Check phone unlock, background and resume, first line audibility and pause recovery. No missing lines, false stop reaction or extra always-on loops.

#### WR11 · Second ignition and touch controls

*P1 · Reproduce · Lead with C · 55–60 min · PDF 13*

The [key](evidence/direction-key.jpg) now reads in stills. [Driver checks](../../tests/driver-pose-cache.mjs) cover 31 poses. Verify actual glove contact at speed, gauge exposure, wiper sweep and rain clearing. Check whether the faint parking control reads as a warning while moving. Refine [contrast and layout](../../src/narrative/story.css) only as needed. **Close** on small and large phone layouts and desktop. Observe one start, natural hand return, no clipped sleeve or accidental input, eight seconds black, the matching [window](evidence/direction-window.jpg), sea, credits and steering after restart. Preserve the tap area and physical wiper timing.

### Verification across scenes

#### WR12 · Matched device captures

*P0 · Verify · E · Before edits and after each batch · PDF 14*

[The 16-frame repeat](evidence/directionrepeat.json) peaked at 626.8 ms on a software renderer without riders. Obtain baseline traces on iPhone Safari and Intel MacBook Pro Chrome, then retest the same path and a sustained drive with both passengers. Follow the [test protocol](IMPLEMENTATION_PLAN.md#improving-the-four-review-scores). **Close** with raw comparison traces, memory and transfer figures, an explanation or bounded non-reproduction of the spike, and no new black screen, lost context, audio dropout or repeatable stall. Hardware remains unverified.

#### WR13 · Full journey and blind re-score

*P0 · Verify · E with Lead · All scenes · PDF 15*

The [accelerated passes](QA_REPORT.md#verification-boundaries) establish reachability. After WR01–WR12, compare full-speed playback and collect independent, unprompted summaries before discussing the story. **Close** with the [acceptance matrix](IMPLEMENTATION_PLAN.md#improving-the-four-review-scores), actual device runs, score distributions, first-time human feedback and a timestamped decision for each issue. Keep unresolved items open. Do not mark all of V6 approved from the existing 18 completed events.

## Scene direction

Historical baseline at c5d1411. For current cast decisions and checks, see [the second field review](#second-field-review).

[Review, scores and frames](QA_REPORT.md#scene-direction) · [Checks](evidence/direction-checks.json) · [Listening test](evidence/listening.json)

- **Built** · The Photographer's request, camera and belt lead the first encounter. The Stranger waits in a fixed composition. A page turns. He looks up. A glance at the road separates matching occupied and empty profiles. The driver looks toward the Stranger as he boards. At the second ignition the left glove grips the key. The console, hand and case now have contact tests.
- **In the player's hands** · At the red house, the trees and driving direction determine what can be seen. The town and the research approach use actual doors, paths and light. The room goes quiet after the driver answers. The active driving camera and car continue through the conversation.
- **Driven** · [All 18 story entries completed](evidence/scene-b.json), including the voluntary stop and all 122 voice requests. The opening ran, both arrivals began at road speed without player braking and the drive resumed after credits. [Earlier skipped-opening drive](evidence/scene-a.json) covers the coast through the institute. These are accelerated browser drives with selected rendered frames.
- **Checked** · 23 narrative, 12 exploration and 32 phone groups passed. Eighteen focused runs cover the latest voice timing, camera and vehicle systems. The union is 80 distinct checks. Both window events and rolling credits passed 140 coastal speed combinations. The final offline mix includes 122 unique cues. [Release replay](evidence/replay-final-cut.json) and [another 58:25 drive](evidence/scene-f.json) passed. The latter includes the second key and continued driving.
- **Blind review** · [Combined scorecard](QA_REPORT.md#blind-review) gave story clarity 8.5, sound realism 6.5, visual realism 5 and performances 5 out of 10. [Software measurements](QA_REPORT.md#matched-cost) recorded 16-frame CPU medians of 70.9 ms for the previous preview, 86.9 ms on the first run and 73.8 ms on the isolated repeat. Check the 626.8 ms outlier on hardware.
- **Still open** · Confirm physical phone audio, sustained iPhone and Mac performance, fine finger and fabric contact at display speed, every camera occlusion and a first-time human playthrough. One unbriefed agent heard all 29 excerpts and then saw 47 numbered frames. The other passes separated sound and picture. Their feedback is evidence about those samples.

## Phase 5 · Preview review

[Review, evidence and limitations](QA_REPORT.md#phase-5) · [Approach controls](../../src/narrative/pull-in.js) · [Jolt and camera rehearsal](../../tests/story-v6-pull-in.mjs)

- **Implemented** · Both riders start a short automatic arrival on a safe pass. The stop and belt remain physical. The player drives away and decides where to stop later.
- **Performed** · 44 revised recordings including a separate Stranger, linked phrases and breath edits. Two independent listening passes covered the full script. Two visual reviewers received sampled gameplay without the script or implementation notes.
- **Driven** · [Full opening, both riders and continuation](evidence/p5cut.json) at a 51 km/h target. The photographer's approach began at 12:20, the Stranger's at 33:55. Both driver brake inputs were zero. [20-minute follow-up](evidence/p5final.json) and [first rider missed](evidence/p5solo.json) passed separately.
- **Tests** · [67 groups](evidence/p5checks.json) plus 140 coastal combinations. [Short reference run](evidence/phase5.json) measured 189 final calls, 412,047 triangles and median 59.65 ms CPU on software WebGL. Mobile hardware sign-off is open.
- **Rechecked** · [Upland approach and belt](QA_REPORT.md#ridge-and-buckle-recheck). Forest filtering removed the sky streaks on the sampled approach. The clasp is now visible. Review the open-looking grip, wrist bend and distant silhouette during the next character pass.
- **Open** · Check the final deliveries with live cabin sound on a phone speaker, inspect hand and coat contact at display speed and test a sustained drive on an actual iPhone. The blind reviews cover different iterations. Later corrections are recorded separately.

## Existing V6 journey evidence

The [check register](evidence/checks.json) covers 66 passing groups. Both [declining both rides](evidence/full-solo.json) and [taking both rides](evidence/driven.json) reached continuing play on the in-browser physics simulation. Only selected checkpoints were rendered on the full passes. Hardware performance and a real-time uninterrupted hour remain open. The Phase 5 review above supersedes the original listening status.

| Time | Scene and owner | Conditions and fallback | Picture and sound | Evidence and open work |
| --- | --- | --- | --- | --- |
| Shared | Modes, map, saves · Lead, A, B | V6 slot in Story Mode only. Retain old slots and Free Roam bookmarks. | Quiet travelled map, no Story Mode destination browser. | Tested slot protection and mode switching, road survey and desktop/mobile web map. Physical device checks open. |
| 0–0:45 | Opening · D | First play or explicit replay. Skip at any time to a parked car. | Black room, chair/page, rain, sedan, empty seat and pane, road, title. 15 takes. Key by player. | Seen and driven. Full and skip paths. Check speaker delivery on hardware. |
| 3–5 | 01 Window · A, B, D | After 120 driving seconds at a hidden coast. Defer to a suitable approach if turned around. | Glass hesitates, sea enters before coast. Four lines. | Driven both paths. Both window events passed a 140-case speed, opening and reload sweep. [Side view](evidence/window.jpg). |
| 7–9 | 02 Familiarity · A, B | Authored turn ahead. Wait for reveal. Expire without it. | Four lines over the actual bend. | Driven, both paths. |
| 10–20 | Photographer · A, B, C | Automatic coastal arrival on a safe approach. Hold two seconds before boarding. Allow a miss. | Raised hand, tracking camera, SLR at wet glass, dashboard cut, visible belt and shutter. 14 lines. | Driven both paths. Glass and dash inspected. Revised roadside site driven at 12:20 and departure at 15:17. Parked and unseen exits tested separately. |
| 12+ | 03 Second photograph · A, D | At least 120 s after departure, alone and quiet. Cancel after subsequent boarding. | Same shutter once. No camera effect. | Driven with and without passenger. Save/restore tested. |
| 20–23 | 04 Red house · A, B | Only if trees and suitable empty plot. Restore when out of sight or stay absent. | Four lines, muted red cottage. | Driven at 22:02 on the focused middle pass. [Empty](evidence/empty.jpg) and [remembered](evidence/cottage.jpg) are posed comparisons. |
| 23–27 | 05 Cinema · A, B | Require the screen from the approaching lane. Skip when missed. | Three lines. Outdoor screen and The Long Afternoon board on the bank beyond the mills. | [Desktop review](OPEN_AIR.md). [Field sightlines](../../tests/story-v6-geography.mjs) and script gates passed. |
| 27–30 | 06 Driver · A, D | Quiet driving with engine running. Leave radio unchanged. | Four lines and existing motor. | Driven with motor running in both middle passes. |
| 30–40 | Stranger · A, B, C, D | Automatic upland arrival. Wait 30 s of driving. Miss or leave unseen. | Dedicated voice in the shared cast. 19 lines across two roles, same page after Wait. | Driven both branches. First simulated stop correctly vetoed near junction. Departures at 38:26 on the focused drive and 37:59 on the complete run. |
| 40–50 | 07–10 Observation · A, B | New road, voluntary stop, facility approach. Only destination essential. | Road, stop, North Meridian and destination takes. | Driven through unfamiliar road, Meridian and destination. [Voluntary stop](evidence/scene-b.json) and pull away triggered at 42:06 and 42:17 in the accelerated drive. [Facility](evidence/meridian.jpg). |
| 50–55 | Reveal · A, D | After quiet driving. | First use of June, returning room, five seconds of car alone. | Recorded and driven on both complete passes, including the driver's reply. The [review](QA_REPORT.md#scene-direction) covers the mixed cues and silence. Live device speakers still need checking. |
| 55–57 | Last memory · A, D | No progression tasks. | Distant fog and map fade, quiet loss, eight seconds black. | Driven on both full passes. [Blackout](evidence/black.jpg) and [second key](evidence/second-key.jpg) inspected. The silent interval and held actor are covered by tests. |
| 57+ | Restart and final window · Lead, A, B, D | Restore at the recorded bend only under black. Driver turns key. | Same pane, regulator and sea. Title after quiet driving, credits and continuing drive. | Driven to continued play at 58:06 solo and [58:08 with both riders](evidence/continued.jpg). Tested fresh, reloaded and damaged addresses. Continuous real-time verification open. |

The production credits, timed study media and earlier work registers are kept outside the runtime. [V3 register](../elsewhere-narrative/progress/remaining.md) preserves historical decisions and hardware debt only.
