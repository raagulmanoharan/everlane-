# Startup and mirror performance

Scenario: `evergreen` at the ordinary starting point, 640 × 400, headless
Chromium with SwiftShader. These are single diagnostic runs on one cloud host,
not Mac GPU timings or a frame-rate estimate. See `MAC-PROFILING.md` for a
repeatable run on the target laptop.

## Startup

Preloading waits for all nearby tree detail to finish before revealing the
world. A tree in the overlap between near and distant LOD needs both versions.
Previously each version independently regenerated the same seeded tree skeleton
and complete crown to calculate its height. During a synchronous preload, both
versions are now generated together from one skeleton. They still enter the
existing upload queue as separate levels; the one-upload-per-frame limit and
normal live-streaming scheduling remain intact. Missing or evicted records are
still discarded when the worker returns.

| Diagnostic workload | Before | After |
| --- | ---: | ---: |
| Eight trees, full and distant geometry; median of three CPU runs | 378.8 ms | 282.6 ms |
| Startup pending worker jobs | 716 | 489 |
| Startup tree-settling time | 10.75 s | 9.69 s |
| Navigation to game ready | 50.98 s | 48.31 s |

The paired and separately generated geometry produced identical SHA-256 hashes
across every position, normal, UV and index buffer in the timed workload. Tests
also compare all output fields for several broadleaf and conifer presets. The
initial state had 1,101 resident tree records, 76 near and 295 middle LOD
instances in both runs, and neither run had pending work or browser errors.
The initial screenshots matched pixel-for-pixel. Timing variability, shader
compilation and software rendering make the startup comparison illustrative;
run the laptop profile on real hardware before drawing conclusions about Mac
startup or FPS.

Reproduce the CPU benchmark from the project root:

```sh
node tools/benchmark-botanical-pairs.mjs separate
node tools/benchmark-botanical-pairs.mjs paired
```

For the browser stages, start the development server on port 5410 and run
`node tools/profile-startup.cjs <label>`. This managed-environment helper
instruments served modules in memory and saves its report and screenshot under
ignored `artifacts/`. The reports for this comparison are
`artifacts/startup-before.json` and `artifacts/startup-after.json`.

## Mirrors

The opening cockpit view displayed two visible mirrors, which rendered 145 and
130 scene draw calls respectively in this scenario. Both reflection scenes still
update every frame at their original resolutions. A redundant explicit buffer
clear is now skipped when Three.js's default automatic clear already clears all
buffers; custom auto-clear settings retain the prior explicit clear. The mirror
clearing test verifies one default clear per reflection and the fallback behavior.
This removes duplicate GPU commands, but no Mac GPU or FPS improvement has been
measured. Additional mirror culling or reduced update rates need hardware and
motion-quality measurements before being considered.

## Checks

`botanical-paired`, `botanical-diversity`, `ez-native-fidelity`,
`botanical-batches`, `tree-upload-queue`, `scenery-streaming`, `mirrors`,
`mirror-clearing`, the production build, and full startup in the instrumented
software browser passed. The later Mac profile helper was checked separately;
it does not turn this host's software-rendered result into hardware evidence.
