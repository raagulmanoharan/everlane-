# Continuous recorded engine texture

12 November 2026. This supersedes the permanent recorded engine loops described
in the earlier Patch-car integration. The licensed source files, RPM anchors,
physical drivetrain, gain limits, surface recordings and gear clicks are unchanged.

The earlier five BufferSources replayed whole 2.3–2.9 second files. At steady RPM
the same recorded phrase returned forever. Changing the initial playback offset
would only move the repeat; random pitch wobble would add an artificial effect.

`engine-sample-synthesis.js` now runs in one AudioWorklet. Each RPM layer has two
persistent read heads with complementary Hann windows, approximately 0.32–0.45 s
wide in source time. At a window boundary the silent head selects another interior
excerpt. Selection aligns approximately to the source's combustion period and the
other head's current phase. It never crosses the recording's start/end seam.
This is granular sample reconstruction, not a new thermodynamic engine simulation.
There are five fixed layer records and ten fixed heads, normally only two audible
RPM layers, with smoothed transitions. There are no timer-scheduled grain nodes,
per-sample allocations, new samples or runtime network services.

Playback rate follows actual Jolt RPM, layer weight follows the existing
equal-power blend, and load/cabin filtering remains in the existing mixer. Level
and RPM smoothing run on the audio thread. A delayed game frame cannot interrupt
the excerpts. Explicit pause still fades/suspends sound. The three surface loops
retain their stale-contact fade. If recordings or the new worklet fail to
initialize, the original continuous combustion synthesis remains active.

The PCM copy transferred to the worklet replaces the engine AudioBuffers retained
by the loader. Local compressed assets remain **280,516 bytes** and 44.1 kHz decoded
PCM remains **5,110,288 bytes**. Browser-rate resampling changes decoded size as
before. Worklet window/state storage is bounded. No hardware FPS claim follows
from these audio-only checks.

## Evidence

- `tests/engine-sample-synthesis.mjs` decodes the actual local CC0 recordings,
  renders 20 s at three steady RPMs, checks finite output, headroom, sample-step
  bounds, pause fade and correlation at the old complete-clip repetition period.
  Old-loop correlation is >0.9999; candidate correlations are 0.053, −0.0025 and
  −0.0025. This proves the phrase does not replay exactly; listening remains the
  check for subjective realism.
- `tests/recorded-car-audio.cjs` checks the actual browser AudioContext and driving
  bus: no downloads before unlock, idle/cruise/gravel/slide output, quiet levels,
  three remaining surface loops, pause/resume, disposal and missing-file fallback.
- Original `engine-worklet.cjs` and `vehicle-foley-audio.cjs` still pass. Quiet body,
  tyre, wind and landing sound behavior is preserved.
- `tools/car-audio-preview.cjs` renders the same pure engine DSP offline alongside
  native surface/gear automation, driven by the saved actual Jolt trace. It does
  not try to start an OfflineAudioContext worklet before the offline render starts.
  The preview is not a live gameplay recording.

Package provenance remains `public/assets/car-audio/manifest.json` and
`public/licenses/Patch-Car-NOTICES.txt`. No new third-party code or samples were
introduced for this change.
