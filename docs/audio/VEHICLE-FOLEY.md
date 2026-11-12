# Quiet body and airflow detail — 12 November 2026

Follow-up to [recorded car audio](../physics/PATCH-CAR-INTEGRATION.md), starting
from `a36bd72`. This adds three small details without changing vehicle forces:

- Filtered body/trim creaks follow actual suspension travel. Small chassis
  settling on smooth asphalt does not repeatedly trigger bump sounds.
- Strong spring compression produces a soft, slightly varied body response.
  Sustained airborne motion followed by grounded contact produces one quiet
  landing thud. These are separate from tyre strikes, whose attenuation remains
  unchanged. A simultaneous real chassis impact suppresses the added thud.
- Low wind pressure and a restrained upper-frequency airflow layer follow
  chassis speed, including during jumps. Cabin filtering and continuous noise
  variation replace the previous pitched six-second wind loop.

No extra sample files or licences. These effects are original procedural
synthesis, not recordings of a particular car. The existing recorded engine,
surface sounds, horn, radio and weather remain in use. No visual assets changed.

## Integration and limits

`vehicle-jolt.js` exposes the existing suspension length alongside each wheel's
acoustic telemetry. `physics.js` supplies the wheel sample's simulation timestamp
and vertical velocity. `vehicle-foley.js` observes these samples, not render-frame
differences; duplicate samples cannot duplicate a sound. Gaps over 200 ms rebase
the tracker, brief contact losses do not count as jumps, and startup/recovery,
pause and disposal clear pending motion.

`road-audio.js` sends sparse events and continuous strain values to the existing
stereo AudioWorklet. `road-synthesis.js` shares its six preallocated impact voices;
foley may occupy at most two. This does not add an AudioContext, processor, render
pass, physics simulation or per-sample allocation. Three bounded filters per
channel add DSP work. The old wind BufferSource and six-second mono buffer are
removed, saving approximately 1.06 MB at 44.1 kHz. No hardware FPS comparison was
performed; bounded resource use is not a guarantee of identical FPS.

Bodies creak most clearly inside the cabin. They remain intentionally subtle:
the maximum tested suspension thump peaks around 0.0021 before the game's 0.42
default master gain. These details are not louder replacements for tyre impacts.

## Validation

- Actual Jolt diagnostic drives, using ordinary controls: flat asphalt produces
  no new one-shot events; the raised bump produces two suspension responses;
  the ramp produces one spring response and one landing thud.
- Tracker checks: duplicate samples, cooldown, short contact gaps, long frame
  gaps, stationary settling and recovery suppression.
- DSP checks at 24/48 kHz: finite quiet output, two-voice foley limit, increased
  airflow at higher speed, cabin attenuation, and silence after reset.
- Real Chromium AudioWorklet replay of the saved ramp trace: two foley events,
  no page/processor errors, RMS 0.0040 and peak 0.0238 for the complete contact
  layer before the game master. Reset and stale-input peaks fall below 0.00001.
  Airflow remains audible with all wheels airborne.
- Existing surface synthesis, native rail/wall contact and quiet tyre impact
  tests pass. The production physics-to-audio interface is checked for finite
  suspension lengths and valid sample timestamps.
- Recorded-engine browser tests still pass, including partial startup disposal,
  unavailable-recording fallback, pause/resume and bounded sample memory.
- Production build passes with built-in props. Existing bundle-size and Jolt
  externalization warnings remain.

These are fresh physics/audio checks, not new rendered journeys or a subjective
claim that the sound is indistinguishable from a real vehicle.

[Listen to the 14-second preview](vehicle-foley-evidence/driving-preview.mp3).
It is an **offline render** of the production recorded engine and contact mixer,
driven by the saved native Jolt ramp trace: idle, acceleration, ramp and landing.
It excludes weather/radio and is not live gameplay audio. No loudness
normalization was applied. [Compact measurements](vehicle-foley-evidence/validation.json).

Reproduce with `node tests/vehicle-foley.mjs`, then Vite on port 5402 and
`node tests/vehicle-foley-audio.cjs`. `node tools/car-audio-preview.cjs --foley`
writes the audition WAV. Existing checks are `tests/road-synthesis.mjs`,
`tests/road-contact-physics.mjs`, `tests/driving-surfaces.mjs` and
`tests/recorded-car-audio.cjs`. Use `GAME_URL` to override the browser-test URL.

Saved on the existing feature branch; no merge or deployment. Revert the foley
commit to restore the previous wind loop and remove these additional details.
