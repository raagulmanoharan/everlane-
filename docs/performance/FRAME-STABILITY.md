# Repeated stalls: cloud work and mixed rendering pressure

Baseline: `9ea0607e88392901a95a6cdf2e441ada5945aa74`, the deployed release.
Branch: `perf/sustained-frame-stability`. Date: 16 November 2026.

The reported machine is a 2025 MacBook Pro using Chrome. This environment has
only SwiftShader. These changes repair demonstrated rendering defects; they do
not establish a percentage improvement or qualify hardware FPS on that Mac.

## Investigation and scope

1. **Establish the baseline.** The checkout was clean and equal to `origin/main`.
   Existing bounded streaming, cancellation, upload-range and two-frame queue
   optimizations were retained. No atlas, world addresses or assets were replaced.
2. **Separate CPU construction from rendering.** A fresh 700 m town workload
   using real World/assets/workers but no renderer recorded no World.update over
   50 ms (maximum 27.4 ms). CPU sampling was enabled, so these are diagnostic
   timings, not FPS. The full renderer required a separate investigation.
3. **Measure actual render passes.** The native town frame submitted 764 draws
   and 3,348,891 triangles. Pass-level instrumentation identified unexpectedly
   expensive cloud work. Inspection of Three r187's native target handling
   established the scissor defect below.
4. **Repair only the demonstrated problems.** Keep existing geometry, lighting,
   material graphs, foliage density, fog and physics. Validate cloud raster bounds,
   pixels, adaptive policy, full-game rendering and a continuous control-driven trip.

## Cloud cache: bounded work now actually applies

`createCloudField()` divides its 1024 × 512, 64-step volume integration into 64
strips. It previously called `renderer.setScissor()` and `setScissorTest()`.
Those setters change the **canvas** state in native Three. When a render target
is bound, the renderer instead reads that target's viewport, scissor and flag.

Consequently every incremental update shaded the entire panorama, despite the
diagnostic counter reporting one strip. The fix sets the owned render target's
scissor and leaves the canvas state alone. The full viewport preserves UVs;
only raster coverage is restricted. Initial and explicit forced refreshes still
render the full panorama.

| Incremental cloud update | Before | After |
| --- | ---: | ---: |
| Rasterized pixels | 524,288 | 8,192 |
| Maximum ray integration steps | 33,554,432 | 524,288 |
| Rows touched | 512 | 8 |
| Cloud-cache storage | 12 MiB | 12 MiB |

This is **98.4375% less cloud raster work**, not a 98% game FPS improvement.
The complete panorama resolution, noise, lighting, integration samples, cadence
and three-buffer blending are unchanged.

A native GPU regression reads actual RGBA16F render targets. It verifies that
the first strip touches exactly eight rows and that the complete 64-strip result
is bit-for-bit identical to a full render at the same frozen inputs. The old
canvas-only scissor behavior fails the row-count assertion. Unit tests now model
native target ownership rather than incorrectly reading canvas scissor state.

## Mixed CPU/GPU load no longer disables adaptation

The render controller rejected all resolution adaptation whenever CPU callbacks
exceeded 18 ms. That also rejected mixed overload: for example, a 22 ms CPU
callback while the GPU holds up a 120 ms frame. Severe cases repeatedly reset
the controller as though they were inactive-tab gaps.

The existing bounded GPU queue now exposes a consumed-once pressure signal.
The controller accepts it only when the elapsed frame exceeds both twice the
target and 1.5 times the CPU duration. Confirmed severe GPU pressure shortens the
reaction/settling windows. Resolution changes remain at most 0.1 DPR per step;
the existing 0.75 floor, reflection tier, slow recovery and failed-probe backoff
remain intact. CPU-dominated hitches still hold resolution. Pausing, hiding,
gallery and capture discard stale pressure. No synchronous GPU waits or new
runtime timestamp readbacks were added.

Tests cover mixed load, CPU-dominated stalls, genuine single-digit GPU overload,
ordinary 60/90/120 Hz rendering, isolated hitches, resets and queue/device errors.
In the full native smoke the baseline stayed in repeated `gap` resets, while the
candidate recognized GPU backpressure and reduced its ratio from 1 to 0.9.

## Validation and limits

- Production build passed; Vite's existing large-chunk advisory remains.
- All 26 targeted regression checks passed. The exact list and results are in
  [the evidence file](frame-stability-evidence.json).
- The native cloud raster/readback gate passed with zero differing components.
- The full-game candidate completed three real animation/keyboard frames without
  JavaScript, local-asset, device-loss or recovery errors. Peak queued frames
  remained two. This is a rendering smoke, **not a completed rendered journey**.
- A separate continuous Jolt-controls test completed the 701.5 m town route
  (697.6 m progress, stopping within the harness's final 4 m tolerance), with
  zero recoveries, zero missing road/ground updates and zero missing nearby
  terrain checkpoints. All 87 road geometry checks passed. The pending work
  drained completely in 877 further updates; peak terrain residency was 97 of
  the existing 121-tile limit. No emergency collision rebuild occurred after
  initialization. This test used physics and streaming **without a renderer**;
  its 33.33 ms feedback was scripted pressure, not measured GPU performance.
- Initial actual town cockpit PNGs are byte-identical before/after:
  SHA-256 `52363c46687501b659c87377212bbe3e4fbf8282f5a864baf4126834a9ef8f66`.
  [Inspected gameplay capture](captures/frame-stability/town-cockpit.png), 320 × 240.
  This verifies the fixed view, not full-resolution visual parity everywhere.
- Software pass diagnostics recorded cloud samples of 2090.9 ms before and
  30.4 ms after. These single samples have different capture boundaries and are
  not a controlled hardware benchmark. Raster/readback validation is the primary
  evidence for reduced work. No total-game speedup is inferred from those timings.
- The original 24-frame CPU-traced native attempt timed out after six frames.
  It is retained as an incomplete run, not counted as a pass.
- The full repository suite was not rerun. Its existing `landmark-fidelity`
  baseline tolerance failure remains documented in
  [SUSTAINED-DRIVING.md](SUSTAINED-DRIVING.md).
- External radio services were intentionally excluded from local GPU smoke;
  service availability has not been requalified. Radio application code is unchanged.

Raw profiles and reports are retained under ignored
`artifacts/performance/stability/`. The committed evidence retains hashes,
checks, bounds and limitations without committing large profiling traces.

## Reproduction and remaining qualification

```sh
node tests/cloud-cache.mjs
node tests/render-budget.mjs
node tests/gpu-frame-queue.mjs
GATE_FIXTURE=cloud-strip-fixture.js GATE_ONLY=strips \
  node tools/webgpu/material-smoke.cjs

# Native Mac workload: use the same actual Chrome and viewport for each revision.
PROFILE_WIDTH=1280 PROFILE_HEIGHT=720 PROFILE_DPR=2 PROFILE_FRAMES=720 \
  node tools/profile-native-drive.cjs mac-stability-1
# Optional diagnostic runs; keep sampling separate from clean performance runs:
PROFILE_CPU_TRACE=1 node tools/profile-native-drive.cjs cpu-diagnostic
PROFILE_RENDER_BREAKDOWN=1 node tools/profile-native-drive.cjs pass-diagnostic
```

The next hardware gate is three matched town-arrival and sustained forest drives
on the user's Mac, using baseline `9ea0607` and this candidate. Compare p95/p99
frame intervals, frames over 50/100 ms, resolution, queue pressure, road coverage,
memory growth and completed travel. Continue profiling remaining first-use
shader/uploads or mirrors only when that evidence identifies them. The current
cloud diagnosis does not prove every reported stall has the same cause.

Rollback is a revert of this branch's commit; no saved-world migration or asset
rollback is required. Main and the live deployment are unchanged by this branch.
