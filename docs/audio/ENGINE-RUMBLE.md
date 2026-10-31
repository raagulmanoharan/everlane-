# Quiet combustion engine audio

The old implementation mixed two identical harmonic buffers: one RPM-pitched engine and a nearly fixed idle tone, plus an independent intake noise loop. The fixed layer could drone across the entire drive, while pitching the other buffer moved all of its resonances together.

## Research and choice

- [Engine Simulator by Ange Yaghi](https://github.com/ange-yaghi/engine-sim) is an MIT-licensed combustion/engine-response simulator intended to generate engine audio. Its [synthesizer](https://github.com/ange-yaghi/engine-sim/blob/master/src/synthesizer.cpp) applies signal jitter, DC removal, filtered airflow noise, impulse-response convolution and antialiasing. The inspected README describes a native Windows application; it is not a browser audio dependency.
- [MDN AudioWorklet](https://developer.mozilla.org/en-US/docs/Web/API/AudioWorklet) documents custom synthesis on the Web Audio thread, allowing continuous sound despite variable rendering frame times.

Selected an original, bounded AudioWorklet model informed by these principles. No Engine Simulator source, recordings, or impulse-response assets are copied. A full thermodynamic engine simulation would duplicate the new Jolt drivetrain and add substantial integration cost. A single pitched recording also moves exhaust resonances with RPM. This implementation instead uses Jolt's RPM and load to drive a continuous combustion cadence while keeping exhaust/body resonances fixed.

## Sound design

`engine-synthesis.js` models two firing events per crank revolution for a four-stroke inline-four. Slight timing and cylinder-amplitude variations prevent exact repeating loops. Short combustion envelopes excite broad 64 Hz and 108 Hz exhaust/body resonances, with restrained 205 Hz mechanical content. Airflow noise follows combustion and load; it does not run as an independent constant hiss.

Two low-pass stages provide a muffled cabin response, opening slightly outside the car and under load. RPM, load and cabin changes are smoothed; phase and filter state persist across blocks and gear shifts. DC is removed before and after soft saturation. There is no permanently fixed idle oscillator. The quiet idle becomes fuller during acceleration and settles on cruise. Jolt remains the source of actual engine/gear behavior.

The existing auxiliary horn, brief gear-shift sound, reverse whine, weather and roadside audio remain separate. `engine-audio.js` starts only after the driving gesture and explicitly releases its worklet. Older browsers without AudioWorklet receive one quiet procedural-buffer fallback; that fallback still pitches a loop and has less consistent exhaust resonance than the primary path.

## Evidence

- `node tests/engine-synthesis.mjs`: 24/44.1/48 kHz output, firing cadence, finite samples, headroom, DC removal and smooth RPM/load transitions.
- `node tests/engine-worklet.cjs`: real Chromium audio context, nonzero live output, RPM/load updates, pause/resume and disposal, with no page errors.
- `node tests/engine-audio.cjs` and `node tests/neon-audio.cjs`: explicit compatibility fallback, unclipped output and ambient mixing. Run `node tests/combustion-drivetrain.mjs` first to create the native driving trace used by the former.
- Production build and the emitted worklet module load successfully. Vite's existing large-bundle and Jolt node-module externalization warnings remain.

`artifacts/engine-audio/driving-preview.wav` is a 16-second offline render of the same DSP at the game's master gain: idle, acceleration, an illustrative upshift and cruise. The RPM sequence is authored for audition; it is not a recording of a driving session. Separate idle/cruise/acceleration samples and numerical measurements are adjacent. Signal checks establish output behavior, not subjective realism; listening on the player's speakers/headphones remains the useful final judgment.
