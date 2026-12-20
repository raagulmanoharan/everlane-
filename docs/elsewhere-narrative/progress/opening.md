# 04 · The opening and shared sound

> [Current opening and listening review](trial/README.md) · 1db288e. The notes below document the earlier production pass.

**Owner** Camera and audio, with the lead owning the entry gesture, menu, input, camera selection, simulation, vehicle and save lifecycle. Depends on 03 and the existing car, ignition, glass and weather systems. The director owns the shared [recording manifest](../../../src/narrative/lines.js). No new packages.

**Status** Implemented and exercised in Node with the actual sedan geometry, steering rig and wiper drive. Reviewed all eight shots and the stationary handoff in stepped WebGPU captures. Hardware listening and continuous playback checks remain open. The timings and frame references came from the supplied [silent study](../Elsewhere-Opening.mp4), [caption file](../Opening.ass) and [boards 1](../boards/board-01.jpg) and [2](../boards/board-02.jpg). None of those media enter the game.

## Acceptance and decisions

- A01–A02 start from black. The incoming light belongs to the moving beads on the real wet pane. One distinct drop at 7.04 s leads the existing cabin rain mix. A temporary veil inside the glass shader suppresses transmitted detail, preserving the normal droplet field, highlights and refraction. It needs no extra pass, captured image or geometry.
- A03–A05 resolve the radio, wheel, then the bonnet through the lower part of the windscreen. The locked view is relative to the seated driver's eye and car rotation. The near band and fog lift at different times. Until A05 a 2.56 m camera far plane keeps the outdoor depth from leaking into the mist through post-processing, and mirrors use their existing plain surface. A05 and any earlier skip restore the full projection and mirrors. The camera stays on that bend until the ignition insert.
- A06 frames the actual ignition barrel **inboard** of the right-hand-drive column, on the opposite side of the wheel from the illustrative board. The lead retains the existing rotating key, suspended ring, instrument power, RPM and vibrating engine mounts. The left hand anticipates the key from 23.75 s, grips at 24.31 s and releases by 26.09 s. The timeline requests the existing starter once at 24.35 s. Finishing or skipping settles that same ignition, releases the hand and stops a pending decode. The camera has no vibration.
- A07 queues one stroke with the real wiper switch at 26.5 s. The original crank drives both blades, writes the swept mask and cues the return sound on reversal. Changing modes mid-stroke lets the mechanism finish the return. The original wiper setting is restored at 29 s or immediately on skip.
- A08 uses the player's cockpit or collision-tested chase view. The cockpit eases back to the normal pitch and lens. The title follows the study from 29.10 to 31.95 s. No extra camera or vehicle state is saved. The controller, keyboard and touch use the same skip path. The host owns first-run persistence, stationary handoff and replaying from the current parked visit.
- Blur and hidden-tab events hold the opening and its Web Audio and ignition clocks. Returning drops the first stale animation delta. A dry replay adds temporary wet glass and rain sound without changing the weather simulation or depositing water on the road.

## Audio and provenance

[Opening](../../../src/narrative/opening.js), [presentation](../../../src/narrative/cinema.css), [shared mixer](../../../src/narrative/sound.js), [macro rain](../../../src/narrative/rain.js) and [foley source](../../../src/narrative/foley.js) are original work for the project. The small integration changes are in [driving audio](../../../src/drive-audio.js), [ignition](../../../src/ignition.js), [glazing](../../../src/glass.js) and [the glass shader](../../../src/render/glass-nodes.js). The sedan, fitted Rocketbox driver and starter recording retain their existing [asset credits](../../../ASSET-CREDITS.md).

The [recording manifest](../../../src/narrative/lines.js) now maps 20 of the 93 cues to local MP3s. These are the 11 opening lines and all nine photographer exchange lines including the driver's reply. The remaining 73 cues display exact timed captions with no voice requests. Each entry carries speaker, ID, text, direction, duration and file. To add another local MP3, document its provenance, put it under `public/audio/narrative/` with the case-sensitive cue ID and add that ID to `recordings`. Missing files or decode failures retain the timed caption.

The [host](../../../src/main.js) primes A01 after audio unlock inside the existing 1.8 s readiness deadline. The mixer keeps only the current phrase and one upcoming take. The [director](../../../src/narrative/director.js) requests B03 on the physical approach to the glass and B05 on entry. Passing a waiting stranger incurs no dialogue download. Each playing line prepares its successor. Muted and locked audio bypass voice requests. A stalled phrase seeks to the current time, and a skip cancels pending transfers and disconnects sources. A decode already in progress cannot be interrupted by Web Audio, so abandoned results are discarded.

The [passenger](../../../src/narrative/passenger-encounter.js) follows the photographer's audio clock. The mixer calculates RMS over 30 ms blocks of the decoded mono take, subtracts a 0.007 noise floor, divides by 0.17, clamps to 0–1 and raises to the power 0.6. It interpolates at the block centres. The existing jaw smoothing follows this level through pauses. This approximates syllable strength. It does not model individual speech sounds. Silent fallback lines retain their earlier animation.

The mono cloth, seat, wet soles, hinge, door, belt catches, camera shutter, regulator, key, breath, glass drop, wiper strokes and interference are original procedural effects. They combine filtered friction and short damped contacts. The room, wind, receiver and sea reuse the existing noise buffer. The real rain processor opens towards the front left independently of the door, and the radio band widens as the dome signal improves. Separate dialogue, narrative radio and effects gains feed the existing master and limiter. Original effects still need listening and mix review on playback hardware.

## Evidence

Run from the game directory.

```sh
node tests/narrative-opening.mjs
node tests/narrative-sound.mjs
node tests/narrative-director.mjs
node tests/narrative-trip.mjs
node tests/narrative-passenger.mjs --all
node tests/wipers.mjs
node tests/weather-glass-lifecycle.mjs
node tests/patrol-audio.mjs
node tests/engine-mounts.mjs
node tests/caretaker-cabin.mjs
node --expose-gc tools/narrative/bench-director.mjs cinema-review
```

- Seven opening tests pass. They sample all 768 reference frames, compare every supplied phrase and timing, exercise a muted full run in both views, skip at every cut and line plus mid-crank and mid-sweep, repeat from the same visit and hold both clocks under blur and visibility changes. Tests cover priming, normal cue onset, seeking over a stall, mirror mode restoration and the left-hand grip signal, including release on skip. The real glass drive completes one stroke and clears samples. Ray tests against the actual GLBs and seated driver at rest check the macro, radio, key, spare keys and tachometer. They stub embedded images, so these checks establish geometry alone.
- Ten sound tests pass. Coverage includes muted and absent takes, priming and eviction, starting at sample zero, cancelling the current and next decode across replay, following the audio clock through syllables and pauses, visibility settings, the signal filter, window and decline gains, source teardown and generated samples. The Web Audio graph uses a test double. Decodes which finish during an intentional hold queue on the frozen clock. The director, continuous Jolt trip, five passenger rigs and five existing companion checks above also pass.
- The 15 lazy mono effects total **927,368 bytes** if every effect has played, with an individual maximum sample magnitude of 0.183 before mixing. Up to six simultaneous contacts, one playing line and reusable noise loops share the current context. At 48 kHz mono Float32, the longest adjacent pair of declared durations requires 892,800 bytes of decoded audio for the opening or 2,131,200 for the ride, excluding the browser's decoder and cache. The 20 phrases total 49.47 seconds. The voice integration adds about 0.8 KB in a per-file esbuild minify and gzip comparison over the six changed JavaScript files. This source-size estimate excludes the audio assets. Integrated transfer, GPU timing and render deltas belong to 02 and 08.
- The shared CPU probe initially measured a 60 ms outlier while synthesising the first breath. Separate friction and resonance loops and a branchless pressure envelope produced exactly the same 15 Float32 sample arrays in manifest order. Concatenated SHA-256 was `5ae41c6fe71cca13eaa591dd6c731922eb84e00431cc6800663e33864e22e430` on Node 24.22.3. The repeat probe in `artifacts/narrative/bench/cinema-before/director.json` measured 11.58 / 9.63 / 7.85 ms for the breath. `cinema-after/director.json` measured 12.58 / 0.81 / 0.56 ms. The repeat allocations improved, while cold cost varied and still requires a device trace. Real playback generates each effect once.

### Capture review

With the project's Playwright environment and Chromium available, run `WIDTH=768 RUN=opening-review node tools/narrative/capture.cjs intro` for the nine stepped frames and their JSON reports. The harness starts a local development server with a temporary sampling hook and a chase-view preference. Review files go to `artifacts/narrative/opening-review/`.

The lead's first readable WebGPU captures in `artifacts/narrative/take2/` used the actual game, a stepped timeline and a 768 × 432 review canvas. `rain.jpg` exposed residual tree silhouettes from the post-processing depth behind the transparent pane. `bonnet.jpg` also showed paint on the adjacent lane and a clear rear mirror. The early insert now limits the camera frustum to the car, keeps the mirrors on their plain surface and restricts the first reveal to the approximate width of the bonnet. A local macro field adds finer beads and moving drainage channels only through A02. In `key.jpg` the forearm dominated the centre and the QA sample ran ahead of the real starter. The camera now looks across the barrel to the tachometer from the left and the harness waits for the actual ignition. The driver's eye stays fixed, with a slightly lower pitch in A04, A05 and A07 for more of the wheel.

The second set in `artifacts/narrative/take3/` shows black at 1.1 s, unreadable scenery at 7.9 s, the unlit radio at 11.4 s and the bonnet alone at 15.15 s. The bend and wiper frames retain the same rail and wheel. At 25.9 s the key and one gauge are clear and the starter clock has reached 1.535 s. At 26.93 s the blade has travelled 0.898 radians and left a visible cleared path. All nine samples through the 32 s chase handoff report identical parked coordinates, zero speed and no captured errors.

The four long dark trails in that rain sample looked like fractures. Two descending beads now leave short, broken traces of 44 and 57 mm with a soft side glint on the glass. The [integrated review](review.md) covers the revised rain and hand motion. Continuous real-time playback, device input, background-resume audio quality and perceptual testing remain pending.
