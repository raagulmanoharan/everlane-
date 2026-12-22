# Story Mode V6 · Integration

[Source of truth](../elsewhere-narrative/STORY_MODE_V6.md) · [Scene register](PROGRESS.md) · [Script](SCRIPT.md) · [Assets](ASSET_REGISTER.md) · [Evidence](QA_REPORT.md)

Brief [9f6633e](https://github.com/raagulmanoharan/everlane-/blob/9f6633e175b6797ef2929583a08a0823ab824e0c/docs/elsewhere-narrative/STORY_MODE_V6.md) was copied from the documentation branch. Implementation started from `c5b5f3e` on `feat/west-reach-homecoming`. Keep production untouched. No reference film or documents ship in the game.

| Phase | Ownership and reuse | Exit check |
| --- | --- | --- |
| 0 · Audit | Lead compares the previous lane, five-rider scheduler, 32 s ignition film, 45 s offer, map, dialogue cache, cabin, effects, terrain, turnouts and save systems with V6. | Record previous and candidate costs on equivalent settings. Survey a legal circuit. |
| 1 · Foundation | A owns active time, ordered events, persistence and developer controls. B owns geography, signage and progressive discovery. Lead owns integration and save boundaries. | Free Roam loads no actors. Check old slots, start over, reload and independent saves. |
| 2 · Coast | D owns film, room sound, key and weather. C adapts the existing rig, boarding and sight tests. A schedules the coast and first optional ride. | Watch and skip opening, start by hand, drive both branches, verify cues and second shutter. Inspect glass, dashboard and empty seat. |
| 3 · Middle | A and B combine site evidence with spoken claims. C adapts the second rider. D mixes the page and weather. | Accept and decline independently. No false location claim or visible disappearance. |
| 4 · End | A coordinates behaviour gates, essential time and state. B supplies coastal return. D implements silence, black, restart and window. | Stop and keep moving variants, save/restore, name withheld, identical window, no speech after restart. |
| 5 · Review | E checks regressions independently. Lead compares automated runs, rendered evidence and performance. | Hardware and unbriefed listener acceptance are recorded separately. |

## Improving the four review scores

[Open work and owners](PROGRESS.md#west-reach-open-work) · [Phone report](Elsewhere-Realism-Review.pdf) · [Source scores](QA_REPORT.md#blind-review)

The fixed reference is [c5d1411](https://github.com/raagulmanoharan/everlane-/commit/c5d14114136fd36f8e7b832676248b8a6d905835). Keep the V6 script, both safe automatic approaches, the active road camera during revelations, the first and last window, silence, save isolation and post-credit driving. The aim is to improve what players see and hear while letting them draw their own conclusions. Avoid solving voice confusion with speaker labels. No changes to handling or a second rendering path.

| Work order | Responsibility | Dependency and evidence to collect |
| --- | --- | --- |
| 0 · Record what happens now | E leads WR12. A, C and D capture specific moments. | Start hardware traces before changing the comparison build. Record at normal speed from ten seconds before each cue through the reaction, including dashboard and mirror. Save input sequence, weather, build, device, quality, scale, frame trace, uncut audio and pictures. Reproduce WR08–WR11 before authorising fixes on those items. |
| 1 · Let the passengers listen | D directs WR03 and WR04. C owns WR01 and WR02. B and A can start WR05 in parallel. | Choose the best takes before locking facial timing. Record the same actor, camera, weather and line with each change in isolation. Review the case release, thumb and shoulder in full motion. Independently validate the cinema sightline. Recheck safe pickups and exits after any change to actor bounds. |
| 2 · Make the clues credible | B leads WR06 and WR07 after the WR05 sightline survey. A owns WR08. B and E own WR09. | Compare actual approach and return clips before and after one local asset or gate change at a time. Sample both sides of tile seams and detail transitions. Check glimpses, missed turns and scene expiry. No permanent new lighting or per-frame county search. |
| 3 · Listen and restart on the device | D owns WR10. Lead and C own WR11. E repeats WR12 throughout. | Compare the live phone mix with the same engine state. Check the ignition by touch and keyboard, first and last window in sequence, camera handoff, mobile map and controls after restart. Link every confirmed defect to a retest. |
| 4 · Re-run without a brief | E owns WR13. Lead records release decisions. | Compare anonymised cuts and complete journeys only when the relevant fixes have passed their technical checks. Record response and score before revealing the premise. A failed criterion goes back to its original owner. |

### Desktop review of the story

Use the main desktop graphics path for creative review. Keep phone testing for handheld reliability when requested. A report can still be read on a phone. Opening, ride and end stills are camera samples. Treat observations of movement, pacing and acting as unresolved until seen at their real speed.

1. **B · WR05.** Move the cinema onto open ground at Greyhaven. Verify the sightline from cockpit and chase cameras, the passing lane, the field entrance and the reverse approach before accepting the scene. Preserve the time window and the option to miss it.
2. **A and D · WR13.** Put the same cues, actions and imagery in driving order. Ask reviewers for an account before revealing any names or backstory. Record their early guesses separately from their conclusions. Keep an alternate path with both rides missed.
3. **Lead · WR12 and WR13.** Compare the findings with an uninterrupted desktop test. Preserve the script. Address confusion first through camera, room acoustics and the timing of environmental detail. Require independent human play before narrative sign-off.

#### First drive protocol

Give three new players a clean story slot and an ordinary desktop keyboard or controller. Give neither directions nor story context. Let them choose to stay on the coast, turn, pause and pass a passenger. Record the path each took and the actual screen and sound together with consent. Do not interrupt quiet stretches with questions. Use the following prompts after the drive, before any explanation.

- What happened, in your own words?
- What did you think you were doing at the beginning? When did your interpretation change?
- Which moments, sounds or places stayed with you? Did you ever stop paying attention?
- Which decisions felt like yours? What did the last drive mean to you?

Compare those accounts with the actual clues available on each route. Score whether the player describes a relationship, a choice and a reversal, with a concrete moment supporting each. Keep other plausible readings. Exact knowledge of the experiment or a medical diagnosis is never a comprehension test. A reviewer who saw a clip can evaluate that clip only.

### Second West Reach review

[Phone review](WEST_REACH_REVIEW.md) · [Captured results](QA_REPORT.md#west-reach-second-review) · [Follow-up by owner and ID](PROGRESS.md#second-field-review)

Use the existing thirteen IDs in [the scene register](PROGRESS.md#west-reach-open-work). Compare against the last deployed build, `e0a3300`, including its cast `19448080cd46`. Keep the original four ratings as historical estimates.

1. **Hands and eyelines · WR01, WR02.** Sample the transfer, first step, lean, footwell contact, release, latch and clear hand in that order. Check the page turn before and after the head follows. Review the same instants from the previous drive alongside the candidate. Keep cinema framing separate from evidence of physical contact.
2. **Voice and mobile sound · WR03, WR04, WR10.** Blind the mixes, retain the stronger readings and inspect any cut syllables. Recheck the dialogue manifest, live context recovery, first spoken line, mixer clock and engine idle. Preserve the five seconds of unanswered speech in the reveal.
3. **County · WR05–09.** Survey both cameras and both directions. Try a wrong turn and a reversal while the first line is playing. Check the plot in the door mirrors. Compare fixed views, count local geometry and inspect the coast in rain and dry weather. Keep approach captures distinct from actual motion.
4. **Handoff and evidence · WR11–13.** Try premature input, touch restart, keyboard restart, menu and throttle after the return. Repeat the route on the selected dialogue, record what was actually rendered, verify the public game bundle and compare mobile frame submissions on the same renderer. Keep human and hardware sign-off open until witnessed.

### How to decide whether the scores improved

- **Paired comparison.** For each of at least three fresh independent reviewers, randomise neutral A and B labels and alternate viewing order. Keep capture time, lens, route, speaker volume and display size matched. Include a quiet stretch and both complete encounters. Supply clips without issue annotations, targets or character names. The marked report and listening reel are developer material and would bias this test.
- **Story interpretation.** Obtain separate first-view summaries from at least three unbriefed human players of the candidate before exposing them to the previous cut. Ask what they remember, when their interpretation changed and what happened after the silence. Record spontaneous identification of the reply, the driver's relationship to June and the continued drive. At least two of three should independently recognise who answered and why the last empty seat matters. Allow different readings of the final loss. Compare with a separate baseline group if claiming a measured change in comprehension.
- **Scoring.** Ask for 1–10 ratings of character performances, visual realism, sound realism and story clarity. A 5 means the construction is apparent, a 7 means the moment holds up in motion with minor distractions and a 9 means the participant rarely notices the construction. For clarity, 5 means the change of speaker is confusing, 7 means the reply is understood and 9 means the player can explain the reversal unaided. Save raw scores, median and range per scene and category, reasons, reviewer type, order and timestamp. Report AI and human results separately. Compare like with like. The previous 8.5 / 6.5 / 5 / 5 come from a single review.
- **Proposed decision.** Aim for medians of 7 in performances and visuals, 7.5 in sound and 9 in clarity. Report any scene below 6 even when the median passes. Preserve clarity at least 8.5 and investigate a decline against matched baseline footage. No visible intersection, unsafe cut, hidden passenger pop, lost dialogue or journey blocker can be averaged away.

### Device and journey checks

1. On each target, log three cold launches per build and a matched warmed route at unchanged settings. Keep the same input, resolution, browser, power and weather. Record download, time to playable control, p50/p95/p99 frame times, stalls over 100 ms, peak memory where exposed, draw calls, render scale and any context recovery. Compare loaded passenger, town and no-passenger segments separately. Compare beginning and end of a 55–65 minute drive to catch heat or memory growth. Mark unavailable counters explicitly.
2. Keep existing budgets. Investigate any repeatable regression or additional startup passenger download before accepting a visual change. Track phone frames above the 33.3 ms target and any black screen, missing asset or reset. Repeat the outlying frame with and without forced readback and compare asset upload, shader compilation and CPU work before assigning cause. The software-rendered samples do not establish hardware frame rates.
3. Run the [existing checks](QA_REPORT.md#reproduce-the-scene-checks) and the 140 coastal combinations. Cover both riders, each alone and neither. Include opening watched, skipped and replayed, slow and fast approaches, interrupted boarding, decline, mirror views, turn-around, optional stop taken and skipped, save and reload during a ride, late loss, black screen, second ignition, continued driving, Free Roam and return. Record at least one uninterrupted normal-speed run on each target and preserve phone speaker output. Check that Free Roam requests no story actors and leaves the journey intact.
4. For each ID record the build, conditions, source clip, matched result, cost change, decision and unresolved limitations in [the scene register](PROGRESS.md#west-reach-open-work). Use **Reproduce** for hypotheses, **Fix** for supported issues, **Verify** when evidence is still due and **Closed** only with linked evidence. A failed reproduction needs the conditions tried and a reason before closure.

## Cinematic direction within phase 5

| Scene | Direction and constraint | Where to check |
| --- | --- | --- |
| Interview, coast and bend | Let the empty place next to the driver introduce the story. The passenger regulator and sea come back at the end. | Opening, car, first window and return in the browser pass |
| Photographer | Follow the wing, then find the camera, the hand drawing the belt and the clasp. Follow his eyes to the camera when he speaks of his wife. Cut from the parked car into the empty seat. | Boarding and rider tests, lens and grip checks, shutter after the real departure |
| Red house and cinema | Compose through trees from the driving seat. Never move the player's camera to insist they see the house. The second view depends on where they look. Follow the empty site with warmer light across the marquee. | First drive, held look, return, matched views and road clearance |
| Stranger | The car enters a fixed composition. Hold the hand still. Let a glimpse of the lamps bridge his entrance. Return to the same profile after a cut to the road. The page is his cue to listen. | Approach braking, long ride, sightline and cut tests |
| Observer and revelation | At the facility, keep the road playable. Narrow the visual distractions and bring the distant room into focus. After the driver's reply, five seconds of car alone. | Stop and move of the actual car, live input, mixer and cue checks |
| Loss and return | Let road sound, engine and picture recede separately. Set the instrument view only under black. The player restarts the car. Unwind the lens with the starter, hand off on input, leave the seat empty. | Black hold, tap, cockpit and coastal return, title and continued drive |

The [scene review](QA_REPORT.md#scene-direction) records what independent review agents inferred from the numbered samples and what still needs human playtesting. Preserve the player's view whenever the car is under normal control.

## Phase 5 direction

The owner's subsequent instruction changes rider acceptance for Story Mode. On a normal approach in the rider's lane, cut to the car and bring it to a stop. No prompt or manual parking. Keep the two-second safety check, voluntary drop-offs, scene windows, text, missed encounters and ending. Use the same controls and physics as driving. A crash or an unsafe approach releases the shot. Free Roam stays outside the sequence.

| Work | Owner | Implementation and acceptance |
| --- | --- | --- |
| Camera and staging | Lead | Seat in the opening, readable key, nearside tracking, glass, belt and handoff. Frame eyes, grips and both sides of cuts on phone and desktop. |
| Approach | C | Apply temporary steering and pedals only during a safe encounter. Check low speed, both actors, partial and held throttle, impact, recovery and a missed pass. |
| Greyhaven | B | Reuse resident finishes in the surveyed district. Preserve near batching, distant silhouettes and Free Roam. |
| Performances | D | Recast the Stranger, preserve script order, rehearse short responses and retain the pauses. Check dry dialogue separately from the running mix. |
| Review | E | Unbriefed visual and listening passes. Revisit the visible wrist, face, seat, audio transients, ending and steady frame cost. See [the evidence and outstanding checks](QA_REPORT.md#phase-5). |

## Contracts

- Dialogue IDs are stable, editorial labels private. Audio is loaded per line. No synthesis runs on the player’s device.
- Only Story Mode adds the surveyed stops and clue surfaces. Controls, road geometry, handling, collision and streaming stay shared. No GPS tasks or mandatory turns.
- V6 uses a new namespace around the existing rotating save and progressive geography stores. Free Roam location, preferences and inactive legacy saves stay in place.
- Developer controls require development or a build with `VITE_STORY_QA=1`, plus the QA query. `__everwild.narrative` exposes inspect, speed, jump, force, advance and reset. The test driver needs the additional roadTest query. Its simulation times cannot establish GPU performance.
