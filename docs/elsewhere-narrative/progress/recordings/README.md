# Elsewhere · Rain in the cabin

West Reach game revision `bf2336b` on `feat/west-reach-homecoming`. Evidence for ART14, VO11, PERF09 and QA04.

[Listen to 18 seconds of the driving mix](rain-drive.mp3) · [Recorded events](drive-mix.json) · [Source recordings and licences](../../../../tools/field-audio/takes.json)

## What the driver sees

| Greywater at 79f490e | Greywater with the new controls |
|---|---|
| ![Previous phone controls on the coast](../lowcloud/steer.jpg) | ![New touch layout while turning](steer.jpg) |
| ![The two columns of car controls in Settings](settings.jpg) | ![Same coast from the driver's seat](seat.jpg) |

The left rail covers reverse, coasting and the full throttle range. The brake stays within reach of the left thumb. Steering has no buttons beneath it. Map, handbrake and Settings remain along the bottom. Boost and the separate recovery shortcut have gone. Use **Game → Repair and reset car** for recovery.

In **Settings**, switch view, take a photo, change the wipers, operate the radio or mute the game. At a stop, the ignition and parking lights are available. On desktop press **O** at a stop for the same light switch. Pulling away returns the lamps to automatic control. The [small layout](small.jpg) and the 844 × 390 Settings panel above come from the menu test. The coast and cockpit captures come from local WebGPU Free Drive.

## What to listen for

The [browser test](../../../../tests/field-audio.mjs) records the game audio bus in real time with Jolt on a flat test road. The listening copy has a constant 14 dB gain for review. The game volume is unchanged.

| Seconds | What happens |
|---|---|
| 0–3 | Rain on the roof, one wipe, parking-light switch. |
| 3.45–7.5 | Starter, idle, handbrake pull and release, lights return to auto. |
| 7.5–12 | Accelerate with the windows closed. The wipers change cadence. |
| 12–15.7 | Exterior engine and rain on foliage. Throttle lifts. |
| 15.7–18 | Back inside as the car slows. |

The starter and engine were already recorded. The paired GiocoSound cabin and exterior idle takes now last 2.7 seconds each, up from 1.25. The engine still follows the drivetrain through matched RPM layers. Rain uses separate 13 and 17 second loops with random starting points. As the weather clears, both loops fade out and stop. An unavailable rain file enables the previous synthesized rain. Wind and thunder remain procedural.

The blade linkage triggers two alternating pairs of recorded strokes. It finishes a return to park after switch-off. Switch and handbrake events play once per state change. The title uses the roof recording and timed wipes. The opening uses the car's wiper events. The [edit recipe](../../../../tools/field-audio/build.py) and [output hashes](../../../../tools/field-audio/receipt.json) cover the new takes.

## Checks and costs

- [Driving mix](drive-mix.json) reached 64.86 km/h. All eight outward strokes and eight returns matched the linkage, with two switch clicks and two handbrake events. No browser errors. Dry weather stopped both rain voices. The repeat on the release revision gave the same event counts.
- [Engine](touring.json) covered five shifts from 850 to 3,936 RPM and pause/resume. [Weather mix](weather-mix.json) checked cabin, rain, idle and thunder. Wiper, headlamp, narrative opening, narrative sound, recorded-car asset and weather synthesis tests also passed.
- [18 phone checks](phone.json) passed, including touch input, four layout sizes, splash audio and the weather and graphics checks. The [local WebGPU drive](free-webgpu.json) used the release candidate before the last change to skip silent rain processing. Touch power persisted after lifting, cleared on pause, and stayed clear after switching to the cockpit.
- No requests for the tested car or weather recordings before audio unlock. On a drive with rain and both views the added MP3 files total 277,116 bytes, comprising 106,196 for roof rain, 138,260 for foliage and 32,660 for the controls. Each loaded once. Decoded audio samples use 6,220,800 bytes combined at 24 kHz. The dry Free Drive capture shows zero decoded rain bytes.
- The normal touring bank uses 290,550 encoded bytes, up 10,337 for the longer idles, and 5,016,724 decoded bytes. Forcing the browser's no-Vorbis path loaded only the alternate MP3 bank at 279,496 encoded and 5,016,728 decoded bytes. These are buffer costs, excluding browser and device overhead.
- [West Reach WebGL 2](west-webgl.json) passed on the live branch preview at `bf2336b`. The [rainy drive](west.jpg) includes Vercel's preview widget on the right edge. A fresh session unlocked sound, used New Journey and Skip, muted and restored audio, set parking lights, accelerated while steering, opened the map, resumed and switched to the cockpit. Both lamp changes registered. The engine ran, rain used the recordings and the test logged no request or page errors.
- [Download interruption](rain-failure.json) deliberately blocked the roof MP3 in a separate local browser. There was one request and no retry loop. The rain processor took over. A first full-band reading during the 1.4 second fade still included wind and fading rain. Rechecking after 5.4 seconds per condition above 500 Hz isolated the drops. Wet RMS was 0.000989 versus 0.000031 before and 0.000052 after clearing.

## Still to verify

Chromium touch emulation and software graphics cover function. Check real iOS Safari and Android Chrome for speaker balance, the rain and idle loops over a long drive, reach, reverse discoverability, rotation and audio interruptions. Record warm and cold frame times, memory pressure and heat on hardware. The 33.3 ms budget remains unverified there.
