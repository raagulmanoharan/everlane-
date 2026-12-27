# The Minute You Keep · Team handoff

Integration lead · Codex · 27 December 2026 · [feat/elsewhere-v7](https://github.com/raagulmanoharan/everlane-/tree/feat/elsewhere-v7).
Brief 8d9068929badfe5f6b73c1d0705a2fc822133f82, implementation parent 629f529e29e80f6273a6c54e8c90bce2c72a1a52. New workspace, no local edits. Only this directory imported. No deployed revision. See [baseline](BASELINE.md). All gates remain open unless evidenced below. The checkpoint for each row is the commit with that task number (git log --oneline --grep='V7 [0-9]').

**Next task** · 06

| Task | Deliverable | Dependency | State | Owner, evidence and blocker |
|---|---|---|---|---|
| 00 | Baseline drive, integration inventory, shot feasibility | Existing game | Provisional | [Evidence](#task-00) |
| 01 | Opt-in full-hour rehearsal, save and trace fixtures | 00 | Provisional | [Evidence](#task-01) |
| 02 | Absence, 00–12 | 01 | Provisional | [Evidence](#task-02) |
| 03 | Familiarity, 12–25 | 02 | Provisional | [Evidence](#task-03) |
| 04 | Reconstruction, 25–38 | 03 | Provisional | [Evidence](#task-04) |
| 05 | The extra minute, 38–52 | 04 | Provisional | [Evidence](#task-05) |
| 06 | Recognition, 52–60 and return | 05 | Planned | |
| 07 | Full run, route matrix, performance and blind review | 06 | Planned | |


## Evidence and decisions


### Task 00

**Pin the screenplay and survey the live county** · Integration, parent `629f529`

See [audit](BASELINE.md). Build passed. Legacy test failure and GPU losses reproduced before edits. The independent agent read the historical frames 00a/b as a billboard then a cinema after seeing Last showing, and wanted to stop without feeling required. Retain the physical sign, test the projection from the lane. Fresh device runs remain in progress separately. No runtime changes.

### Task 01

**Run a separate hour with exact takes and seven road memories** · Integration, parent `6660b4c`

Use ?story=v7&mode=elsewhere. Test tools/run-checks.mjs narrative now includes tests/story-v7.mjs and story-v7-road.mjs. 336 simulated hours, 13 restores each, 200 lines, all priority suffixes and lift pairs passed, plus live atlas boundaries. Legacy session and 29 sound checks caught and verified repairs to the flag shape and caption adapter. [Rehearsal](evidence/one-a.jpg), [handoff](evidence/one-e.jpg), [early tape](evidence/one-f.jpg). Chromium WebGL2 safe, stepped Jolt inputs and time seeks, A0 through title including B1 radio, C1 and D4. First 32 provisional MP3s, later text only at this commit. Agent at 00:06 understood a recorded interview, found no route gate, considered skipping by 00:34 based on three stills. Hide overlapping controls and check full exchange next. Physical seats, projection and film still pending. Baseline WebGL2 under concurrent load reached control at 132390 ms with 93218123 bytes, cockpit 10-frame p50/p95/p99 1167/4601/4601 ms. Camera, map, R and reload (3.43 m) passed. Desktop SwiftShader eventually supplied [the bay](evidence/survey-bay.jpg) and [physical field](evidence/survey-field.jpg). No hardware claims.

### Task 02

**Absence · leave the question open** · Integration, parent `271ec6a`

Chapter I, integration + sound + county. Three 720 s test clocks and 30 sound checks passed. Driver-view frames in evidence/two-{a,b,c,e,f}.jpg include the menu overlap correction, station and western fixtures, an eligible sea course and the clerk. A course is not visibility proof. The ferry is hard to resolve at this setting. Blind agent R02 saw a town emptying, recognised the back-and-forth and wanted to hear tomorrow. Title landed, control handoff less obvious. Heard lost onsets in a sparse WebM capture. Armed the next committed take on the Web Audio clock, guarded cancellations, redrove the browser opening. Recheck on hardware. Only the opening was recorded in real time, no full human drives. Build via ?story=v7&mode=elsewhere, independent saves. Next inspect both pickups.

### Task 03

**Familiarity · seat both passengers at a safe stop** · Integration, parent `1adaf75`

Riders, portrait and integration. Verified both orders × four decisions, both real 80-joint rigs on a clear stop against an obstructed one, drive-through, 1.99 vs 2.00 s, load, belt, resume and teardown. Narrative runner 29/29. Rechecked the actual rig after the hand and parcel pass. R03 recognised the pier, drive-in and props from the recorded pickup and samples. Raised a hidden face, a parcel appearing on the lap, matching hand poses and a long wait in this slow recording. Changed window lean and lens, cuff grading, grip, transfer and belt contact. Compare evidence/three-b.jpg to fit-b.jpg, then fit-Aside.jpg and fit-Cface.jpg. The QA camera used a seeded bay for entry and a mid-ride restore for Clara. Desktop and phone Cycles studies in evidence/studies.jpg, palette.jpg and graded-phone.jpg. The synthetic performances and rig ages, beard edge, hand intersections, exact contact during the cut, reverse arrival coverage and device performance remain provisional. No automatic pull-in. R02b understood the whole opening on the new mix. Next check the moving picture field.

### Task 04

**Reconstruction · light the Picture Field** · Integration, parent `83184925`

Scope implemented in the repository through GitHub after Cloud shell and desktop HTTP 502. The last verified in-car field view is the earlier, unlit [survey](evidence/survey-field.jpg). C3 uses one 512 × 256 texture at 12 Hz on the real screen. The other take and the second visit use the same director. The dish turn uses the resident asset only. R1 is omitted under its sightline rule. Survey found 67.03 km between the two sites, with the direct view blocked and even the minimum two-site route 108.88 km against 78.95 km at the throttle cutoff by 37:13.

Checked the committed logic in a V8 isolate. 672 half-second routes, 8,736 save comparisons, both render decisions including a tie, R2 repeat suppression and 432 simulated canvas frames passed. C4 received a stub test. These checks do not prove screen legibility or physical orientation. The workspace went offline before the actual capture could be retained. Browser rerun, independent blind review and refreshed legacy tracker readers remain due. Only A/B bank bytes are on this branch. Approval withheld.

### Task 05

**The Extra Minute · hold one observed fact** · Integration, parent `8f2866c3`

Seven [paired transcripts](evidence/seven-pairs.md) came from synthetic travel through the real collector and director functions, including a saved choice challenged by a later stop. Tested the private voice channel, the last 40 silent seconds of D4 and the 30-second weather envelope. Fixed a duplicated boundary sample in the tunnel test and stopped counting long frames as witnessed parking. Preserved the earlier atlas tests. 672 V8 schedule runs with 13 restores each passed, using the available bank plus timed captions. No browser capture, blind playback or hardware validation available after the workspace disconnect. The letter and heater conversation are captioned on this branch pending audio restoration.

### Recovered audio · supersedes the 04 and 05 outage caveats

The development volume reconnected. Reconciled remote changes by fast-forward from 8318492 to edb444b. The complete offline bank survived. 200 files, 7,556,800 bytes, across all branches. 172 exact normalised transcription matches, 28 discrepancies heard individually by the sound agent. No clear missing word reported. The performances are synthetic. The second release of two B4 questions adds about 140 ms each. Rebuilt the timing table, ran the verifier, 336 full schedules with 13 restores apiece, the cinema test and all seven paired traces in Node. Speaker ages, accents and the missing laugh remain open. See [recording notes](../../../tools/narrative/voice/V7.md).
