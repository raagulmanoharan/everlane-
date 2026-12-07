# Foundation evidence — 7 December 2026

This is the first implementation batch, **not the completed cinematic upgrade**.
Main was rechecked at `783a59e`. The active county remains `269e4d3d…b26800`.
The full raw reports, including failed attempts, are retained as `.json.gz`.
[runs.json](runs.json) records their source/harness hashes and result meanings.

## Actual game captures

- [Original native cockpit](baseline-native.png)
- [Glass ownership candidate](glass-native.png)
- [Final implementation, including terrain slicing](final-native.png)
- [Actual saved Polaroid](polaroid-native.jpg)

These are ungraded native WebGPU renders, using the full game and existing
scene tier, at a **640×360 diagnostic output**. The saved photograph used a
768×576 test sensor. The adapter was SwiftShader. These are correctness checks,
not hardware FPS evidence, high-resolution art approval or complete journeys.
The original, glass-candidate and final initial cockpit PNGs are byte-identical. That
is preservation evidence, not a visual before/after improvement. No concept
image is presented as an actual game frame.

Runtime implementation commit: `ae864a30cd494c0c24b9cd5e7127679cf149562d`.
[implementation.json](implementation.json) ties it to the measured runtime
source hash. Reports started before the commit was created, so their original
`sourceCommit` names the base; `sourceSha256` identifies the tested source.
The final native run completed with stable source, two submitted driving frames,
verified captures and no recorded runtime, device or local-asset errors. Its
1.8 mm movement is a render/input smoke, emphatically not a drivable journey.

## Continuous town drive

The CPU-only harness drove the same 301.47 m road using Jolt inputs, with 2,209
steps, cockpit/chase camera checks and no recovery. All runs maintained actual
road and detailed ground coverage. See [cpu-comparison.json](cpu-comparison.json).
These timings exclude rendering and cannot be converted into game FPS.

| Observation | Original | Candidate, complete queue check |
| --- | ---: | ---: |
| World.update p95 | 12.5 ms | 10.4 ms |
| World.update p99 | 30.2 ms | 16.3 ms |
| World.update maximum | 137.1 ms | 79.6 ms |
| Driving updates over 50 ms | 10 | 4 |
| Terrain generator slice p95 | 3.6 ms | 1.0 ms |
| Terrain generator slice p99 | 6.6 ms | 2.1 ms |
| Terrain generator slice maximum | 116.6 ms | 24.4 ms |
| Final resident terrain tiles | 81 | 81 |
| Final tree records | 525 | 525 |
| Near-road coverage gaps | 0 | 0 |
| Post-drive drain wall time | 7.3 s | 17.9 s |

**Tradeoff and unresolved failures:** splitting steps gives the scheduler control
sooner, but the old distant-terrain reserve remains in place longer while its
replacement is prepared. This is not a total-throughput or startup win. The
candidate had a 128.3 ms event while draining; another candidate run reached
156.6 ms while driving. Repeated hardware measurements and attribution of these
remaining stalls are still required. G1/G2 do not pass on these numbers.

The first two CPU-profiler runs (`town-cpu*`) stopped after 300 drain updates
with work remaining. The longer intermediate `town-complete-after` report used
a legacy completion field that omitted distant-terrain readiness, even though
its loop had reached the 2,000-update limit. **Do not use that field as proof of
complete loading.** The corrected final run records every remaining queue and
finishes after 2,293 drain updates with all listed queues empty.

## Opening and ownership

[county-payload.json](county-payload.json) inventories the selected release:
56,544,710 encoded bytes; a 67,794,422-byte decoded manifest; 33,370 parcels.
Parcels affect terrain grading and collision as well as appearance. Removing
them from the opening without an exact safety representation is not safe.

The native **development** boot reports 140,104,988 encoded same-origin resource
bytes, including dev modules and WASM. It is not a production bundle or wire
measurement. Three tracked 658,542,016 opening resource bytes, of which
422,447,274 were textures. These are renderer estimates, not device-wide VRAM.

The current car uses one merged glass mesh. Shared-copy fixtures therefore
do not imply fewer normal per-frame copies for this asset. The repaired format,
resize and final-disposal paths are demonstrated; their contribution to the
reported minutes-later deterioration is not established.

## Checks and reproduction

[checks.json](checks.json) lists the targeted checks; [build.txt](build.txt)
contains the final build result and existing chunk/Jolt warnings. The full test
suite was not run. Geometry fixtures retain every original position, normal,
colour, UV, mask and index byte at near and far resolutions.

Run from the game repository, with Chromium and Playwright available:

```sh
PROFILE_SCENARIO=town PROFILE_PHYSICS=1 PROFILE_DISTANCE=300 \
PROFILE_DRAIN_UPDATES=8000 PROFILE_PACE_HZ=60 \
PROFILE_OUTPUT=/tmp/town-check node tools/profile-county-streaming.cjs town-check

PROFILE_SOFTWARE=1 PROFILE_HEADLESS=1 PROFILE_FRAMES=2 \
PROFILE_BOOT_TIMEOUT_MS=300000 PROFILE_CAPTURE=target \
PROFILE_SCENARIO=town PROFILE_WIDTH=640 PROFILE_HEIGHT=360 \
PROFILE_VALIDATION_CONTEXT=correctness \
PROFILE_OUTPUT=/tmp/native-check node tools/profile-native-drive.cjs native-check
```

The native harness intentionally excludes external radio, signalling and
analytics services; those services are unqualified, not application failures.
The two-frame rendered smoke is separate from the continuous CPU-only drive.
No 45–60 minute rendered soak, both-direction pilot journey, night/dusk review,
11 MP photo cycle or Windows/Mac hardware gate is complete.

## Rollback

The original source is preserved in the detached baseline worktree and main
`783a59e`. The implementation parent is planning commit `b9f3f68`. Reverting
the foundation implementation restores the old runtime without changing the
county release, destinations or local saves. Nothing here was merged or deployed.
