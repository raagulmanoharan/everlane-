# V7 acceptance and review lead notes

**Contains spoilers.** Export [FIRST_DRIVE.md](FIRST_DRIVE.md) alone. Do not hand a reviewer this directory, the task prompt, a named story branch, an explanation of what changed or a guided route.

## What good feels like

A first-time driver makes an ordinary road choice out of curiosity, later recognises something personal in the car and understands the light without being told what to feel. People can disagree about whether the driver is conscious. Confusing the two time periods, missing who died or believing a destination is mandatory are separate, actionable failures.

## Technical checks for every increment

Run from the actual game checkout. Inspect the scripts and active instructions first. Use the current lockfile and supported Node version. Capture pre-existing failures before edits. Install with `npm ci` in a clean dependency workspace if needed.

```sh
git status --short --branch
git rev-parse HEAD
node --version
npm run test:narrative
npm test
npm run build:game
```

The existing narrative suite is primarily V6. Add V7 coverage to the appropriate runner while preserving the old suite. Run relevant existing checks for affected surfaces, including `npm run test:exploration` for map/knowledge and `npm run test:phone` for device-sensitive changes. Recheck driving and streaming with the applicable world/browser scripts after world changes. Verify production and QA builds separately. Use the command actually available on the checked-out revision and record skips. Keep browser recordings, source files and script out of the shipped bundle.

On the game branch follow its register protocol. Record the V7 delta alongside the V6 scene history in `docs/story/PROGRESS.md`, update `docs/elsewhere-narrative/progress/remaining.md` and affected V3 evidence rows as applicable. Preserve stable IDs and prior test history. When required, run both commands, inspect generated diffs and include the register and its refreshed readers together.

```sh
python3 tools/narrative/tracker.py --sync
python3 tools/narrative/tracker.py
```

## What a passing build must show

| Area | Evidence and failure condition |
|---|---|
| Playing | Run from first ignition through the title plus two minutes of restored play. One instance of the game update, no forced turn, automatic braking for a pass, mouse lock outside the shot, surprise throttle or stranded save. |
| Time | Mandatory cues once, in order. Optional effects expire. Full and short takes are exclusive. Match cue text, gap and duration to the script. Clock and audio pause together. Check the 59:00–60:00 shot is continuous with lamp at 59:22 and line at 59:29. Instrument the cue and inspect the actual video. Investigate offsets over 0.25 s on a normal run. |
| Navigation | Map reveals actual travelled roads. No false destination, fake film route or forgotten discoveries. Camera and map survive resume and ending. Both views and all-missed runs communicate the core story. |
| Performance | Same browser, device, build type, resolution, quality, weather and input. Compare three cold starts and matched warm drives against 00. Log bytes to first control, time to drive, p50/p95/p99 frame time, stalls over 100 ms, draw calls and memory when exposed. Check for startup rider downloads, late uploads and retained passenger resources after both exits. Repeat any regression in the same scene. Keep existing project budgets. A repeatable unexplained regression blocks sign-off. Software rendering cannot establish hardware FPS. |
| Performance of the cast | Watch the full ride at speed. Hands, seat contact, eyeline, lips, glass, door, shadows, headrests, mirrors, chase silhouette and weight release agree. A viewer can tell a memory ends. A disappearing passenger must not look like streaming loss. |
| Listening | In rain, through a tunnel and with the engine on, hear the first and last syllables. Tape, visitor room and new voice are recognisable. Test captions only with dialogue muted, music muted separately and missing audio. No role-label spoilers. No competing broadcast or missing parked ambience. |
| Safety of state | Restore at the same line/offset without a repeat. Preserve V6, separate story generations, photos, map, independent Free Roam and older links. Cover corrupt state, storage denied, old-tab writes, explicit restart, lost focus, phone reconnect and stale asset completion. |
| Creative finish | Every required effect is readable from the car at game resolution. Score and mission UI are absent. No reference image ships as a scene. Temporary captions, temp performance, a rig proxy or an unverified asset licence remain open for final approval. |

## Required route matrix

A fixture verifies logic. A person driving the actual build verifies experience. Keep those claims distinct.

- **01 Natural.** Fresh run, cockpit, choose freely, accept what looks interesting. No hints, no clock manipulation. Save uncut footage and the event trace separately.
- **02 Inland.** Chase, research first, decline both, no coastal sightline or cinema. Remain inland until the ending. Check chapter order, reference to a truthful earlier choice and the uninterrupted minute.
- **03 Western.** Go west first with verified sea view and avoid higher-priority traces. Repeat with a valid lay-by stop and a return. The priority must be stop, return, then west. Compare D2 and D4 with recorded facts.
- **04 Parked.** Let it play from the starting position with no lift or optional effect. Expect opening-rain recollection. Test engine off. Verify paused time independently with a menu, hidden page and photo mode.
- **05 Riders.** Arthur first and Clara first × both, first only, second only, neither. Include the exact deadline, no eligible verge, asset timeout, pass, reversal, hazard and a reload during boarding. Check B2 subject and a single B4.
- **06 Film.** First visit before its window, no screen, late qualifying stop, immediate departure and return. Verify one C3 take. Test R1 independently. R2 requires a second visit, a Clara take and a missed C3 projection.
- **07 Continuity.** Resume on acceptance, during speech, at 38:00, between D2 and D4, 51:00, 57:29, inside tunnel two and 59:20. Compare against continuous play. Try a collision, reverse or scripted movement where a quiet stop or return might falsely register.
- **08 Baseline.** Fresh and existing Free Roam, V6 save and restart, camera swap, map, photo, recovery, radio off, touch and controller interruptions. No new V7 cues or downloads outside the selected story.
- **09 Trace truth.** Exercise all seven priorities singly and combined. Negative tests include a false tunnel, turning around inside, a gate screened by terrain, 19.99 s versus 20 s stopped, 399 m versus 400 m return and an unseen coast. Restore the same selection after reload.

Run 01 and 02 in full at 1×, including post-credits. Automate eligible combinations and sample risky cases at normal speed. Save start and end state, timecode, channel, device and commit. Label any unavailable test honestly.

## Blind protocol

1. Recruit fresh reviewers who have never read the script. Use independent sessions without inherited implementation context. Do not label an agent review as a human playtest. An agent who has seen these notes cannot be blind. If recruiting is unavailable, mark human review pending.
2. Supply a neutral build, standard controls and a standalone copy of the first-drive sheet. No dev HUD, filenames with clues, test overlays, leading questions or coaching. Capture only with consent. Keep individual notes separate. Use a different person for a rerun after spoilers.
3. Obtain at least two independent full-drive accounts as a proposed sign-off standard. Let both choose routes. Use the directed technical matrix separately when their routes coincide. For short slices, give independent fresh readers uncued, real-time clips including road before and after. Clips cannot establish agency or pacing across an hour.
4. Freeze each unaided account first. Then ask the neutral follow-ups below. Record the exact answer and timestamp before explaining. Keep a distinction between spontaneous, recalled after a neutral question, misunderstood and unseen.
5. Assess only material that could be experienced in that run. A missed optional projection is fine. Missing the relationship because of that omission is a design fault. Preserve dissent, reproduce the failure, fix it at the relevant cue and request a fresh read. Avoid solving ambiguity with more exposition by default.

| Stage | Ask after the first account | Evaluate privately |
|---|---|---|
| 00–12 | What did you think you were doing? Where did you feel free to go? | Island emptied gradually. Tape feels ordinary. No mission or early explanation. |
| 12–25 | Who seemed to know whom? What happened when you kept going? | Distinguishes interviews from present voice. Understands lifts are optional. Rider exit reads intentionally. |
| 25–38 | Where did you think the voices were coming from? | Recognises the reconstructed county and the gap between accounts. Can miss the ferry and still follow Jo. |
| 38–52 | Did anything feel particular to your drive? What made you think so? | Recognises an actual earlier experience and the fresh voice. Understands Daniel’s identity and death. No false memory attributed to the player. |
| 52–60 | Describe the final minute. Why do you think it ended there? | Notices the light, the father’s ritual, his lost recognition and the shared minute without a plot explanation. |
| After | What could you do next? What stayed with you? | Return to unrestricted driving is clear. Confusion about controls is distinct from uncertainty about consciousness. |

## Decision and handoff

**Block** on save loss, broken controls, an impossible route, false personal claim, leaked plot, inaccessible mandatory information, duplicate/conflicting stories, missing final lamp or a reproducible major performance issue. **Rework** unreadable moments, acting artefacts, confusing channels or pacing that independent accounts corroborate. One severe report warrants reproduction. Never average it away. **Polish** non-blocking taste and minor continuity notes.

For each issue preserve build, route, time, verbatim observation, reproduction, expected result, owner and retest link. Each full reviewer should be able to explain the driver, the visitor and the light unaided or with neutral recall before calling the story understood. If not, document the specific miss and keep acceptance open. Emotional reaction is not a pass/fail score.
