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
