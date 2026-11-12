# Asset visibility stalls — 12 November 2026

## Baseline and scope

Reported on a 2025 MacBook Pro in Chrome: assets entering view cause choking;
earlier reports recover after loading. This pass starts from live/main
`29d7653713a53f3420f33ebbbe125b192b26ae7f`, on the independent feature branch
`feature/asset-visibility-pacing-2026-11-12`. Existing town scheduling, partial
upload ranges, mirror depth alignment, fog and quality controls are retained.
The unmerged road/engine feature remains separately saved at `34e77f0`.

Recoverable source baseline: detached worktree
`/tmp/everwild-asset-visibility-baseline`. No atlas rebake or save migration.
Rollback is a revert of this performance change. No merge or deployment in this
task, and no licensed props or new dependencies.

## Plan and acceptance

1. Reproduce loading with the released Mere City atlas and inspect native
   WebGPU uploads separately from CPU-only generation.
2. Repair demonstrated redundant transfers without reducing foliage, geometry,
   material quality, fog, lights, mirrors, render distance or physical access.
3. Bound cold tree-page allocations without resizing/compacting live geometry.
4. Validate real native attribute admission, dirty ranges, recycled roots,
   array swaps, LOD transitions, repeated reserve trips and disposal. Compare
   exact geometry/transforms and native draw work against the frozen baseline.
5. Compare matched CPU streaming work and coverage; run native full-scene
   captures, targeted regressions and production build. Software rendering is
   correctness evidence, not a Mac frame-rate measurement.

## Demonstrated causes

The fresh diagnostic town sweep recorded a 102.5 ms update and a sampled
52 ms continuous garbage-collection interval. It retained 438,319,104 bytes in
native-tree CPU geometry pages after the sweep and drain. This is diagnostic
evidence with instrumentation overhead, not the uninstrumented A/B result or a
claim that every stall shares that cause.

More directly, the native game wrote about 21.5 MB of buffers every frame even
with settled scenery and no new shader pipelines. Three r187's
`renderers/common/Attributes.js` uploads an attribute when its version changes
**or its usage is DynamicDrawUsage**. Our grass, understory and forest reserves
used that flag although their actual mutations already carried explicit
versions and dirty ranges. After the first view consumed a dirty range, later
shadow/mirror/main passes resent entire unchanged buffers. Shader-driven wind
does not require these CPU transfers.

Earlier upload tests used the real byte writer but a test-only version gate;
that bypassed the very behavior causing the redundant transfers. The tests now
use Three's actual `Attributes` manager before its native WebGPU writer.

## Changes

- `world-resources.js`, `understory-batches.js`, `groundcover-detail.js`,
  `forest-impostors.js`: versioned static usage for placement data. Real
  changes retain their existing `needsUpdate` and partial ranges. Wind and
  fading remain GPU shader animation. No global Three patches.
- `botanical-runtime.js`: each new multi-draw tree page targets at most 8 MiB
  using its actual aligned vertex layout and index capacity. A single larger
  genome remains intact. Existing free-slot reuse, disposal and upper vertex/
  index limits remain; live pages never compact or resize.
- `tests/vegetation-upload-ranges.mjs`: test the real admission policy across
  repeated views, readiness changes, transitions, buffer swaps and recycled
  grass, checking actual stored GPU bytes with a recorded queue.
- `tools/benchmark-tree-residency.mjs`: deterministic production geometry and
  recycling test, hashing live vertices, indices, transforms, reveal timestamps
  and visibility, plus actual culled multi-draw ranges.
- `tools/profile-native-drive.cjs`: bounded large-transfer counters help
  distinguish attribute traffic from ordinary uniform updates.

Smaller pages are a tradeoff: there are more page objects and some additional
binding bookkeeping. They do not add trees or per-genome draws. Acceptance
includes native draw/triangle counts and retained resource comparisons, not
just smaller allocations.

## Results

All five steps above are complete within the available software-rendered test
environment. [Portable evidence](asset-visibility-evidence.json) records source
and harness hashes, the released atlas, exact scenario, resource counts and
checks. Raw local traces remain under ignored `artifacts/asset-visibility/`.

### Native WebGPU, actual full game

Fixed dense Mere City cockpit, nonwinter overcast, 320×240, SwiftShader. The
page-only intermediate isolates the version-policy change with the same updated
harness and three-frame trace. Original baseline has four frames and the older
harness without the diagnostic large-write histogram; byte counting is unchanged.
No timings from this software GPU qualify hardware FPS.

| Metric | Original baseline | Final |
| --- | ---: | ---: |
| Repeated buffer bytes, last observed frame | 21,504,312 | 58,512 |
| Cumulative mapped-buffer allocation bytes through initial view | 358,918,600 | 312,691,144 |
| Initial draw calls | 879 | 879 |
| Initial triangles | 3,458,147 | 3,458,147 |
| Initial resident terrain chunks | 81 | 81 |
| New render pipelines during measured frames | 0 | 0 |
| Runtime/device/local asset errors | 0 | 0 |

The page-only intermediate still wrote 21,505,168 bytes on its third frame;
removing unconditional foliage transfers accounts for the fall to 58,512 bytes.
That is **99.7% fewer buffer-transfer bytes in this settled view**, not a 99.7%
frame-rate improvement. Textures and ordinary uniforms still update as needed.
Cold asset arrivals still have legitimate allocation/upload work.

The final native trace moved about 0.049 m under keyboard controls, with no
recovery. It is a rendering/input smoke check, **not a completed driving journey**.
Both initial captures were inspected and are byte-identical, retaining the same
scene, materials and wet gloomy lighting at this fixed pose. These small captures
are not a new visual-quality review.

| Before: actual gameplay | After: actual gameplay |
| --- | --- |
| ![Baseline cockpit](evidence/asset-visibility/before.png) | ![Candidate cockpit](evidence/asset-visibility/after.png) |

### Deterministic repeated loading

The 96-tree fixture replaces 24 trees per trip for eight trips. Live geometry,
indices, transforms, visibility, shadow flags, reveal times and culled draw
ranges match exactly in every snapshot. Both versions emit 192 per-genome
draws. All pages release at the end; no live compaction or resize occurs.

| Metric | Before | After |
| --- | ---: | ---: |
| Largest new tree admission (bark plus foliage pages) | 32,636,928 bytes | 16,544,768 bytes |
| Peak retained geometry-page bytes | 148,016,128 | 108,631,040 |
| Cumulative allocated page bytes | 173,837,312 | 124,896,256 |
| Page objects at settled checkpoints | 15 | 18 |

Native attribute-policy tests additionally compare 18 semantic snapshots to the
baseline. Across their unchanged-view/handoff/next-pass probes, redundant writes
fall from 20,221,312 bytes to zero. Changed GPU prefixes and pending writes outside
a subsequently shrunken prefix still match the actual CPU data, including a
full 65,536-instance forest reserve.

### CPU streaming proxy

One sequential matched before/after pair: real World/assets/workers, released
Mere City route, 400 m, 801 position samples at 60 Hz, then 600 drain updates.
No CPU profiler or method wrappers for these comparisons, no concurrent builds
or rendering. This is **not rendered gameplay or FPS**.

| Metric | Before | After |
| --- | ---: | ---: |
| World-update p95 | 11.2 ms | 10.1 ms |
| World-update p99 | 28.4 ms | 15.4 ms |
| Maximum update | 141.5 ms | 74.6 ms |
| Updates above 16.67 ms | 18 | 6 |
| Nearby terrain missing at sampled checkpoints | 3 | 0 |
| Chunks published while moving | 17 | 20 |
| Pending terrain after bounded drain | 17 | 12 |
| Maximum resident chunks (cap 121) | 85 | 86 |

The candidate completed more work, rather than obtaining lower times by leaving
more nearby geometry missing. Both versions still have unfinished distant work
after the bounded drain. The 74.6 ms maximum is a remaining stall, and single-run
tails vary. Do not treat these results as proof that all hitches or pop-in are
eliminated. GPU admission pacing across complete high-speed town arrivals and
repeated hardware journeys remain the next validation gate.

## Validation and delivery

All 28 targeted checks passed: native foliage transfer/range policy, botanical
page bounds/layout/reuse, worker queues, paired LODs, understory, groundcover,
forest handoffs and progress, streaming pool/budget/publication/lifecycle,
camera behavior, mirrors, postprocessing, controls, photography persistence,
radio control logic and recovery readiness. Exact check names are in the
evidence. This is not a claim that the entire repository test suite was run.

`VITE_MEGASCANS_ASSET_BASE= npm run build` passed in 11.63 s. The existing large
main-chunk warning remains. Native final source remained unchanged during the
capture/trace, with no renderer or local asset errors. External radio services
were intentionally blocked by the local harness; no live station availability
claim is made. No new complete interactive gallery/radio journey was performed.

Feature branch only; no merge/deployment. Saved photographs, destination IDs,
atlas data, driving behavior and the separate road/audio branch are untouched.
Use [MAC-PROFILING.md](MAC-PROFILING.md) for the remaining hardware frame-pacing
gate on the user's Chrome/Mac, at matched resolution, route and power mode.
