# Director and recording catalogue

Owner is the narrative and state agent. Tasks 03, 05, 07, 09 and 10 depend on checkpoint 01, the v1 frame, the authored county, the physical passenger adapter and host audio and ending controls. The scheduler and save paths are implemented. Verification here covers Node simulation and sampled county routes. The [implementation log](README.md) tracks integration, pictures, controls and release readiness separately.

| File | Responsibility |
|---|---|
| [director.js](../../../src/narrative/director.js) | Driving evidence, timing, phrase saves, role selection, variant state and ending transitions |
| [lines.js](../../../src/narrative/lines.js) | Recording manifest with exact words, speaker, take ID, acting direction, seconds, file and clearance switch |
| [narrative-director.mjs](../../../tests/narrative-director.mjs) | Deterministic director tests with stub sound and passenger adapters |
| [narrative-approach.mjs](../../../tests/narrative-approach.mjs) | Continuous chart sampling from the opening road into Greywater |

## Take status

The [first 20 recordings](voices.md) cover the opening and photographer exchange. The other 73 lines display timed captions and make no voice requests. The dialogue comes from the supplied brief and timing studies. For a new take, document its provenance, master the corresponding MP3 under `public/audio/narrative/`, check the timing and mark that individual entry recorded in `lines.js`. Include the new checksum in the asset test. The manifest exposes the file path without a public prefix. A01–A11 are spoken take IDs across the eight opening picture beats.

## Event catalogue

| Takes | Eligibility and consequence |
|---|---|
| A01–A11 | Opening host uses the exact supplied subtitle intervals. The driving clock is held. |
| W01–W02 | A moving approach with hidden water. If inland, the recording can play from 14 minutes and the glass waits for suitable geography. A physical opening stores road, direction, approach, sound and one position. |
| B03, B05, B07, B08a–b, B09a–b, B10–B11 | First offered rider. B03 requires an actual approach at the door. B05 follows seating. B07 waits 25.65 seconds of settled driving after B05. The seat remains occupied after B11 until the passenger adapter reports an exit. A completed ride remembers the turnout. |
| F01–F07 | A reservoir lift can follow the first offer. Missing-house lines require the correct approach and pass. The empty lot stays empty until the car leaves. F05 follows a minute of driving. F06–F07 need a second lift after reversal and a pass by the restored house. |
| T01–T06 | Residential shelter from 25 minutes. The register repeats after a 12-second pause. |
| P01–P08 | A forest ride after an inconsistency and 35 minutes. A 62-second driving silence follows the driver's assent. The passenger stays longer afterwards. |
| H01–H13 | Eligible after a live response and 70 minutes. H13 follows 43 seconds of driving after the last question. |
| R01–R02 | An early quiet drive, then a gentle road or parked view. Radio can yield additional time to the first coastal turnout. |
| R03–R04 | Ordinary driving near a community. The last sighting is recalled later, only after R03. |
| R05 | After familiarity and 50 minutes. Moving, slowing and subsequent acceleration are distinct live conditions. A steady drive leaves unmatched lines unheard. A later real deceleration can reopen the unanswered fragment. |
| R06–R07 | After observation and 80 minutes. An unfamiliar newly driven road can prompt R06. A new road, reverse traversal or repeated personal route can prompt R07. |
| R08 | A voluntary stop of at least 13 seconds. At the answer, sample the actual view for water, mountains or uncertainty. Movement interrupts this exchange. |
| C01 and silent sites | Revisit the cinema to hear the bakery memory. Leave before the building changes. A later screen-facing visit, the baths, house and dome can activate separate local variants. |
| D01–D05 | After relationship, credible observation, independent behaviour and attachment, from 90 minutes. Decline spans 15–25 active minutes. The host waits for a safe stop before darkness. |
| No recorded ending line | The ignition turn reverses the decline. The preferred earlier coastal approach gets the first opportunity, then any suitable hidden coast. After 24 active seconds of quiet the host can show credits. Continued driving remains available. |

## Timing and persistence

- One sequence and one actor can be active. The first offer gate opens at six active minutes. A visible offer uses a repeatable 8–20 minute cooldown, with at least four quiet minutes between major events. A failed load does not use an offer. The early window takes priority over the first broadcast.
- The director receives signed metres per second and elapsed seconds. It polls eligibility at most five times per second and samples memories roughly once a second. A sharp bend defers new lines. Menus, blur, collisions and recovery suspend the sequence. Resumption starts at the unfinished phrase. A stationary observation admits up to 36 seconds. In ordinary play, rolling with no input for more than 45 seconds stops adding time.
- The separate key is `elsewhere.main-session.v1`. QA uses the `.qa` suffix. Saves commit at phrase boundaries and transitions, and roughly every 20 active seconds. The host saves on page exit. A missing or inaccessible store keeps the current visit playable. Existing survey, photo, intro and route keys are untouched.
- Up to 32 road summaries record visits, stops, representative weather, viewpoint, unfamiliarity, changes and rider traces. Each has one representative pose. Stops, changes, riders and repeated visits influence the selected place. There is no continuous position or video log. Storage costs remain bounded. A suspended feature cannot erase its in-flight save.
- The director signals the window, disconnection, restart with a remembered place, and credits. The host owns actual weather, glass, ignition, cameras, passenger visibility, world objects and control. A watched fallback needs the actor's safe exit, even when the dialogue has finished.

## Reproduction and evidence

Run from the repository root with Node 24.

```sh
node tests/narrative-director.mjs
node tests/narrative-approach.mjs
```

Both passed. The first checks the supplied opening and photographer subtitle files, interrupted and completed rides, ignored offers, watched exits, all five scripts, radio conditions, inland and repeated-road routes, alternate evidence, a four-hour drive that does not earn an ending, restart and reload, one-time credits, flags, corrupt or unavailable storage and 200 road visits within the cache limit. The full simulated arcs use normal event eligibility. Individual branches also use isolated QA overrides.

The second check samples the actual county chart from westbound `coast-feeder-88` station 776, via the curved connector and along Greywater. The first bay was still inside the quiet interval. West Point was the first eligible offer on these runs.

| Speed in m/s | Window onset in s | Hidden interval remaining in s | Offer in s | Bay ahead in m |
|---:|---:|---:|---:|---:|
| 12 | 506.5 | 18.3 | 1033.1 | 428.6 |
| 18 | 341.2 | 8.8 | 688.9 | 426.4 |
| 23 | 269.3 | 4.7 | 539.1 | 426.4 |

These are station samples. The hidden interval ends at the authored chart boundary. Actual visibility, controls, stopping, glass, the sound mix, gesture quality and frame pacing need separate in-game review. Two-hour player comprehension and the feel of the cooldowns remain playtest questions.

For a development server with `?qa=1`, the host exposes `window.__everwild.narrative`. Use `inspect()` for state and the current eligibility decision, `sites()` for surveyed sites and `context()` for live actor and sound status. `force('photographer', site)` prepares an offer. `pickup('teacher', site)` previews a seated ride. `preview('B03')`, `variant('house', true)`, `force('R05')`, `force('decline')`, `force('disconnect')`, `force('reversal')`, `force('final')` and `force('credits')` exercise specific branches. `advance(seconds)` moves eligibility and silent gaps forward. Driving and live-response checks still apply. `reset()` clears the isolated director visit.

## Cost

No new dependencies, media requests, render passes or geometry belong to these two modules. Combined unbundled source was 38,820 bytes, or 12,427 bytes through gzip level 6. A simple Node 24 loop over 432,000 updates with synthetic 14 m/s movement, a road change every 20 seconds, in-memory storage and no drawing, audio or actor averaged below 0.001 ms per update in three runs. The last serialized save was 8,555 bytes. See the [independent benchmark](performance.md) for the more complete comparison.
