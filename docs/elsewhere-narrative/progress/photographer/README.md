# West Reach road and photographer check

Preview only. The current chapter statuses are in [the register](../remaining.md).

## A voluntary pickup at The Narrows

At game revision `e57879a` the photographer is the one exception to the original uninterrupted boarding direction. Drive past and the player keeps full control. Choose to stop on his side within 7.7 m for two seconds, with the car settled and the door clear. The scene starts only when the existing passenger system accepts the stop. He asks “Wouldn’t mind a lift, if you’re heading that way.” The camera follows the real walk, question, door and buckle. The HUD steps out of the way and the brakes hold the car while Jolt continues to carry the passenger's weight. The previous camera and driving controls return on the ride phase. Escape still pauses. No saved progression is required on the dedicated preview.

| Earlier chase view | A second appeal as the car slows |
|---|---|
| [![Before](Narrows-approach.jpg)](Narrows-approach.jpg) | [![Wet enamel and raised hand](hail.jpg)](hail.jpg) |

| 22.7 s · Walk | 27.7 s · Request |
|---|---|
| [![The approach](approach.jpg)](approach.jpg) | [![At the window](request.jpg)](request.jpg) |
| 32 s · Boarding | 36.6 s · Buckle |
| [![Open door](door.jpg)](door.jpg) | [![Belt](buckle.jpg)](buckle.jpg) |

[![The previous driving view at 38.5 s](return.jpg)](return.jpg)

These are local 1024 × 576 Chromium WebGPU stills from an instrumented game build. The scripted Jolt driver sampled the route at 60 Hz, preloaded the surroundings and warmed the reflection faces at the photographed stations. The host chose the shots automatically. The captures preceded final shoulder amplitude, control helper and projection tracking adjustments. They establish framing, with no claim about continuous motion, natural human driving or real GPU speed.

[![Free Drive on the forest circuit](canopy.jpg)](canopy.jpg)

The dry Free Drive sample shows the canopy reflected in the rear glazing and boot at an oblique angle. Straight from behind, the rear glass reads much darker under dense cover. Check visibility in motion before increasing reflectivity across all weather. The renderer reported zero refraction copies for the dry panes and no new probe faces on switching to the cockpit.

### Preview and reproduction

West Reach deployment `dpl_GKPpGKz8j9AvoSFSCh16jqQuzGh7` runs `e57879a`. A new Chromium profile on the protected branch alias returned HTTP 200 for the game and the photographer. It entered the rainy drive at The Narrows in third person. Holding W advanced the car 0.32 m between samples. No journey save keys appeared in local storage. The six pickup frames above were sampled locally. The production deployment remained `dpl_8TSeENG8g7DjpxqqNDzHiyzNDWfY`.

```sh
node tools/run-checks.mjs narrative
node tools/run-checks.mjs exploration
node tests/narrative-trip.mjs --preview
node tests/narrative-trip.mjs --preview --pass
node tests/coachwork.mjs
node tests/weather-glass-lifecycle.mjs
```

### What was checked

- `tests/narrative-trip.mjs --preview` follows the 150 m approach. The stop is voluntary. Walk at 20.90 s, window request at 25.23 s, entry at 29.55 s, control at 37.72 s. With simulated accelerator, steering and horn inputs during the cut, brakes held at a marker about 1 m before the stop station. All four angles appeared once in order. His weight reached 71 kg and the simulation drove on to an unseen exit. The sound harness verifies cue timing. It does not rate the voice performance.
- `--preview --pass` left the camera untouched with no speech or load. The longer default run covered 1,293.1 m with no collisions or recovery. The focused cut test also checks interruption, same-view restoration and other riders. Review actual phone handover, accessibility and long visits at the remaining bays.
- The repeated appeal requires another 14 m of approach, a delay longer than the previous gesture and a moving car. The performer draws up his shoulders, shifts his weight and shivers in short bursts, tapering to rest over the first minute. The prop-fitted right shoulder moved 9 mm through six peaks during the first 1.7 s seated. The real rig test checked door, roof and belt clearances. Motion still needs a real-time review.
- The lacquer uses the sedan's atlas, wear field, dents and wet normal. The exterior windows and body sample one car-height 96 × 96 × 6 half-float sky and canopy capture. The canopy uses the existing forest buffers. This excludes local buildings, passing traffic, people, asphalt and the car itself. The [Strada renderer and motor](https://github.com/Leonxlnx/Strada/tree/49c6e860c5370dbeac152e8b1a59f57cb88c219a/src) informed the staggered cube capture and local box projection. [MIT notice](../../../../public/assets/STRADA-LICENSE.txt).
- One face at most per submitted frame, no updates in the cockpit or under cover. The first six warm the probe. Normal and reduced rates wait at least 36 and 105 ms respectively after warmup. A stationary sweep can wait three seconds. The colour storage is 432 KiB before depth and backend overhead. Check seam visibility and real hardware pacing when moving fast between canopy and open sky.
- Matched `tools/narrative/bench-build.mjs` builds of `223fe66` and `e57879a` using Vite 7.3.7 and gzip level 6 measured 1,069,173 → 1,070,995 bytes for desktop startup code and 1,302,345 → 1,304,843 bytes for all JS chunks. Both exclude the reviews from runtime. Same assets. The scripted actor-only Node test under shared CPU load measured 0.161 ms median and 0.217 ms p95 with a 22.929 ms maximum. GPU frame times are unverified.

## Earlier coastal checks

Game revision `75e5ca4`, compared with `ec82d84`.

### Finding the photographer

A normal Elsewhere journey allows a first lift after six active minutes and preserves four quiet minutes after the passenger window. He needs a safe, forward-facing left turnout. The first two bays were already behind a driver by the time the quiet interval elapsed. At 43 km/h this could leave the driver waiting over 17 minutes, even without a stop. A link with `route=greywater` selects Free Drive, which intentionally has no encounters. There is no personal driving log from the reported session.

The four new locations use the existing turnout system on both sides of the coastal junction. Their eligibility is limited to the photographer. The following times are measured from the opening road at a constant speed, rounded to the nearest second. “Offer” means the director requests the character, about 426–429 m ahead, before he is close enough to wave. These are scripted samples of the actual station chart and director. Turns, collisions, missed lifts, stops and download time affect a real drive.

| Speed | Passenger window | Toward West Point, before → after | Toward Afterglow, before → after |
|---|---|---|---|
| 43 km/h | 8m 27s | 17m 13s → 12m 30s at Black Rock | 16m 32s → 12m 37s at Tideline |
| 65 km/h | 5m 41s | 11m 29s → 10m 04s at North Inlet | 11m 01s → 9m 54s at Ebb |
| 83 km/h | 4m 29s | 8m 59s → 8m 59s at West Point | 8m 38s → 8m 38s at Afterglow |

For a short test on the preview use `?mode=elsewhere&preview=photographer&entry=drive&weather=rain&view=chase`. This starts at The Narrows 150 m before his bay with a temporary journey held in memory. Press the brake and stop beside him on the left, then wait through his request and entry. Keep driving to pass instead. Switch with C to see him from the cockpit. Use `?mode=elsewhere&entry=drive` for ordinary story progression. No access credentials are stored in the repository.

### Preview check

West Reach deployment `dpl_9q1DEh4SGFnYjDiKV3a2Qi1f53Gx` ran game revision `75e5ca4`. Two fresh Chromium profiles reached Elsewhere mode on the existing branch alias. The normal link showed the opening, accepted Escape and did not fetch the photographer at startup. The rehearsal fetched the model with HTTP 200, started in the chase view on Peninsula Sound and moved with W held. No journey or Elsewhere save keys appeared in that profile. Neither launch reported a failed request. The complete ride and pass below were simulated locally, separate from these live launch checks.

[![Live starting view](Narrows-live.jpg)](Narrows-live.jpg)

### Driving and images

| [Approach](Narrows-approach.jpg) | [At the window](Narrows-window.jpg) | [In the car](Narrows-ride.jpg) |
|---|---|---|
| ![Left verge](Narrows-approach.jpg) | ![Request for a lift](Narrows-window.jpg) | ![Passenger holding his camera](Narrows-ride.jpg) |

Local WebGPU game captures at 1024 × 576 using a temporary instrumented build, a test driver and stepped simulation. The camera turns toward the glass for inspection. These captures precede the additional tall-plant fitting pass. They do not measure frame rate or continuous animation quality. The water shows horizontal bands in the first view.

The separate continuous Touring Jolt regression drove 953.1 m over 128.18 simulated seconds with the real GLBs, wheel contacts, driver, passenger and camera. It used cue receipts and mirror updates in place of audio playback and mirror rendering. Approach began at 20.90 s, the question at 25.23 s, boarding at 29.55 s and riding at 37.72 s. All nine speech cues fired. The passenger departed at 125.17 s after 2.17 s out of view. No collisions, flights, recoveries or emergency collision builds. A second drive stayed in lane and passed him. No speech or boarding followed and a fresh offer remained possible after the normal cooldown.

### Checking the verges

Previously the planting test could accept a grass root on soil even when the outer blades reached across asphalt. Planting now accounts for the entire clump, the terrain slope and a wind allowance. The cached pavement index includes junction fans, bay aprons and vertical separation around decks. Separate fern, grass and shrub batches also fit to the available space. The cemetery still deliberately reclaims its gravel verge.

| Sample | Tiles | Base clumps | Within 8 m | Still overlaps | Potential overlaps allowing for motion |
|---|---:|---:|---:|---:|---:|
| Original nine, before | 9 | 12,901 | 2,774 | 136 | 957 |
| Same nine, after | 9 | 12,901 | 2,774 | 0 | 0 |
| Story approaches and extra bays | 502 | 676,779 | 126,331 | 0 | 0 |
| Free Drive approaches and extra sites | 476 | 641,904 | 118,348 | 0 | 0 |
| Separate road-class sample | 439 | 534,790 | 133,609 | 0 | 0 |

These sets overlap. The approach sample selects 64 m tiles along 6.306 km of opening road and 13.013 km of Greywater links plus extra junctions, bridges and turnout sites. The road-class sample includes 855 distinct nearest road IDs. The still test projects mesh vertices onto the nearest pavement polygon, including transparent ribbon corners. The motion check is a conservative geometric bound. Neither is an observed pixel count. The taller planting pass tested 75,101 grass and fern candidates on the story sample. 1,826 had enough reach to cross a paved edge before fitting, zero remained after fitting. Shrubs use the same fitting function but were excluded from this count. The 14-tile regression includes reproducers at a junction, a tapered bay, two slopes and a flyover.

The two-way 1,002 m Greywater driving test had no recoveries or flights. A physics drive does not render vegetation, and the entire county has not been checked visually. Authored lanes, street plantings, shrubs, moving LODs and actual GPU timings remain review work. No renderer, driving physics, encounter cooldowns or road graph were replaced.

### Cost and reproduction

Vite game builds, total individual gzip sizes for all emitted JavaScript chunks including lazy paths, went from 1,233,136 to 1,233,962 bytes (+826). The existing photographer file is 1,842,532 bytes. Only the review drive requests it at startup for this encounter. Normal play keeps on-demand loading. Fitting runs when building a tile, with no per-frame planting checks. Hardware frame time and long sessions remain open.

```sh
node tests/narrative-approach.mjs
node tests/narrative-trip.mjs --preview
node tests/narrative-trip.mjs --pass
node tests/coast-verge.mjs
node tests/coast-verge.mjs --baseline --diagnose
node tests/coast-verge.mjs --corridor --approaches --tall
node tests/coast-verge.mjs --corridor --approaches --free
node tests/coast-verge.mjs --county
node tests/greywater-driving.mjs
node tools/run-checks.mjs narrative
node tools/run-checks.mjs exploration
python3 tools/narrative/tracker.py
```
