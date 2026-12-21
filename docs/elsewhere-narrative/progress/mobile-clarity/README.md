# West Reach · The first 45 seconds

Game revision `3359571` on `feat/west-reach-homecoming`. The phone runs here use Playwright on Linux. A device profile reproduces viewport, input and browser behaviour. It cannot verify a physical phone's speaker, GPU, temperature or memory ceiling.

## Reproduce the encounter

Choose Elsewhere and follow the opening road for 45 seconds of driving. The optional `?preview=opening` link uses a temporary journey so a completed pickup, previous refusal or Free Drive preference cannot hide this test. It leaves your real save alone.

The amber mark points to the photographer. Slow down and stop beside him on the left for about two seconds. Passing him leaves the road open. An existing navigation route takes priority over the hint. The hint fades near him, has no label or distance, and writes no discovery or route. Free Drive has no invitation.

![Amber bearing in the driving minimap](hint.png)

The old director waited six minutes before looking for a suitable bay. The first six surveyed drives actually found one after 8m38s to 12m37s. The new director counts active driving above 0.9 m/s, excludes pauses, air time and unsafe intervals, and stages one existing mobile model (1,336,008 bytes) after 30 seconds on an eligible approach. The first invitation can precede the coastal memory. It cannot interrupt an active sequence. A delayed download or driving beyond a safe approach can postpone the sighting. Older unserved journeys get driving credit from saved time and distance. A refusal or completed ride keeps its usual consequences.

- [Boarding](board.txt) used continuous Jolt simulation, a fresh director and the phone model. The bearing appeared after 45.00 seconds of motion, the waiting phase started 45.37 seconds after throttle, the ride began at 90.78 seconds and the drive ended at 1,489.3 m. Nine speech cues, zero recoveries. [Passing](pass.txt) caused no boarding and no speech. These checks exercise the simulation without a rendered camera.
- Thirty-four additional shoulder sites bring the total to 60. [The approach test](../../../../tests/narrative-approach.mjs) checks 3,964 station, direction and speed combinations around Headland Approach and six onward journeys. It checks eligibility and braking clearance. A driver still needs to judge sight lines and animation in motion.
- [An isolated 1,050 m touch drive](touch-km.json) detected a waiting photographer and 369 amber pixels 46.006 s after throttle at 62.1 km/h. No ground misses, script errors or recoveries. Tracked graphics rose to 177.7 MB during the encounter and dropped to 145.7 MB near 914 m. [A contended repeat](contended-km.json) sharing the machine with other browsers took 55.816 s to show the same combination. The timer measures active motion, excludes long stalls, and does not guarantee that a model will be visible at a particular wall-clock instant. Both used the shipping game with 3D draws suppressed.

## Graphics and maps

| Previous phone profile | Restored phone profile |
|---|---|
| ![Earlier coast](../mobile-pacing/webkit-drive.jpg) | ![West Reach coast](full-opening-drive.jpg) |
| ![Earlier map](map-before.png) | ![Updated map](map-after.png) |

The two driving frames are near 50 km/h on the same departure in software WebKit, with different opening paths and weather timing. The map images are matching crops. The player marker and the road line are rendered separately from the deliberately soft terrain.

| Budget or measurement | Earlier | Updated |
|---|---:|---:|
| Phone scene at 844 × 390, normal launch | 748 × 346 | 1080 × 499 |
| Chart at 844 × 342, DPR 3 | 1688 × 684 | 2532 × 1026 |
| Graphics sampled during [80 m takeoff](takeoff.json) | [128.8 MB](../mobile-pacing/takeoff.json) | 141.5 MB |
| Retained JS after the same test | 90.3 MB | 91.9 MB |
| Road colour and normal maps | 512² | 768² |
| Rock and forest textures | 256² and 576 × 864 | 512² and 768 × 1152 |

The four higher texture levels add 344,942 encoded bytes when all four load. The 96 MiB V8 old-space stress run keeps the 140 MiB takeoff graphics check and 110 MiB retained JS check. These are separate measurements. Neither describes total browser memory. The no-raster runs exercise touch input, audio, scene construction, simulation and streaming without paying for 3D draw calls. Timing in these runs cannot establish phone FPS.

[Strada's published approach](https://github.com/Leonxlnx/Strada/blob/main/README.md#performance) uses selective texture reductions, adaptive shading, shadows and reflection budgets, and reconstruction across frames. Its touch Auto and Low render caps are 1.28 and 0.96 MP. Elsewhere's old iPhone path held the emergency profile on every launch. The new normal profile keeps its fixed WebGL buffer and bounded queue while shading a variable portion of that buffer under pressure. It uses a bounded detail correction in the existing antialiasing pass. Only a graphics interruption or explicit safe mode selects the recovery image. The phone profile has its own lower budget. There is no new temporal upscaler or claim of visual parity.

- [Full opening and drive](full-opening.json) reached 51.56 km/h in WebKit. All 13 voice files were requested. Map resume, [portrait](full-opening-portrait.jpg), browser toolbar changes and return to landscape kept the original allocation and visible scene. The first sharper build used 163.1 MB at the start. Keeping the smaller native tree ring at boot brought it to 141.5 MB. The final run peaked at 142.4 MB across the sampled frames. The extra 3D tree range can return after sustained headroom. Hardware still needs a long thermal run.
- [Forced graphics loss](retry.json) disposed audio, retained the last safe road position and resumed 9.63 m from the last sample at 0 km/h, then reached 9.98 km/h on touch. The first retry rolled at 2.24 km/h on the incline. The corrected run applies the parking brake during suspension settling and until accelerator or reverse input.
- [Map test](maps.txt) sampled the same scan line in front of the car 300 times per engine. Merging adjoining road strokes removed the former 148 bright/dim switches. Chromium and WebKit measured zero. Four rapid reopens produced zero blank frames and zero buffer size writes in each browser. A closed map releases its canvas after one second. A 2.7 MP limit bounds the active chart.

## Audio and device acceptance

The title and drive share a playback session while audible, where supported. Each valid gesture can resume suspended Web Audio even if a previous resume is unresolved. The voice bank retries the current line at the appropriate offset. On mobile, a new page for a fresh journey waits for a tap before starting voiced playback.

[Chromium](audio-chromium.json) and [WebKit](audio-webkit.json) each recorded nonzero output for all 13 opening and nine photographer clips at the master bus, silence on mute and successful recovery. The test isolates the mixer and simulates an unresolved first resume and the native audio session property where absent. It cannot establish iOS speaker routing, acting quality or audibility above the engine on hardware. Other unrecorded scenes still use captions.

[Phone checks](phone-suite.json) passed 31/31, [story](story-checks.json) 17/17, [exploration](v3-checks.json) 12/12 and [mobile entry](entry.json) 16/16. These suites ran during integration. After the final boot and recovery changes the tier test, graphics recovery, takeoff, phone entry, both chart tests and the rendered WebKit drive were repeated. Keep PERF01, PERF09, RIDE01, VO02, VO11 and QA04 open for hardware and human review. Check a cold start, sound with the ringer muted, a call or lock interruption, refusal and boarding, a ten-minute drive, heat and memory pressure.

## Reproduction

Build with `npm run build:game` and set `GAME_DIST` to its output. Use the installed Playwright browsers and set `WEBKIT_BIN` for the WebKit checks. Leave it unset for the Chromium map check.

```sh
node tools/run-checks.mjs phone
node tools/run-checks.mjs narrative
node tools/run-checks.mjs exploration
node tests/narrative-trip.mjs --headland
node tests/narrative-trip.mjs --headland --pass
node tests/phone-audio.mjs
node tests/phone-maps.mjs
node tests/phone-road-run.cjs --encounter --drive-only
node tests/phone-road-run.cjs --retry
TEST_OLD_SPACE_MIB=96 node tests/phone-road-run.cjs --takeoff
PLAYWRIGHT_MODULE=playwright node tests/mobile-entry.cjs
WEBKIT_BIN=/path/to/pw_run.sh node tests/phone-maps.mjs
WEBKIT_BIN=/path/to/pw_run.sh node tests/phone-audio.mjs --webkit
WEBKIT_BIN=/path/to/pw_run.sh node tests/iphone-webkit.cjs --watch
```
