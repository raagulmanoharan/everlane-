# Weather sound and storm lighting

Implemented and refined 2026-10-31. The current mix uses subdued low-frequency wind, a continuous exterior rain wash, and quiet band-pass-filtered cabin rain. The existing combustion engine, parked idle, horn, radio and spatial neon remain separate layers. The world has no voices, crowds, birds or animals.

## Research translated into the implementation

| Source | Useful principle | Implementation |
| --- | --- | --- |
| [MIT: thunder synthesis analysis, drawing on Andy Farnell](https://ocw.mit.edu/courses/21m-380-music-and-technology-sound-design-spring-2016/2c7d1e935880d42eef6de09805b9d8a0_MIT21M_380S16_Lec24.pdf) | A strike needs overlapping arrivals, filtered noise and a changing low-frequency tail. | Two to four differently timed arrivals per thunder voice, varying timbre, distance-dependent filtering, rounded attacks and irregular decays. |
| [NOAA: the sound of thunder](https://www.noaa.gov/jetstream/lightning/sound-of-thunder) | Different parts of a lightning channel reach the observer at different times; distance changes sharpness and duration. | Thunder uses a subdued low-frequency roll with a gentle onset; the sharp crack has been removed to keep the atmosphere comfortable. One shared strike event drives the flash and a sound delay calculated at 343 m/s. |
| [Met Office: thunder and lightning](https://weather.metoffice.gov.uk/learn-about/weather/types-of-weather/thunder-and-lightning) | Light arrives before sound; a long channel creates a rolling acoustic event. | Most strikes are distant cloud flashes, with occasional closer channels. Thunder continues after the short visual flash. |
| [Designing Sound: ambiences in Max/MSP](https://designingsound.org/2013/04/22/designing-ambiences-in-maxmsp/) | Shaped noise and slow modulation produce changing wind. | Independent stereo noise, irregular gust targets, low rumble and a restrained low-frequency canopy layer share smoothed controls. |
| [MDN: AudioWorklet](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Using_AudioWorklet) | Custom DSP belongs on the audio rendering thread. | A single stereo AudioWorklet synthesizes all weather, with four reusable thunder voices. No per-drop AudioNodes or render-loop synthesis. |
| [Fineberg, Walters and Reiss: Advances in Thunder Sound Synthesis](https://arxiv.org/abs/2204.08026) | Convincing procedural thunder remains perceptually difficult, even for sophisticated methods. | Treat this as a designed synthetic soundscape, not a claim that it is indistinguishable from field recordings. |

The synthesis code is original. No patches, recordings or third-party audio assets were copied. Rain uses a broad exterior wash. The cabin receives only a quiet band-pass-filtered version of that wash; roof/glass resonators and artificial impact sounds have been removed.

## Sound design

- **Empty spaces:** faint band-limited wind remains at rest. Slow, aperiodic swells carry the feeling of distance without a musical drone. Subsonic/DC energy is removed below approximately 22 Hz.
- **Wind:** irregular gusts last several seconds. Two low-pass stages concentrate the wind below 250 Hz; woodland cover adds only a faint filtered layer. Speed-driven aerodynamic sound is also darker and quieter, especially inside the car.
- **Rain:** a soft, decorrelated stereo wash supplies continuity and slow level variation. Two 2.2 kHz low-pass stages remove the brittle top end; a 180 Hz high-pass keeps rain distinct from low wind. Rain intensity follows the weather field gradually. Winter suppresses rain sounds.
- **Cabin:** entering cockpit view filters and lowers the exterior atmosphere. Rain passes through a 700 Hz, Q 0.6 band-pass filter at low gain, with no impact/resonance layer. In the calibrated test, the full cabin weather mix is approximately 16 dB below the exterior rain mix. Camera changes crossfade rather than switch abruptly.
- **Thunder:** events arise only in sustained heavy rain under dense clouds. Each event needs 4–10 minutes of full-strength storm exposure, with longer gaps in weaker weather. A one-hour heavy-weather test produced seven events. Fresh session entropy varies timing even when reopening the same terrain seed. Individual events vary direction, distance, brightness, pulse count/shape, channel geometry, thunder timbre and tail. Distance controls delay, strength and tail length. Thunder has a 320–700 ms onset and a twice-filtered low rumble, with no crack layer. Stereo direction follows the listener's heading.
- **Mix:** master compression catches exceptional overlaps. The engine continues idling while parked, and the three existing positional neon voices remain audible nearby.

## Integration and budgets

`storm.js` owns event timing. `environment.js`, `sky.js` and `lightning.js` render it. `weather-audio.js` translates weather and camera state into roughly 11 audio control updates per second. `weather-synthesis.js` is a standalone module shared by the AudioWorklet, offline tests and listening page.

The synthesizer has two weather channels and four reusable thunder voices. Processing uses fixed state and no per-block allocations. The replacement removes one old rain source and redundant ambient oscillators. Lightning uses one reusable line buffer and one unshadowed directional light; it does not add shadow maps, environment captures or post-processing passes. Near-channel geometry is generated only when a strike begins.

Native filtered-noise nodes provide quiet wind and band-pass cabin rain if AudioWorklet cannot initialize. Full rolling thunder requires AudioWorklet. Sound still requires the browser's initial user gesture and suspends while the page is hidden. No audio sample downloads are required by the game.

## Visual reference and review

`artifacts/weather-lightning-reference.png` is an ImageGen concept generated before implementation. It guides the cool cloud illumination and rapid return to darkness. It is not a gameplay screenshot.

Initial captures are under `public/review/storm-*.jpg`; the revised event envelopes were checked again in `artifacts/storm-refined/storm-*.jpg`. The inspected sequence preserves road/cabin silhouettes, visibly brightens the cloud ceiling and wet surface, and returns to darkness. Distant events can illuminate clouds without exposing a channel. Captures used software-rendered Chromium, so they are not evidence of desktop GPU performance.

## Validation

- `node tests/weather-synthesis.mjs`: six 18-second stereo renders; finite output, headroom, DC rejection, cabin attenuation, stereo decorrelation, quiet wind levels, light-rain/winter suppression, one-hour storm spacing, session randomization, flash variation and four-voice limit. A 48 kHz comparison verifies exact absence of thunder before its scheduled arrival and presence afterward.
- `node tests/weather-audio.cjs`: real browser AudioWorklet, weather changes, three-second propagation delay, event deduplication, cabin state and disposal. A queued sound survives a deliberate main-thread pause.
- `node tests/storm-scenes.cjs`: real game captures in exterior/cockpit views, cloud-only and visible-channel event paths, flash decay and no browser errors.
- Existing engine, neon, climate, night-scene and photography checks passed.
- `public/review/weather.html`: an isolated listening page using the same uncompressed live DSP; it adds no in-game menu. Stop/restart and rapid selection are checked separately.

Compared with the previous mix, wind RMS is 13.4 dB lower and cabin rain RMS is 19 dB lower. Spectral measurements put 95.9% of wind energy below 250 Hz; exterior rain retains its brighter spectrum. The processor has fewer filters and no impact resonators. See `artifacts/weather-refinement-spectrum.json`.

Offline measurements are engineering checks, not a perceptual listening panel. Hardware-browser listening is still needed to judge speaker/headphone balance and final realism. Long-frame render profiling remains separate from audio-thread correctness.

## Softness correction

The subsequent sound-comfort pass removes the high-pass-only rain noise and the thunder crack. At 48 kHz, isolated rain and thunder RMS are each approximately 15 dB below the preceding version. Rain energy above 3 kHz falls from 92% to 12.5%; the thunder onset is gradual rather than an initial burst. These measurements are in `artifacts/weather-softness.json`. The wind mix, rare event schedule, per-session randomness and lightning visuals are unchanged. `tests/weather-mix.cjs` checks the real AudioWorklet together with the parked combustion engine, heavy rain, a close thunder event and the cabin transition.
