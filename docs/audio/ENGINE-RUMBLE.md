# Quiet combustion engine audio

**Latest 12 November update:** [Continuous recorded texture](ENGINE-CONTINUITY.md) replaces the repeated engine recordings with an AudioWorklet excerpt mixer.

**Earlier 12 November update:** [Recorded driving audio](../physics/PATCH-CAR-INTEGRATION.md)
is now the default. This document describes the retained synthesis fallback.
Successful sample loading fades and retires its engine worklet; failed downloads
keep it active. Tests of this DSP explicitly use `recordings:false`.

The old implementation mixed two identical harmonic buffers: one RPM-pitched engine and a nearly fixed idle tone, plus an independent intake noise loop. The fixed layer could drone across the entire drive, while pitching the other buffer moved all of its resonances together.

## Research and choice

- [Engine Simulator by Ange Yaghi](https://github.com/ange-yaghi/engine-sim) is an MIT-licensed combustion/engine-response simulator intended to generate engine audio. Its [synthesizer](https://github.com/ange-yaghi/engine-sim/blob/master/src/synthesizer.cpp) applies signal jitter, DC removal, filtered airflow noise, impulse-response convolution and antialiasing. The inspected README describes a native Windows application; it is not a browser audio dependency.
- [MDN AudioWorklet](https://developer.mozilla.org/en-US/docs/Web/API/AudioWorklet) documents custom synthesis on the Web Audio thread, allowing continuous sound despite variable rendering frame times.

Selected an original, bounded AudioWorklet model informed by these principles. No Engine Simulator source, recordings, or impulse-response assets are copied. A full thermodynamic engine simulation would duplicate the new Jolt drivetrain and add substantial integration cost. A single pitched recording also moves exhaust resonances with RPM. This implementation instead uses Jolt's RPM and load to drive a continuous combustion cadence while keeping exhaust/body resonances fixed.

## Sound design

`engine-synthesis.js` models two firing events per crank revolution for a four-stroke inline-four. The worn-engine revision makes the coherent firing pulse a minor part of the sound: irregular low pressure fluctuations now drive broad 58 Hz and 94 Hz exhaust/body resonances. Unequal cylinder strengths, occasional weak combustion at light load, and slow nonperiodic variation provide an uneven idle. Sparse noise-excited 260 Hz chatter adds dull valve/body texture, without a regular ticking oscillator.

Soft nonlinear sputter precedes two low-pass stages. The cabin cutoff is 240–340 Hz depending on load, with a more open exterior response. The quieter gain keeps continuous cruising behind the ambience. RPM, load and cabin changes are smoothed; phase and filter state persist across blocks and gear shifts. DC is removed before and after soft saturation. Noise excitation is normalized across sample rates. Jolt remains the source of actual engine/gear behavior; uneven firing changes the sound only.

Compared with the previous committed voice, matched 48 kHz previews measure about 6.5 dB less idle energy and 9.6 dB less cruise energy. The strongest averaged spectral bin falls from 42% to 8% of cruise energy, reducing the dominant synthetic note. This is a signal comparison, not a subjective listening result. The local before/after evidence is `artifacts/engine-audio/worn-comparison.json`; the older samples are retained under `previous/` and the new audition is `worn-driving-preview.wav`.

The existing auxiliary horn, brief gear-shift sound, reverse whine, weather and roadside audio remain separate. `engine-audio.js` starts only after the driving gesture and explicitly releases its worklet. Older browsers without AudioWorklet receive one quiet procedural-buffer fallback; that fallback still pitches a loop and has less consistent exhaust resonance than the primary path.

## Evidence

- `node tests/engine-synthesis.mjs`: 24/44.1/48 kHz output, firing cadence, finite samples, headroom, DC removal, smooth RPM/load transitions, quiet idle/cruise levels and a limit on dominant tonal energy.
- `node tests/engine-worklet.cjs`: real Chromium audio context, nonzero live output, RPM/load updates, pause/resume and disposal, with no page errors.
- `node tests/engine-audio.cjs` and `node tests/neon-audio.cjs`: explicit compatibility fallback, unclipped output and ambient mixing. Run `node tests/combustion-drivetrain.mjs` first to create the native driving trace used by the former.
- Production build and the emitted worklet module load successfully. Vite's existing large-bundle and Jolt node-module externalization warnings remain.

`artifacts/engine-audio/driving-preview.wav` is a 16-second offline render of the same DSP at the game's master gain: idle, acceleration, an illustrative upshift and cruise. The RPM sequence is authored for audition; it is not a recording of a driving session. Separate idle/cruise/acceleration samples and numerical measurements are adjacent. Signal checks establish output behavior, not subjective realism; listening on the player's speakers/headphones remains the useful final judgment.
