# Elsewhere | Implementation log

**[Current open work by chapter](OPEN.md)** · [V3 plan](../Elsewhere-Implementation-Plan-V3.md) · [Evidence and limitations](v3.md) · [Map review](map-studies/README.md) · [Download workbook](Elsewhere-Chapters.xlsx) · [Offline HTML reader](Elsewhere-Chapters.html)

Use `remaining.md` for all status changes. Run `python3 tools/narrative/tracker.py --sync` from the repository root after an edit. It checks both briefs, case assignments and evidence paths, cue ownership, prerequisite order and asset hashes. Run `python3 tools/narrative/tracker.py` without arguments to catch a missing or stale export. Commit the regenerated `OPEN.md`, workbook and offline HTML with the source. The reader runs locally after download. The original chapter evidence below remains historical.

## V3 integration

[Start with the open chapters](OPEN.md). MAP04 is the remaining P0 item. The [39 acceptance cases](OPEN.md#acceptance-cases) distinguish browser results, simulated inputs, measured costs and remaining gaps. Each Work ID leads to its original observation, owner and acceptance criteria. [The integration review](v3.md#integration-review) compares the map, startup, saves and driving tests with previous revisions. Chapter results and case notes belong in the same register as the task status.

## Chapter 00 review

Eight of nine items passed. [Read the V3 verification](chapter-00.md#v3-verification) for the paired drive, browser round trip, upgrade and device limits. The remaining item is PERF01. The [device commands](chapter-00.md#physical-device-acceptance) keep desktop, phone and mode comparisons separate.

## Chapter 00 baseline

**[Chapter plan and acceptance criteria](remaining.md#chapter-index)** · [Original failures](probes.json) · [Chapter 00 report](chapter-00.md) · [Test evidence](chapter-00.json)

At game commit `8edac3b`, five of the original six [shared foundations](remaining.md#00-shared-foundations) items passed. PERF01 needs physical hardware. Use chapters 01–13 for the story and 14–16 for the final reviews. The order is for production. The driving experience remains open. Each work ID has a single chapter. Each line belongs to the chapter where it plays, even when a recording session covers several chapters.

Edit task states and closure evidence in `remaining.md`. Run `python3 tools/narrative/tracker.py` to check coverage and dependencies. Add `--export /tmp/elsewhere-review` to regenerate the chapter reader, workbook and Markdown copy. Keep work in progress in a separate copy of the workbook and merge accepted changes into the register before exporting again.

Use the open register to decide what to implement or verify next. This page records earlier milestones and their evidence. The immutable references above came from `ae79e4545d4b2cb1238bdfe599fff97a1467cf5a`. The game checkpoint is `7027de3` on `feat/west-reach-homecoming`. Only the twelve files under the supplied path were imported at `069c54a`. A tree diff of that commit against the source path was empty. No merge of old game code, save migration, voice generation or remote publication.

## Plan and ownership

“Integrated” means reachable in the driving loop. “Verified” always names a test or capture. A scripted fast run is evidence of a branch working, not evidence that a two-hour drive feels right.

| ID | Owner | Depends on | Files | Acceptance and evidence | Status |
|---|---|---|---|---|---|
| 01 | Lead | checkpoint | references | Read README and brief, inspected five boards and decoded 20 MP4 shots | Verified |
| 02 | QA | 01 | tools/narrative/bench* | Frozen Touring Jolt routes, stream budgets, production transfer and same-device cold/warm rendering | [Production run and route comparisons](performance.md) |
| 03 | Lead, director | 01 | src/narrative/flags.js, index.js, director.js, lines.js | Versioned isolated saves, flags off, cooldowns and real motion | Integrated. Verified by [director tests](director.md) and isolated saves. |
| 04 | Camera, lead | 03 | opening.js, sound.js, main.js, game-ui.js | One crank, actual sweep, skip every cue, replay without moving | Integrated. [Timeline and audio](opening.md) tested. [Eight shots, handoff and key](review.md) sampled in WebGPU. |
| 05 | Lead, geography | 03 | window.js, places.js | Left glass moves, sea arrives first, return silently, door unaffected | Integrated. Real window vertices, sticky motion, sound, close and restored door index tested. |
| 06 | Character | 01 | tools/narrative/characters, character.js | Reproduce Blender cabin fit and inspect in both views | [Blender and cabin tests](characters.md) passed. [Cast register](cast.json) checked. |
| 07 | Cabin, director | 03, 05, 06 | passenger.js, director.js | Pass, safe stop, abort, ride, watch, lose sight, exit, revisit | Integrated. [Five rig rehearsals](passenger.md) passed. [Matching views before and after](review.md) verified. Continuous 1.29 km Jolt simulation verified separately. |
| 08 | Lead, QA | 04–07 | tools/narrative | Compare captures with boards and rerun baseline | [Opening comparison](opening.md), [revised shots](review.md) and repeated Jolt drives reviewed. Hardware acceptance open. |
| 09 | Director, geography, character | 07 | lines.js, variants.js, people | Other four riders, reactive radio, persistent sites | Integrated. [Event catalogue and 73 caption-only cues](director.md), rig fits and local variants tested. |
| 10 | Lead, director | 05, 09 | ending.js, director.js | Evidence-gated decline, key and recovery at rest, credits, continued drive | Integrated. Parked blackout and E restart sampled. Accelerated branches and new-visit location tested. |
| 11 | Lead, QA | 08–10 | progress | Regressions, costs, missing recordings, open work | [Performance](performance.md) and [remaining production work](remaining.md). Software tests establish function. Device and audio sign-off open. |
| 12 | Voice and performance | 04, 07 | Twenty MP3s, gesture loading, jaw movement | Voiced introduction and first ride | [Casting, tests and remaining work](voices.md). |

## Review set

- [In-game captures, independent review and limits](review.md)
- [Playback and test instructions](#play-it-locally) and [captured states](evidence.json)
- [County and environmental changes](environment.md), [five actors](characters.md), [seat, doors and mirrors](passenger.md)
- [Event catalogue](director.md), [opening and sound](opening.md), [performance](performance.md)

## Acceptance summary

- Fresh browser play and Escape were checked against the private development build. The car's three coordinates matched exactly across the skip. The UI stayed in play, the first-visit flag was written and no rehearsal interface was exposed. A separate, uninstrumented QA link entered gameplay beside the waiting photographer at Greywater. Both checks used clean Chromium profiles on local software WebGPU and reported zero page errors. The first photographer link check preceded the last material revisions.
- 12 of 12 narrative checks passed again after the final pool edit. The legacy encounter suite passed all 26 checks. The standard quick suite completed with 212 of 212 passing. A separate reverse pass repeated 77 of those checks. Both revisions passed the same 37 driving and rendering contract checks. Suites overlap. The separate, pre-existing capacity assertion in `tests/streaming-pool.mjs` still fails as documented in [performance](performance.md).
- Repeated 15-route comparisons cover the real physics and road generation. The game loop, sound and rendered frames have separate checks. There is no target-device sign-off. The build including speech adds 36,032 gzip bytes over the initial baseline, including 896 bytes for voice playback. No actor file is fetched on the normal cold start measured here.
- Read the [visual review](review.md) and [open register](remaining.md). The opening and first ride have voices. The other 73 lines still need recordings. A complete multi-hour human drive, hardware frame pacing and the emotional interpretation of the final act remain open.

## Working branch and recovery

This work stays on `feat/west-reach-homecoming`. The local game already contained `7027de3` on top of the verified GitHub branch tip `5261321b4617ed75d987896477cca15bfe975802`. The private incremental Git bundle includes the local tunnel commit, the pinned documentation import and this integration. It requires a checkout containing that GitHub base. The separate `fix/elsewhere-scenery-pass-de77770` line diverged at `f9e1944` and changes handling, streaming and sound independently. This build keeps the West Reach versions. No branches were overwritten.

To inspect a saved bundle alongside a clone containing the base, use a new worktree.

```sh
git bundle verify /path/to/elsewhere.bundle
git fetch /path/to/elsewhere.bundle refs/heads/feat/west-reach-homecoming
git worktree add --detach ../elsewhere-recollection FETCH_HEAD
```

## Integration contract v1

Only main owns controls, camera rig, pause, physics, weather and ignition. Active gameplay samples one frame with `dt` in seconds, signed `speed` in m/s, `position` in metres, `heading` in radians (forward is −sin, −cos), mode, input, contact, hazards and weather. Places supplies nearby authored context. The director schedules a single speaker sequence and delegates to at most one physical passenger. Neither may set camera, vehicle pose or controls. Sound accepts cue metadata. Missing recordings use timed captions. Opening runs only after scene readiness and unlock. Driver state belongs to a separate save namespace. Reference art, Blender sources and test harnesses live outside public assets.

## Audit

- The old patrol used film plates and a separate fixed starting pose. Do not mix those shots or dispatch calls into this experience. The cockpit already contains real wipers, weather glass, keys, gauges and three mirrors. The front door owns faces 70–73 in the sedan glazing. The existing instant camera sits on the passenger seat and must be stowed.
- Touring Jolt has a fixed 60 Hz step, suspension load support and a recovery transition. Preserve those systems. Stream the passenger away from view. Never borrow the old West Reach control lock or a forced camera cue.
- A01–A08 at 24 fps run 32 seconds. The silent reference holds on the bend, cuts to the key at 24 seconds and returns for the sweep. B01–B12 run 104 seconds. Its 24 seconds on the open road and matched B09/B12 compositions inform behaviour, never a compulsory camera move.
- Baseline, candidate deltas, per-feature evidence and remaining work are tracked alongside this file. No production-quality or hardware performance claims until measured.

## Play it locally

Use the linked game's installed dependencies, or a normal project install in a clean checkout. Run `npm run dev` and open the local address in a WebGPU-capable browser. Use headphones if possible. Choose Drive. The first possible passenger follows at least six active minutes of ordinary driving. There is no story panel, score or compulsory route.

On a first visit the camera opens on the actual car on the Greywater approach. Escape, the Skip button or gamepad A/Start skips the recollection. Settings can replay it while stopped between encounters. The stored view, key state and current visit are restored after replay. Look around with the existing drag control. Press C to change view. Press V for wipers. A steady, safe stop to the left near a waiting figure offers a seat. Driving on is always an option. At the last blackout turn the key with E, gamepad A/Start or the touch hint.

### Rehearsals

Use these query strings on the development server. They isolate the narrative save. They do not disable the existing game’s normal odometer, photo or preference saves. Select Drive to unlock sound.

| Query | Check |
|---|---|
| `?qa=1&opening=1&view=chase` | Rehearse the whole recollection with a chase handoff |
| `?qa=1&story=window` | Drive straight along the approach. Look at the front passenger glass. |
| `?qa=1&story=photographer` | Approach the left pull-off. Continue past, or stop beside him. |
| `?qa=1&story=photographer&stop=1` | Begin stopped beside him. Wait for entry, then drive. |
| `?qa=1&story=fisherman` | Other values include `teacher`, `reluctant` and `hitchhiker`. Each supports `stop=1`. |
| `?qa=1&story=disconnect` | Stay parked, wait, then turn the key. |
| `?qa=1&story=final` | Drive over the crest to test the silent window and credit timing. |
| `?narrative=0` | All new systems off. Original game and explicitly addressed encounter labs remain available. |

The other switches are `intro=0`, `passenger=0`, `radio=0`, `variants=0`, `memory=0` and `ending=0`. A disabled channel may remove evidence needed to make progress. Ordinary driving remains available. Private story state lives in `elsewhere.main-session.v1`. The opening flag is `elsewhere.recollection.v1`. The first return road is recorded once in `elsewhere.remembered-road.v1`. QA bypasses the return and uses the `.qa` suffix on the other two.

Run `npm run test:narrative`, `node tests/narrative-passenger.mjs --all`, `node tools/narrative/characters/check.mjs` and `node tools/run-checks.mjs encounter`. The [recording manifest](../../../src/narrative/lines.js) remains the source of truth for duration, file, speaker, text, direction and recording status.
