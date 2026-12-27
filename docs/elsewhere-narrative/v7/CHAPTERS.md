# Build in order · V7

[Start](README.md) · [Script and exact words](SCRIPT.md) · [Status](STATUS.md) · [Quality and review](ACCEPTANCE.md)

**Paste to continue** · “Continue Elsewhere V7. Read the V7 README, STATUS, matching script pages and chapter checks. Complete task NN only on the current game worktree. Preserve existing work. Test, capture the result, update the handoff with open risks and the next prompt, then stop.”

Replace NN with one ID. Use the next task only after its dependencies pass, or explicitly record an outstanding device, art or player check and keep the result provisional. If a test can be run now, run it. Never mark a placeholder final. Each task includes repairs and regression checks within its scope.

## 00 · Establish the playable baseline

**Lead + QA.** No dependency. Read the working copy before changing it. Record branch, base, local changes, actual preview revision, build mode and dependency versions. Compare with the game revision in the README. Keep the approved screenplay, prior plot and historical results clearly separated. Import the V7 docs only. Set up the new status log and reconcile the local instructions and indexes for this work.

- Run the baseline commands in ACCEPTANCE. Launch Story and Free Roam, drive both camera views, park, open the map, resume, recover and reload. Record old failures separately.
- Trace `src/main.js` → `src/narrative/{flags,modes,index,v6-director,v6-sequence,v6-lines}.js`. Document who owns ignition, elapsed time, pickup control, position, map, weather, captions, radio, pause, recovery, credits and cleanup. Inspect the V6 tests, not just the README.
- From real game cameras, scout an opening rain overlook, a safe turnout, the Greyhaven Picture Field, west road, research approach, two tunnel passages and a readable observatory window. The surveyed V6 start at `coast-feeder-88` index 430 and field on `coast-feeder-68` are candidates. Verify each against the current atlas. Check draw distance from a real moving car. If the final vista is missing, demonstrate the closest viable in-car framing and document required work before committing to production assets.
- Inventory both existing actor rigs, licensed voices, tier budgets, glass, camera controls, seat load and passenger props. Identify reusable systems, the new cast work and any explicit permissions still needed.

**Good** · A teammate can reproduce a working drive and a baseline failure. The location sheet names actual road IDs, direction and camera, with captures or a gap per item. No game behaviour changed. The team knows which V6 assumptions must be bypassed.

## 01 · Build a complete hour with timing and text

**Integration + dialogue data + QA.** After 00. Deliver a playable, deliberately unpolished full-hour rehearsal first. Include exact captions, branching and simple existing visual stand-ins in a development mode. No new art required.

- Create an isolated V7 entry and validate the saved generation. In the inspected build, `flags.v6` follows narrative mode and `modes.js` keys V6 off a validator argument. Passing another truthy validator alone would reuse the wrong slots. Separate V7 state, intro seen, knowledge, position, QA and restart. Keep old modes independently loadable. Audit callbacks in `main.js` for assumptions about the V6 schema.
- Reuse `createNarrative` and its one frame sample. The V6 director has moving-time gates and a window-based finale. Implement V7’s absolute schedule as a pure decision layer with a single runtime adapter. No requirement to move, traverse the QA route or trigger an old window. Handle hidden tabs, frame stalls, a held key after a cut and page restore.
- Give every spoken line a stable cue and take ID, speaker, subtitle label, source, exact text, offset and duration. Keep direction out of text. Cover A0–A4, B1–B4, C1–C4, D1–D7, E1–E5, R1 and R2. Use the script and its adjacent alternatives. B2 occurs between the lifts even though it is printed after the performances. D2 and D4 share one selected trace. E5 is the minute on the page titled “One minute”.
- Add a development-only clock, branch fixtures, event trace and save/resume comparisons. Record start, end, take, why selected, actual context and suppressed alternatives. No QA controls in the playable distribution. Start collecting real route facts now for 05. A text-only simulation cannot certify art or acting.

**Good** · Run a normal-speed smoke drive and accelerated full runs, including all parked, both missed and every optional effect removed. No mandatory omissions, duplicate lines, overlapping speech or leaked names. Title at 3,600 active seconds. A V7 restart cannot erase V6, Free Roam or photos.

## 02 · I / Absence · 00:00–12:00

**Camera + sound + county.** After 01. Produce the first chapter at intended quality before commissioning the entire cast.

- A0 starts after the existing user gesture and sound unlock. Stage the parked windscreen, opening rain, title and clean handoff at 00:40. Adapt `opening.js` and the host once. No duplicate older reel, second ignition or clock jump. An explicit skip consumes only that opening and preserves later context. Replay must leave the save intact.
- A1 establishes the lift and rear microphone. A2 at 05:00 selects one of six complete tapes using known districts. A3 permits a single sea crossing, 07:45–08:30 start, 30 seconds maximum. Skip it with no view. A4 at 10:15 is the closure interview. Silence is authored.
- Reuse `sound.js`, the weather binding pattern in `v6-weather.js`, glass and parked spatial bed. Check V6’s line-ID-based radio classification before adding new IDs. Make channel and mix intent explicit. Verify first consonants, audio focus and captions with radio music off.

**Good** · Show three opening runs ending at 12:00, facility first, coast first and parked. An unbriefed visitor understands that the island emptied gradually, can tell who is interviewing whom, and feels free to leave. No early explanation of the reconstruction. Catch a sea view and an honest miss.

## 03 · II / Familiarity · 12:00–25:00

**Rider + sound + integration.** After 02. Build one whole pickup and its failure path first, then the other character and opposite ordering.

- Lock order at 12:00 using B1’s priority. B1 and B3 open at 12:00 and 18:30. Each has a 90-second offer. Accept a genuine safe stop within 12 m held for two continuous seconds by the deadline. Do not steal the wheel on a normal pass. Replace V6’s automatic pull-in in V7 only. A player with no verge or a failed load gets the short tape at 13:30 or 20:00. Accept wins an exact tie. Never seat an unloaded character. Cancel stale loads.
- Use `places.js`, `turnouts.js`, `passenger.js` and `boarding-shot.js` where compatible. Confirm safe steering and ground contact, standing room, wheel side, door sweep, mirrors and chase visibility. Reuse rig work after validating fit and rights. Arthur and Clara need their own performances. Old Photographer or Stranger props and lines cannot leak through.
- Control returns within eight seconds of acceptance. The full take including entry and dissolution fits 115 seconds. No drop-off route. End with the tape cut and the specified seat dissolve. Remove mirror reflection and load together. Save and resume mid-line without a second guest. B2 at 16:15 follows the first voice, even on a miss. B4 at 23:00 never assumes a pickup.

**Good** · Demonstrate both orders × all four acceptance pairs. At the 90-second edge test 1.99 and 2.00 seconds stopped, a drive-through, unsafe shoulder and late rig. A player who stays in chase hears the whole exchange. The car keeps its everyday weight and feel. Test actual V7 models at rest and in motion.

## 04 · III / Reconstruction · 25:00–38:00

**County + sound + narrative.** After 03. Make the island’s history readable even through the windscreen of a car headed inland.

- C1 at 25:30 is the first explicit explanation. Moving the visitor to his office must not move the car. C2 at 28:30 is Jo’s later telephone interview. Never assume the player saw the ferry.
- C3 uses the actual Greyhaven screen if stopped facing it from 31:15 through 32:05. Start the 24-second projection once, or play the short radio take at 32:05. At the boundary give the qualifying projection priority. Never play both. Leaving after the projection starts preserves the spoken conclusion. The one-eyed lamp is a bonus.
- C4 at 35:00 works anywhere. R1 is silent and bounded. Validate the sightline or omit it. Keep `knowledge.js` and `reach-memory.js` exploration independent of dialogue. Exclude old V6 annotations that reveal the wrong family, shutter or destination.

**Good** · Cinema first, screening accepted, leaving during projection and never approaching the field all converge. Capture one inland pass with no ferry or visual clue. The player can separate the old tapes from the current room. No new viewpoint, road lock or navigation task.

## 05 · IV / The Extra Minute · 38:00–52:00

**Director + writing and sound + QA.** After 04. Prove this chapter with real trajectories as well as test fixtures. Check the collector started in 01.

- Freeze one verified memory from 00:40 up to 38:00. Apply script order, quiet stop, opposite-direction return, west, tunnel, station gate, other drive, opening rain. Store the first valid evidence per category. Local event flags and timings suffice. No microphone, GPS, complete journey upload, or per-frame scan of the county.
- Match the exact script distances, directions, daylight, view and dwell rules. Cut the samples at a film, ride, reset, load, collision or recovery. Exclude forced stops and restored positions. No made-up place when the data is weak. Distinguish an absent signal from evidence of a visit.
- D1 38:15, D2 40:30, D3 weather only 42:30, D4 44:00, D5 46:15, D6 49:00, D7 51:00. The same trace drives both halves. Keep D4’s last 40 seconds unspoken. Use the same Daniel performer for the tape and the new private voice. The new minute is evidence of experience beyond the donated accounts, without claiming a telemetry log proves consciousness.
- Test neutral role labels until Kit names both men in D6. Preserve the letter, pause and heater exchange. No metadata, map names, UI, subtitles or earlier fallback should reveal Daniel’s death.

**Good** · Produce seven paired transcripts tied to saved evidence, including the all-parked case. Deliberately compete two traces and test false positives. Save between D2 and D4, then drive elsewhere. The original match must survive. A first-time reviewer can cite what the game remembered and what they did.

## 06 · V / Recognition · 52:00–60:00

**Camera + integration + lighting + voices.** After 05. Lock a low-cost timing rehearsal of the entire 150-second in-car ending before doing its final art pass.

- At 52:10 the younger Elias appears beside the driver only if safely parked. Otherwise E1 is the same tape. At 54:15 use E2, then extinguish only visible lamp groups from 54:40. Protect headlamps, road readability and shared light budgets. E3 at 55:40. No new optional cues.
- At 57:30 save live state atomically before the full fade. Separate the remembered camera route from real Jolt, streaming, recovery, discovery and checkpoints. Suspend only on an opaque frame. Reuse the host’s rendering and ending lifecycle. Test distant return without streaming stalls or a vehicle falling through an unloaded road. No real map discovery during the film.
- Use the scripted two tunnels. First entry 58:05, exit 58:24, second entry 58:44. From 59:00 hold one uninterrupted in-car coastal view. Question 59:08, reply 59:15, lamp 59:22, final line 59:29. Keep it legible in rain and at actual driving resolution. No explanatory caption beyond spoken words.
- At 60:00 title then credits over the same drive, safe and stationary with original camera, morning, map and controls. Preserve independent Free Roam. No coast prerequisite, repeat of the old ending, extra ignition test or loss of story completion. Restart only on explicit request.

**Good** · Deliver an uncut 51:00 through post-credit drive in each camera across two routes. Reload at 57:29, 58:44 and 59:20. Verify final light and line play once, with no input lurch. If the player missed every optional image the relationship and ritual still make sense.

## 07 · Whole game and independent review

**QA lead + owners + fresh reviewers.** After 06. Run [ACCEPTANCE](ACCEPTANCE.md), address defects with the owning agent, repeat the affected route and adjacent transitions, then get fresh eyes on changed material. Verify the actual build revision, run both full-speed acceptance routes and compare against task 00. Give reviewers only [FIRST_DRIVE](FIRST_DRIVE.md) as an isolated copy. Update the tracker, evidence, unresolved issues and release recommendation. Stop before publishing.

**Good** · No unresolved blocking failures. Clearly separate any missing hardware, actor, permission or blind-player validation. A real-time player and a route breaker both understand the ending without a briefing. Every claim links to specific evidence on the revision reviewed.
