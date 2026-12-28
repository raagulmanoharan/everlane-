# The Minute You Keep · Team handoff

Integration lead · Codex · 27 December 2026 · [feat/elsewhere-v7](https://github.com/raagulmanoharan/everlane-/tree/feat/elsewhere-v7).
Brief 8d9068929badfe5f6b73c1d0705a2fc822133f82, implementation parent 629f529e29e80f6273a6c54e8c90bce2c72a1a52. New workspace, no local edits. Only this directory imported. No deployed revision. See [baseline](BASELINE.md). All gates remain open unless evidenced below. The checkpoint for each row is the commit with that task number (git log --oneline --grep='V7 [0-9]').

**Playable review build** · [Latest game code eb96ffc](https://github.com/raagulmanoharan/everlane-/commit/eb96ffc073abb9c72591810d8aa81a4ac85a557d) · [Report for local viewing](production/index.html) · [PDF](production/Elsewhere.pdf) · [Unaccelerated observations](evidence/real-time.md).

**Next** · Task 07 is open for the human, MacBook and final art and performance checks in the continuation prompt. No production release.

| Task | Deliverable | Dependency | State | Owner, evidence and blocker |
|---|---|---|---|---|
| 00 | Baseline drive, integration inventory, shot feasibility | Existing game | Provisional | [Evidence](#task-00) |
| 01 | Opt-in full-hour rehearsal, save and trace fixtures | 00 | Provisional | [Evidence](#task-01) |
| 02 | Absence, 00–12 | 01 | Provisional | [Evidence](#task-02) |
| 03 | Familiarity, 12–25 | 02 | Provisional | [Evidence](#task-03) |
| 04 | Reconstruction, 25–38 | 03 | Provisional | [Evidence](#task-04) |
| 05 | The extra minute, 38–52 | 04 | Provisional | [Evidence](#task-05) |
| 06 | Recognition, 52–60 and return | 05 | Provisional | [Evidence](#task-06) |
| 07 | Full run, route matrix, performance and blind review | 06 | Provisional | [Evidence](#task-07) |


## Current production register

Owner · Integration lead. Chapter V implemented. Current work is Task 07. The game build is [eb96ffc](https://github.com/raagulmanoharan/everlane-/commit/eb96ffc073abb9c72591810d8aa81a4ac85a557d). Later evidence and tracker commits do not change the version in the game mirror. [Checkpoints, owners and complete file lists](evidence/checkpoints.md) · [review notes](evidence/review-ledger.md) · [timings](evidence/performance.md).

Run `npm ci` in a fresh checkout, then `npm run build:game` and `node node_modules/vite/bin/vite.js preview --outDir dist-game --host 127.0.0.1 --port 4173`. Open [Story Mode](http://127.0.0.1:4173/?story=v7&mode=elsewhere). Use a fresh Chrome profile to hear the first question again without changing an existing save. Keep this URL to resume. Default V6 and Free Roam remain separate. The private preview is a temporary mirror of the portable build.

The sequence for every row was planned → in progress → implemented → tested → visually inspected → blind reviewed → correction pass. The first two rows used existing game and rehearsal images. The remaining reviews used gameplay samples. “Open” in the acceptance column preserves human, art and performance gates regardless of test counts.

| Task | Implemented | Tested | Visually inspected | Blind reviewed | Corrections complete | Accepted |
|---|---|---|---|---|---|---|
| 00 | Audit | Baseline | County | Survey | Inventory complete | Open |
| 01 | Yes | 336 hours | Rehearsal | Early interface | Separate clocks | Open |
| 02 | Yes | 3 schedules | In car | Two openings | Mix, Skip and crossing | Open |
| 03 | Yes | Both orders | In car and Blender | Entries and stills | Further hand and age work | Open |
| 04 | Yes | Both paths | Field and inland | Repeated projection | Lamp clarity still partial | Open |
| 05 | Yes | All 7 pairs | Selected paths | Identity, letter | Age prompt restored to samples | Open |
| 06 | Yes | Six restore points | Driver and chase | Ending | Light, wrist, tunnel and reply | Open |
| 07 | Yes | Route and browser checks | Game and return | Combined and specialist | See last entry | Open |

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

### Recovered field tests and blind reviews for 03–05

These results replace the missing browser and voice entries during the outage. After the second boarding pass R03b saw Arthur lower himself to meet the driver’s eye and followed the parcel. The hands can still look posed. The nine Chapter III driving frames and 14 Chapter IV frames in evidence/four-*.jpg use a development clock and seeded views. R04 inferred a reconstruction and looked for the missing journeys but could not see a failed lamp at 31:30. R04b picked out the enlarged white car in [the retake](evidence/six-cinema.jpg), read the unfulfilled Monday plan and still missed the failed lamp. Increased the contrast and wet reflection again. C3 deliberately goes blank before the spoken line, R2 now cuts on departure. R05 understood Daniel’s death at 28 and the request concerning the reel ends, remembered the smoking exchange and a single raindrop. The stills omitted the question between the two ages. They cannot establish dialogue timing or a continuous experience. All reviewers to date are independent agents. Human tests still due.

### Task 06

**Recognition · the last mile** · Integration, parent `6c17bef`

Integration and lighting. E1 materialises only after a safe live stop and a ready rig. Scheduled mono takes also drive Elias’s jaw. E2 fades the local quay, street and beacon pools at six-second intervals and preserves headlamps. Unverified across every emissive façade. The final 150 seconds use a separate, metre-scale 3D coastal set around the same car. The two surveyed sites cannot supply the prescribed unbroken sightline. The set changes no physical pose or discovery and is removed in a finally block. Compare evidence/six-3561.jpg, lamp-first.jpg and six-back.jpg. A 216-frame, real-clock capture from 57:28 through title and early credits reached all six starts. Measured one wipe and six simulated reload cases. 32/32 narrative and portable build passed, then rechecked circuits and film matrices after art work. R06 read the tunnel pair and office signal, wondered about identity and the return, and flagged a bright mirror stripe and detached hands. Darkened tunnel striping and haze, layered the range and bank, added a weather mast and office light variation, and removed an exposed shore seam seen on replay. Still a stylised set. Captures have long gaps on this CPU. No two full uncut 51:00 routes yet. The broad legacy run hit a road-support issue at Keeper Pier, under repair separately for 07.

### Integration screening · d624455 and world fixes

The first private candidate was built from d624455 with the two terrain repairs. It started in clean Chromium storage from its normal Story Mode button. The opening in the installed game at 512 × 288 exposed a further Skip collision. The correction moves the button above the dialogue. The new isolated layout test checks all 200 lines across seven viewports. The native recordings below predate the last camera and light refinements. The screen gallery, CSS and clips are excluded from the portable game.

[Opening before](evidence/clips/opening.mp4) · [Opening after](evidence/clips/take2.mp4) · [Earlier boarding](evidence/clips/boarding.mp4) · [Uncut first ending](evidence/clips/ending.mp4) · [Edited montage](evidence/clips/reel.mp4) · [Performance](evidence/performance.md) · [Sound](evidence/listening.md) · [Cast](evidence/cast-inspection.md).

R07 received the first-drive sheet, native clips and captioned stills with the missing age question reinstated. The listener inferred the reconstruction, Daniel Ward as interviewer, death at 28 and the reason Elias kept the reel ends. They recalled the smoking exchange, the window and the silence afterwards. Still uncertain what the DRIVER voice means. A separate audio-only listener followed the joke and the two tunnels by sound and found the last line intimate and clear. Could not reliably hear “No.” at 01:52 in the first ending. A recording issue remains possible. Decoded AAC sample counts differ from container times, with gaps especially in boarding. No one was briefed on the story. Both reviews used agent observation and cannot attest to player agency. Production work continues.

### Task 07

**Whole-game integration and acceptance pass** · Integration, parent `8dff7aa`

Integration, environment and sound. The 32 narrative, 32 phone and 12 exploration checks passed before the final adjustments. The V7 layout test places 200 caption boxes at seven sizes after moving Skip clear of the lowest line. The 336 simulated hours include 4,368 reload comparisons. Two real-time browser runs are recording. Production game build passed. Neither release acceptance nor MacBook performance is established.

A third-person film restore now keeps the saved view. Compare evidence/finalshot-cold.json through finalshot-drive.json. The live car moved about 5 m after the title. The earlier sky hid the observatory from the first exit. Moved it behind the hill, added a pool of headlight, lowered the sightline obstruction and differentiated the second tunnel. The finalshot captures precede the last ridge, lamp fixture and wiper adjustment. After blind listening, chose a clearer short reply from four new performances. The last line is unchanged. See [audition](evidence/reply-audition.md). All 200 masters match the manifest at 7,560,640 bytes, 738.362 s across branches.

World regression work includes separate uphill beds for the pier and overlook, local tree support and a blend at The Narrows. A new atlas run and legacy regression review are in progress. The report and review ledger follow separately. Remaining priority is to verify the two unaccelerated sessions and device-dependent checks.

### Keep the listener still when another voice speaks

The seated character used to articulate the whole interview, including Daniel’s questions. Only the current owner of the seated part now receives jaw motion. All 336 route fixtures and the explicit speaker checks passed. On isolated Chromium, the [actual decoder](evidence/decoder.json) loaded and started all 200 takes, closed the matching captions and delivered 27 passenger envelopes. Maximum duration difference 0.026 ms. The shortest spare caption time was 80 ms. Muting, an absent file and interrupting the short reply retained captions. See tests/story-v7-audio-browser.mjs. A silent accelerated integration check cannot verify acting or alignment while driving.

The [first quick sweep](evidence/quick-before.json) passed 218/220. The [road-end retest](evidence/endings.json) now checks all 39 muddy branches and exactly three marked concrete aprons across three seeds. The inherited test incorrectly expected dirt under the painted Echo Underpass parking bays. No surface or grip change. The county atlas retest is separate. Recording, analysis and encoding tools are in tools/narrative/v7-observe.cjs, v7-observed.mjs and v7-recording.py.

### Protect short captions and refresh the hinged pane

Integration, animation and visual fixes. The second unaccelerated run on 40b36c2 played A4-06 but missed its visible caption at 649.41 s. The next visible start now limits only frames more than 250 ms late. Eight additional stalling simulations retain every line once. Targeted six V7 tests plus sound and passenger passed. The unchanged county atlas, geometry and ten Jolt arrival drives passed the Narrows fix. [Counts](evidence/narrows-tests.txt). No test budget was lowered.

The projector now moves in on the back row. The crossing uses a surveyed nearer route clear of the interior mirror. A 67 m ferry spans at most 55.44 m each way from its surveyed midpoint across the movement. Revised the second tunnel to spill light onto the actual arch. Inspected [actor contact](evidence/contacts.md) and both windows. A blind observer found stale refraction through the detached door. Reproduced this in a regression test, restored the pane refresh binding, and reran glass, fit and passenger tests. See [independent reviews](evidence/review-ledger.md). The screen series predates the last door change and the slightly taller crossing. Follow up with a matching in-game capture. The hands still clip briefly while lifting the tin. Both full recordings are still running on earlier builds.

### Screen the revised door and the last minute

Task 07 · 895af0f. R11 and R12 used isolated contexts with only the first-drive sheet and actual game recordings or stills. See [their observations](evidence/review-ledger.md#second-ending-and-revised-passenger-glass), [the native retake](evidence/ending-retake.json) and the [separate fixed-step camera trace](evidence/last-minute.json). The revised hinged window removes the extra torso. The last 60 s stay in the cockpit for 600 consecutive game samples. The office switches on at 59:22, E5-03 begins at 59:29 and one visible sweep follows. This does not measure Mac frame rate or the listener’s emotional response. The first 1.054 s of the raw ending belong to a previous test bookmark and are omitted from the screening copy. There are audio gaps in the native recordings. The next pass covers the culvert, grips and unaccelerated sessions.

### Clear the tunnel mouth and let both passengers settle

Task 07 · integration, animation and sound. Widened the foundations outside the curved arch, closed the verges and blended the exposure across the wet pavement. The new mesh test failed at 422 m on the old set and now passes. R14 read the revised view from both exits. The water and vegetation still look simplified. See [the review ledger](evidence/review-ledger.md#revisiting-the-two-tunnel-exits).

The grip changes once during a break in each interview. [The two-tier measurements](evidence/grip-change.md) and a new regression on real GLBs confirm the other wrist stays put and the motion survives a mid-gesture save. Rechecked in the car. Arthur [before](evidence/acting-Ah06.jpg) and [after](evidence/acting-Ah34.jpg), Clara [before](evidence/acting-Ch08.jpg) and [after](evidence/acting-Ch33.jpg). The [in-car observations](evidence/in-car.json) match 17 and 18 role and caption pairs at two stops plus all six at the end. These are marked test starts. Worst measured caption start offset was 250 ms against story time. The recording has audio gaps. The six separate listening tracks use the runtime scheduler without the master bus, road or weather. See tools/narrative/v7-listen.mjs and [render times and peaks](evidence/dialogue-stems.txt).

The [first real-time hour](evidence/parked-hour.json) missed E1-05 in the visible trace on the earlier build. It can be heard in the recording. Reproduced its exact 4.4997 s saved interval with and without restore and separately forced a 4.5 s stall in Chromium. [The reply is visible again](evidence/probably.jpg). The [complete quick sweep](evidence/quick-retest.json) passed 220/220. The existing 32 narrative checks and the [additional grip and scene tests](evidence/gesture-retest.txt) passed separately. Follow-up review and second hour pending at this checkpoint.

### Recover the V7 launch when Chrome has no GPU adapter

Task 07 · delivery and QA. The desktop V7 route now retries the existing WebGL2 compatibility mode once on an unavailable native adapter. Checked URL flags and non-story modes, then tested the normal Story Mode and Continue buttons on the portable build at 960 × 540. No change to successful WebGPU starts. The second real-time drive reached the credits, restored the chase camera and continued for two minutes. Both hours, both isolated caption misses, the corrected scene tests and the remaining limits are in [the real-time report](evidence/real-time.md). The mobile and exploration runs finished at 32/32 and 12/12.

### Keep the outer boot planted through the step

Task 07 · passenger follow-up. The two V7 lifts now use the existing loaded step, with separate timings for the two props. The time adjustment starts after the latch, relaxes at the door and ends before the belt. The other rides and control handoff retain their timing. Verified the [sampled positions](evidence/step-fit.csv), [two driving-camera studies](evidence/review-ledger.md#the-revised-step) and 60 consecutive frames per actor through the opening, step, turn and closure. The outside squat still looks too deep and the handle is partly obscured. No human or character sign-off. The portable build and the six targeted checks passed.

### Deliver the V7 review build and production report

Task 07 · Review build prepared. Release approval remains open. The [game revision eb96ffc](https://github.com/raagulmanoharan/everlane-/commit/eb96ffc073abb9c72591810d8aa81a4ac85a557d) on feat/elsewhere-v7 is unchanged by this documentation checkpoint. See the [39-page PDF](production/Elsewhere.pdf), [HTML report](production/index.html) and [play instructions](production/README.md). No production deployment or merge.

[Private play](https://e5f708b543708191ba2e6b6dec8cec68--3000--preview.chatgpt.site/?story=v7&mode=elsewhere) · [Illustrated report](https://e5f708b543708191ba2e6b6dec8cec68--3000--preview.chatgpt.site/production/) · [Game ZIP](https://e5f708b543708191ba2e6b6dec8cec68--3000--preview.chatgpt.site/Elsewhere.zip) · [Offline report and short films](https://e5f708b543708191ba2e6b6dec8cec68--3000--preview.chatgpt.site/Screening.zip). The private preview and its two hour-long recordings are temporary. The illustrated report, short films and isolated tracks are also in the branch.

The quick suite passed 220/220 on rerun. Narrative passed 32/32, phone 32/32 and exploration 12/12. The [last six targeted tests and rebuild](evidence/release-checks.txt) include the grip and missing-adapter checks. The broader sweeps and [two observed hours](evidence/real-time.md) preceded the final fixes. We ran 336 simulated hours, 4,368 save comparisons and eight mixed-stall runs. Both real-time Chromium runs spent most of their time parked, reached 60:00 and drove on after the credits. Each missed one visible caption while the line remained audible. Both corrected cues passed later stall replays. There are gaps in the audio and frame capture. See the [media inventory](evidence/screening.json) and [delivery checks](evidence/preview-check.txt).

All 200 voice files are playable. Their performances remain provisional. [R17](evidence/review-ledger.md#doorway-follow-up) could follow both inside door pulls, but the cushion goes out of view during the weight transfer. Deep crouches, brief finger intersections, face and hair fidelity, distant scenery, the readability of the office light, and regional and age distinctions need attention. The independent reviewers were agents. No human or target-device approval. Software rendering at reduced quality cannot establish frame pacing on a MacBook.

#### Continuation prompt

> Resume The Minute You Keep on feat/elsewhere-v7. Read docs/elsewhere-narrative/v7/STATUS.md and ACCEPTANCE.md. Preserve V6, Free Roam and existing edits. Start with the open Task 07 gates. Run both acceptance routes on MacBook Chrome, measure three comparable cold and warm starts, check boarding weight, exits and the final minute. Collect fresh unbriefed human reviews using FIRST_DRIVE.md alone. Repair confirmed defects, rerun affected checks and refresh the production report. Keep production untouched.

### Restore direct access to the illustrated report and recordings

Task 07 · Documentation only. The [PDF](production/Elsewhere.pdf) and [local viewing instructions](production/README.md) now work independently of the temporary preview. The original report and measurements remain available at [32369e8](https://github.com/raagulmanoharan/everlane-/commit/32369e84a31236781de2d5ba3bd5e5dcec3f605e). The [original delivery checks](evidence/preview-check.txt) refer to that earlier copy. The game stays at eb96ffc.

Checked all 169 PDF links against the repository, verified all 303 HTML references in this checkout and read back all 155 entries of the separate 170,792,027-byte archive. The full archive adds the two hour-long videos. A Chromium run against the extracted folder with external requests blocked rendered 39 sections, decoded all 98 displayed images and started all 47 local media files. A managed browser policy disabled direct file navigation, so this used a loopback server. Access through the recipient’s browser and GitHub account remains unobserved. No gameplay or acceptance change.

### Record independent first drives and dialogue timing comparisons

Task 07 · [Seven fresh independent agent accounts and decisions](evidence/first-drive-review/README.md) · [Offline listening pairs](evidence/first-drive-review/listen.html) · [Heater comparison](evidence/first-drive-review/heater.mp3). Evidence only. Game build eb96ffc is unchanged and release approval remains open.

Five agents used gameplay or recordings, including two chronological samples of earlier hour-long captures and a short drive to the first bridge. Both full-arc readers understood the light and questioned the apparent direction of travel. Two additional listeners independently preferred all five timing edits using the same takes in different orders. On the western run with no lifts, 104 of 114 within-scene speaker changes leave at least two seconds between files. First retest conversation timing in motion with environmental sound and captions, then distinguish drivers who passed a passenger deliberately from those who never saw one.

Verified the answer keys, relative links, four images and playback of all ten tracks in the offline reader using Chromium. The listening studies omit ambient noise. No human playtest, full fresh uninterrupted drive or target MacBook benchmark.

### Compare the V7 cast and the separate ferry reading with Whisper

Task 07 · [Dialogue auditions, transcript check and offline player](evidence/voice-review/README.md). Agent review only. I generated 200 alternate V7 readings and 20 readings for a separate ferry draft with the project’s existing Pocket TTS cast. Local Whisper base.en transcribed these and all 200 original recordings. After normalisation 352 of 420 matched, with notes after listening to the remaining 68. I verified file hashes, durations, 228 caption positions, three listening reels, 423 media entries and the search and filter controls in Chromium. No API charges. No replacement in the game or approval of a new screenplay. The game remains at eb96ffc. Next, compare regional and age continuity and check intelligibility against road and weather sound in the car.

### Audition the island voices and sketch the last crossing

Task 07 · [Ferry auditions and a proposed story](evidence/ferry-auditions/README.md) · [Offline listening kit](evidence/ferry-auditions/Crossing.zip). Four alternative pairings or readings, a combined edit and three versions of the new ending. A short comparison opens the player. All performances are synthetic and provisional. Qwen3-TTS generated Daniel and Elias locally, with Kokoro for Arthur and some references. No paid calls. The new story sits outside the approved screenplay. The game remains at eb96ffc.

Seven independent agent listeners reviewed audio only at different stages. The first two preferred the hesitation in A. A later listener preferred D to the combined edit. Feedback prompted changes to Arthur’s radio channel, the stop, the ferry exchange and Daniel’s delivery. Accent and age judgements varied. No human, in-car or island dialect validation. I checked the nine mixes with local Whisper, verified 167 caption cues, read back both archives and checked playback, seeking, captions and byte-identical downloads in Chromium at 390, 768 and 1280 CSS pixels. The compact kit was served from loopback. The standalone player ran offline. Next, test the D pair in motion and confirm regional consistency before any script or runtime replacement.

### The long way home structure

Task 07 · Separate story proposal for Mere County under [The long way home](../still/STRUCTURE.md). The first cold editorial reader followed the invitation and the parents’ history but could not tell who Clara expected to meet or what Daniel did with the discovery. Added her admission about ringing him afterwards and his request for their son’s route. Her certainty holds until checkout. This checkpoint covers the five acts and a 46.217 km route plan only. No gameplay or performance claims. V7 remains separate.

### Play The long way home in its own save

Task 07 · [Mere County rehearsal](../still/PRODUCTION.md), based on structure checkpoint f8b75d2. The integration lead, camera and voice specialists fitted five acts to a separate active hour, with 163 lines and 2,214,884 bytes of audio. All 34 narrative checks passed. Chrome decoded 163 new and 200 original cues. A packaged drive and a checkout save returned to the correct camera and lane. The first menu took 83.25 s on a busy software renderer. Native WebGPU was unavailable. Cold-read, audio edit and held-shot agent feedback is recorded with changes to the script, timing and staging. Human pacing, physical devices, the unseen child, the partly implied door action and final acting remain open. No production approval.

### Review the revised ending in context

Task 07 · [Recorded scene, five acts and listening edit](../still/PRODUCTION.md#review-media) for game checkpoint 85bbdd9. At 15 controlled frames per second, the 93-second scene is 1,395 browser frames with a separate audio edit. Agent checks disagreed about the isolated gesture. The earlier listener read the decision correctly in context. The door handle remains outside the camera. Human testing, native hardware and performance approval remain open. No game changes in this evidence checkpoint.


### The long way home in twenty minutes

Task 07 · [New playable structure](../still/TWENTY.md) and [game checks](../still/PRODUCTION.md#twenty-minute-drive). This request shortens the Daniel and Clara edition to 1,200 active seconds. No change to the earlier V7 hour, the default story, or their save slots. Integration lead owns the script, clock, sound, camera and continuity tests. The two first readers independently recognised both parents and the invitation. Both were unsure what to make of the sleeve. The revised view uses the first composition again. Voice and character work remain provisional. The third blind agent read his decision from the new framing. The automated browser run of the first edit and the final saved-game checks are recorded separately in the linked log.
