# Town arrivals and fog cover — 12 November 2026

The reported symptom is a temporary drop to about 17 FPS when towns or heavy
assets load in Chrome on a 2025 MacBook Pro, followed by recovery after waiting.
This pass targets loading bursts and avoidable render setup. It does not reduce
building detail, foliage density, draw distance, lighting, mirrors or physics.

The starting source was live/main `713739f`. The user's earlier optimizations,
including `d8b7c26`, are already included and were preserved. Main was fetched
again on 12 November and had not advanced. Work is on
`perf/town-arrival-pacing-2026-11-08`; the performance checkpoint is `f6e03b4`.
No merge or deployment has been performed for this pass.

## Demonstrated causes and changes

- The diagnostic town trace found an uninterrupted building step of 18.4 ms,
  exceeding the entire nominal scenery budget. Facade, housing and chunk batching
  now yield between sections and materials. Shared materials, geometry bytes,
  parcel identities, collider metadata and batch counts are preserved.
- The fixed 8 ms scenery allowance ignored render pressure. It now adapts between
  3 and 8 ms using actual callback work and long frame intervals, backs off
  quickly, and recovers by 0.25 ms per healthy frame. Mandatory early streaming
  maintenance consumes the same deadline. Queues still rotate fairly; startup
  preload and black-screen recovery keep their existing behavior.
- CPU-cheap chunks could publish multiple groups in one frame, concentrating
  their first GPU use. Normal driving now publishes at most one complete terrain
  chunk per update. This is not a cap on every asset or GPU buffer in the game.
- **The native game recreated 54 GPU render pipelines each frame even after
  loading.** Three r187's render-context key omits the actual depth texture format.
  Mirrors used implicit `depth24plus`, while the main HDR view used `depth32float`.
  Their shared render objects repeatedly switched pipelines. Mirrors now use
  the same explicit float depth format. The measured count fell to **zero** after
  startup. Mirror resolution, view updates, shadows and scene geometry are intact.
- The profiling tool now counts mapped-at-creation buffer allocations as well as
  incremental queue writes, and records per-frame upload/pipeline counts. Prior
  writeBuffer-only counters missed initial geometry allocations.

## Matched CPU measurements

Historical captures from 8 November, before the subsequent fog tuning. Two
baseline/candidate pairs ran sequentially in A/B/B/A order: the same released
Mere City route, 400 m, 801 position updates scheduled at 60 Hz, then 600 drain
updates. These are CPU streaming proxies with real county data/assets/workers,
**not rendered journeys or FPS measurements**. Detailed method wrappers and CPU
sampling were disabled for these comparisons.

| Moving sweep | Baseline 1 → candidate 1 | Baseline 2 → candidate 2 |
| --- | --- | --- |
| World-update p95 | 9.2 → 8.8 ms | 10.5 → 9.6 ms |
| World-update p99 | 13.1 → 11.5 ms | 15.7 → 15.0 ms |
| Worst world update | 28.8 → 19.7 ms | 31.7 → 24.4 ms |
| Updates over 16.67 ms | 3 → 3 | 7 → 7 |
| Missing nearby-terrain samples | 0 → 0 | 0 → 0 |
| Chunks completed while moving | 27 → 24 | 25 → 24 |
| Chunks pending after drain | 3 → 5 | 7 → 10 |

The change reduces the worst moving-sweep spikes, but is not a universal timing
win: one candidate drain reached 22 ms versus its baseline's 15.1 ms. It completes
slightly less distant scenery in the fixed window. Neither baseline nor candidate
fully drained within 600 updates. The scheduling tradeoff favors responsiveness;
there is no claim that late publication or pop-in is completely eliminated.
The CPU-only harness does not invoke render-pressure feedback; that controller is
covered separately by deterministic tests and native runtime telemetry.

Sixteen representative architectural variants also matched all compared geometry,
UVs, normals, transforms, shared material identities, reclaimed-root metadata and
batch counts against the frozen baseline. In the final standalone Node check,
maximum construction/batching slice time changed from 19.1 to 7.8 ms; total work
changed from 205.6 to 173.1 ms. These are CPU diagnostics, not browser FPS.
Seven actual county terrain/grass tiles and three forest reserves also retained
exact output.

## Fog conflict and correction

The new fog report exposed a separate conflict: `main.js` applied an authored-site
"survey clarity" value during normal driving, and `environment.js` used it to
remove up to **68%** of fog density around destinations. Normal driving no longer
applies that clearing override; weather owns fog density consistently.

The existing continuous fog's optical-depth scale changes from 1.10 to 1.45
(about 32%). Its stable horizontal share changes from 16% to 26%, giving tall
facades and foliage more cover while most extinction remains in animated,
height-dependent wisps. Mirror/direct-view fallback uses the same shared scale,
removing a hardcoded coefficient that would otherwise diverge from the main view.
No clear-radius cutoff, green tint, extra noise texture or new post pass is added.
The volume still uses 24 steps, quarter resolution capped at 480×270, and six
existing lights. Cloud and fog animation remain unchanged.

The analytical ground-level check gives less than 7.5% transmission at 250 m
for the tested day/dusk/night weather, while keeping more than 90% at 5 m.
Real rays vary with terrain, altitude and animated density. This does not conceal
an asset that arrives very close to the player; the loading work still matters.

## Validation and limits

The performance pass passed 35 targeted checks, including streaming, world
lifecycle, buildings, resource queues, mirrors, camera behavior, photography,
vehicle controls/handling, phone controller, radio and postprocessing. One
pre-existing test problem remains: `housing.mjs` has an incomplete Canvas mock;
with that temporarily repaired it also hits an existing mesh-count assertion.
Both failures were reproduced on the baseline; budgets were not relaxed to hide
that failure. Independent architectural output parity passed.

Native full-game validation used SwiftShader at 320×240. It verified actual
cockpit rendering, keyboard motion, no device/runtime errors or recovery, and
pipeline reuse. The short probes cover only 2–3 frames and about 0.05 m; they are
**not** complete driving journeys or Mac hardware performance evidence. Before
fog tuning, aligning mirror depth produced an identical initial gameplay image.
External radio services were intentionally blocked by the local harness and are
not classified as application failures.

Compact metrics and source/harness digests are in
[town-arrival-evidence.json](town-arrival-evidence.json). Large raw local traces
remain in `artifacts/town-arrival-2026-11-08/`. For a hardware check, use
`node tools/profile-native-drive.cjs mac` in visible Chrome, and compare three
matched runs at the same resolution. The native tool now identifies initial
buffer allocation and recurring pipeline work separately.


## Fresh fog check and captures

On 12 November the final source passed the production build, fog continuity and
optical-depth split checks, day/dusk/night destination-override checks, and the
existing weather-input tests. The native full-game smoke passed with three
frames, both captures, zero new pipelines per frame, no device/runtime errors and
no missing local assets. These captures show the native cockpit in the same
released town, camera pose, nonwinter weather and resolution. The earlier image
is from 8 November; the after image is fresh. They are actual gameplay renders,
not generated concept images. At this small resolution the increased distant
cover is subtle; the 68% destination override is additionally covered by tests,
not by a complete rendered destination journey.

| Before fog fix (historical) | After fog fix (12 November) |
| --- | --- |
| ![Native town before fog fix](captures/town-arrival/fog-before.png) | ![Native town after fog fix](captures/town-arrival/fog-after.png) |

The Vite build retains its existing large-bundle warning. It used built-in props
with the Megascans asset base disabled. No licensed assets were transferred.

To roll back, revert the fog commit and/or performance checkpoint `f6e03b4`;
there is no world bake, address migration or save-format change.
