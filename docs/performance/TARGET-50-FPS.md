# Targeting 50+ FPS

Goal: more than 50 FPS on the reported **2025 MacBook Pro**. Browser, chip and
current measured FPS have not been supplied. No on-device result is asserted.
This second pass starts from `540e1e9`, after the initial optimization described
in [FRAME-PACING.md](FRAME-PACING.md).

Machine-readable hashes, inputs and results are in
[target-50-fps-evidence.json](target-50-fps-evidence.json). The measured candidate
`src/` digest is `29e7feb9215e5ba2413f505910b4b29dc98cf213d1b857d795d19e864eb612dc`.

50 FPS allows 20 ms between frames. The render policy now targets 18 ms to leave
headroom. CPU construction, submission and GPU work must all keep up; a CPU-only
benchmark cannot qualify displayed game FPS.

## Rendering policy

The old controller waited for an average above 27 ms, about 37 FPS, before
reducing pixel work. A steady 40 FPS workload could stay there indefinitely.
Main also set the floor to DPR 1 on an ordinary-density display, leaving no room
to adapt. Reflections had a separate 29/19 ms trigger.

The new policy:

- Targets 18 ms, with a DPR floor of .75, including DPR 1 displays. The existing
  maximum of 1.5 stays in place. The world, geometry and lighting counts do not
  change with this controller.
- Uses a short median window and time-based smoothing/sustained windows,
  rather than a display-dependent number of frames. Isolated hitches do not
  trigger resizes. A callback already at the CPU budget holds resolution;
  reducing pixels cannot fix that CPU stall.
- Reduces ratio by at most .1 per step. Recovery probes add at most .05 after
  sustained stability; a failed probe rolls back and delays another attempt.
  Pause, visibility, photo, capture, recovery and viewport changes reset old
  samples without discarding the settled ratio.
- Owns the reflection tier as well. Reduced mode uses the existing 20-step,
  480 by 270 maximum reflection mode; full mode retains 32 steps and 640 by
  360. There is no second independent frame-time oscillator.

Retina pixel cost matters: DPR 1.5 renders 2.25 times the CSS viewport area.
Moving from 1.5 to 1 reduces that area by 56%. This is controlled resolution
adaptation, not evidence of a measured FPS gain. Film grading, fog, practical
lights, native camera and world-radio behavior remain in place.

## Current-frame view reuse

Cockpit mirrors and the main view now share one world-transform walk and, when
eligible, one sun-shadow render. Both happen at the current pose, within a
synchronous scope whose flags and target are restored in `finally`.

Eligibility compares possible visible shadow casters under the cameras' layer
masks, including potentially selected automatic LOD levels. A differing caster,
a pending unconsumed request, no visible mirror, third-person view or standalone
photo render retains its ordinary shadow behavior. This does not cache moving
shadows across frames or reduce the 2048-square map.

The native comparison freezes both original mirror/helper modules from
`540e1e9`, and records their source hashes. All 18 cases pass; all 16 non-error
cases have exact half-float mirror pixels and main PNG hashes. Actual per-view
LOD draws and render callbacks match. Normal sun-map submissions and scene
walks change **2 to 1**. Different-caster and automatic-LOD fallback cases keep
two shadow renders.

The cached diagnostic `LOD.getCurrentLevel()` can differ after a frame: the
removed redundant shadow pass formerly left its shadow-camera selection there.
Actual main/mirror draw lists and pixels remain equal. The fixtures are small
rendering primitives, not town screenshots or art-direction approval.

A separate synthetic Node diagnostic with 10,102 objects measured two matrix
walks at 1.296 ms median versus one walk plus the production caster guard at
.873 ms; guard alone was .207 ms. Final matrices match. This is a bounded
component diagnostic, not game or hardware FPS.

## CPU construction and streaming

Six background queues share one absolute 8 ms incremental-work window with the
near terrain builder: far terrain, county proxies, tree uploads, backdrop,
forest impostors and ground detail. Each retains its existing smaller local
cap. Background first access rotates over six updates. Uniforms, visibility,
LOD handoffs and other mandatory maintenance still run when no build time is
left. Preload retains unbounded draining; black recovery frames keep the 12 ms
terrain allowance within a 16 ms work window.

Rotating publication exposed an ordering hazard: a backdrop updated before new
far terrain could keep the old shader cutout for one frame. Publication now
synchronizes that same cutout uniform immediately after installing the new
mesh. The regression uses real backdrop uniforms and both old/new scene groups.

Street footprints, clipping, street pockets, pavement indices and residential
planting can now prepare cooperatively. Shared caches publish complete values
atomically and support synchronous completion, suspended callers, cancellation
and retry after a failed producer. Completed plans retain the 256-entry limit;
private producers have a separate bounded cap. Civic paving still short-circuits
before street planning. Tree and garden builders retain synchronous compatibility
while their generator paths yield through cold planning.

Grass already computes distance to the same planned pavement. It now reuses a
proven clearance to omit repeated walk/path scans, while keeping civic checks,
road masks and all other exclusions in order. Unknown/boundary/negative hints
fall back to the ordinary query. Cancelled private grass builds return their
borrowed buffer.

This is a **soft cooperative budget**, not a hard 20 ms ceiling. One indivisible
operation, allocation or garbage collection can overrun it. Mandatory membership
and understory repacking, backdrop water allocation, and `BuildingKit.create`
with its reclamation callback still contain synchronous work. Pathological cache
pressure can synchronously drain a private plan, and fallback callers can rebuild
an evicted plan synchronously. These limits remain explicit.

## Output and functional checks

- The actual town grass tile keeps all 1,425 accepted roots and exact matrix,
  colour, variant and bounds data. The earlier controlled spatial-query probe
  saved about 8.7% CPU time; that component result does not predict game FPS.
- Four ordered city tiles retain exact geometry, metadata, lamps and resources.
- The original residential/building comparison retains 13 meshes, 9,182
  triangles, 660,372 geometry bytes, 337 plants and 20 trees, with the same
  callback/RNG order across 16 planner cases.
- Fake-clock tests exercise the actual World scheduler with six continuously
  busy queues, expired deadlines, force/preload, geometry parity, handoffs and
  upload ownership. They do not model garbage collection or GPU cost.
- Controller tests cover steady 40 FPS input, DPR 1/fractional/floor cases,
  60/90/120 Hz displays, mixed CPU/render load, hitches, resets and failed probes.
  A closed-loop synthetic pixel-cost model checks convergence above 50 Hz on a
  60 Hz schedule. It is a policy test, not a game performance result.

Settings now includes an optional **Show FPS** counter, off by default and saved
locally. It reports normal gameplay callback intervals over approximately one
second, including hitches. Paused/photo/recovery frames are excluded. It sends
no telemetry. The real settings toggle, persistence, layout and frame-count
math were checked in a UI-only browser fixture; its empty background is not a
full-game screenshot.

## Paced complete-world comparison

The matching CPU workloads use the same candidate harness against frozen
`540e1e9` and the candidate source tree. Position samples start on absolute
60 Hz deadlines, with the same path and update count. CPU update time excludes
pacing waits. Reports retain lateness, actual/nominal duration, completed work,
publication distance, missing coverage, queues, resource limits and hashes.
Late runs and paced waits offer different worker opportunities, which are
reported rather than assumed equal.

All four exclusive runs completed with unchanged source, matching atlas, path,
options and harness hash, no JavaScript/asset errors and the same 121-chunk cap.
These are single paired cloud runs using real World/assets/tree workers with no
renderer or physics. They cannot establish MacBook Pro FPS; the earlier unpaced
results are not substituted for this pair.

| Dense town, 701.5 m / 1,401 updates | Frozen first pass | Second pass |
| --- | ---: | ---: |
| Initial setup/preload | 51.8 s | 50.1 s |
| CPU update median | 8.4 ms | 7.8 ms |
| CPU update p95 | 15.1 ms | 10.7 ms |
| CPU update p99 | 30.1 ms | 16.1 ms |
| Maximum CPU update | 137.9 ms | 30.7 ms |
| Updates over 50 ms | 9 | 0 |
| Schedule starts late by more than one nominal frame | 171 | 15 |
| Chunks published during sweep/drain | 14 | 15 |
| Missing-tile sum over the same 25 checkpoints | 220 | 212 |
| Pending chunks after bounded drain | 69 | 69 |

Both town runs finish the bounded drain with 21 resident chunks and 15 missing
nearby tiles. Forest instance count/capacity and proxy geometry/resources match.
The candidate completes at least as much work and reduces typical/tail CPU
updates, but does not solve all town coverage or loading gaps.

| Cold destination, 773 m / 1,547 updates | Frozen first pass | Second pass |
| --- | ---: | ---: |
| Initial setup/preload | 30.4 s | 26.8 s |
| CPU update median | 6.6 ms | 6.8 ms |
| CPU update p95 | 11.1 ms | 9.6 ms |
| CPU update p99 | 16.4 ms | 14.2 ms |
| Maximum CPU update | 38.0 ms | 93.1 ms |
| Updates over 50 ms | 0 | 1 |
| Schedule starts late by more than one nominal frame | 5 | 29 |
| Chunks published during sweep/drain | 54 | 55 |
| Missing-tile sum over the same 28 checkpoints | 56 | 57 |
| Pending chunks after bounded drain | 32 | 31 |

The cold destination appears ready at the same 249.828 m admission point in
both runs, with no late admission updates. Final nearby coverage is complete;
the bounded drains still have distant work pending. Cold p95/p99 improve but
the maximum update, schedule tail and maximum drain update regress. Those
outliers remain unresolved; there is no evidence to assign them to garbage
collection. A hard 20 ms frame guarantee would be unsupported.

One exclusive full-game software smoke also initialized native WebGPU at the
actual dense town pose, completed three animation callbacks, reported zero
JavaScript/local-asset/device errors and zero recoveries, and kept 81 resident
chunks with none pending (121 cap). Both compositor screenshots were completely
black and were inspected/rejected. The runtime gate therefore passes only its
callback/error checks; **full-game visual verification did not pass**. Movement
was only .045 m, so the short smoke does not verify a driving route. Its software
frame intervals and different 320 by 240 viewport are not a hardware comparison.

## Verification and reproduction

The production build passed, and all **47 targeted checks passed**, with no
failures or timeouts. They include the six new checks, mirrors and post effects,
actual scenery identity/streaming, grass, trees, gardening, resource ownership,
lighting, interface settings, photography, cameras, vehicles and recovery.
The measured source digest stayed unchanged through validation. Profiling,
native capture and correctness suites ran in separate windows.

The five known full-suite baseline failures and atlas timeout from the previous
pass are retained in its report. Those full suites were not repeated or silently
classified as passing here. Complete logs remain under ignored
`artifacts/performance/50fps/validation/`.

```sh
# Exact same harness and route settings for both revisions:
PROFILE_PROJECT=/path/to/frozen-540e1e9 PROFILE_SCENARIO=town PROFILE_PACE_HZ=60 \
  node tools/profile-county-streaming.cjs town-baseline
PROFILE_SCENARIO=town PROFILE_PACE_HZ=60 \
  node tools/profile-county-streaming.cjs town-candidate
```

Use distinct `PROFILE_OUTPUT` directories. Run timing workloads serially without
other CPU/GPU tests. For native shadow primitives use
`GATE_FIXTURE=frame-view-shadow-fixture.js GATE_ONLY=frameViewShadows` with
`tools/webgpu/material-smoke.cjs`; select both old modules with
`GATE_MIRROR_BASELINE=540e1e9` and an optional verified
`GATE_MIRROR_BASELINE_ROOT=/path/to/frozen-540e1e9`. The comparator is
`tools/webgpu/compare-frame-view-shadows.mjs`.

Actual 50+ FPS qualification still requires matched town and cold-road drives
on the reported MacBook Pro at normal viewport/DPR, with at least three runs
per revision, inspected scenery, stable output pixels, motion and recoveries.
See [MAC-PROFILING.md](MAC-PROFILING.md). The FPS setting makes an initial
on-device check possible without developer tools.
