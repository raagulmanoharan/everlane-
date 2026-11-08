# Frame pacing and streamed scenery

Baseline: `4f48ad3`. Reported device: Mac Pro; towns and general driving.

This records the first pass. The subsequent 50+ FPS work and the corrected
device description (2025 MacBook Pro) are in [TARGET-50-FPS.md](TARGET-50-FPS.md).

## What the work targets

A 60 Hz frame has 16.7 ms available. CPU simulation, world construction and
render submission must avoid long blocking calls; the GPU must also finish
its work on time. Improving average throughput alone can leave conspicuous
stalls and late scenery. This pass measures these mechanisms separately.

The older `profile-streaming.cjs` constructs a legacy generated world. The new
`profile-county-streaming.cjs` loads the actual released atlas, assets and tree
workers. Its fixed-position sweep isolates CPU streaming; it does not render
or drive a physics vehicle and cannot establish desktop FPS.

Machine-readable run summaries, source hashes and atlas identity are retained
in [frame-pacing-evidence.json](frame-pacing-evidence.json). Detailed run bundles
remain under ignored `artifacts/performance/` directories.

## Measured causes

- On a 773 m cold approach to North Meridian, 1,547 world updates had an
  8.0 ms median, 12.7 ms p95, 20.2 ms p99 and 196.2 ms maximum. The largest
  update contained 175.2 ms of synchronous destination construction. The
  original sweep also recorded incomplete nearby coverage; timings must be
  read alongside completed work, queues and publication distances.
- Native Three r187 controls shadow refresh through each light's
  `shadow.autoUpdate`/`needsUpdate`. The old renderer-level switch did not stop
  mirror shadow refreshes. With three visible mirror apertures, the native
  fixture observed four sun-shadow renders and four scene-transform walks,
  including the main view. Two visible mirrors produce a different count;
  these figures are not a whole-game speedup percentage.
- Understory and forest instance updates marked full reserved buffers dirty.
  The native attribute writer supports ranges, including interleaved data.
  Ranges must retain earlier writes until the renderer consumes them.
- Normalized three-component integer normals have no corresponding native
  WebGPU vertex format. Three pads these to four components. On mutable tree
  pages its update path reformats the entire page before considering the
  small changed range, creating avoidable allocations and per-vertex work.
- Dense-town height queries spent substantial time repeatedly promoting
  cached render records in the LRU. The height calculation only needed the
  planar junction apron, while the full record also owns pavement, crown,
  rail and material data.
- A later complete-world trace exposed the largest remaining town cost:
  grass construction consumed 114.0 seconds inclusive of a 161.85-second
  startup profile. Actual initial preload took 148.7 seconds; assets, road
  indices and path selection completed in under 8.1 seconds. Grass also
  consumed 12.92 seconds inclusive of a 28.04-second sweep/drain trace.
  Repeated water, road-clearance and exclusion queries created detailed road
  projections and evaluated road crowns for large numbers of rejected points.
  This complete-world result takes precedence over a smaller road-only probe.

## Implementation

Destination templates record primitive commands and execute them cooperatively.
Preparation begins within the existing 380 m retention band; complete instances
and gardens are admitted at the existing 250 m boundary. The distant recognition
shell remains until admission. Collider metadata can be prepared independently
of visual geometry. Preparation, cancellation, preload and recovery readiness
share the same ownership rules as terrain streaming.

Mirrors share current-pose shadow updates and one world-transform traversal
across their apertures. The main view retains its ordinary update. Per-camera
culling, LOD and render callbacks still run, and all scoped flags are restored
on failure. Mirrors and the main camera use different layer masks, so the main
view needs its own shadow update.

Vegetation uploads mark touched prefixes, preserving pending writes across
multiple updates and inactive-buffer handoffs. Initial buffer allocations and
instance capacities stay the same.

Mutable tree pages use integer normals aligned once at geometry creation.
Their GPU allocation and decoded XYZ values stay the same. Persistent CPU
arrays include padding that previously existed in repeated temporary arrays;
total CPU memory must not be described as unchanged. Static plant geometry
keeps its compact layout.

Height queries use minimal immutable apron records in the existing shared
4096-entry cache. Query hits avoid LRU promotion; render records keep their
existing behavior. Apron geometry, triangulated heights, bridge selection,
rendered roads and cache capacity remain unchanged.

County road membership rejects out-of-width samples before calculating full
crowned-surface records. County water queries check the immutable hydrology
before asking for roads on dry land, while authored basins keep priority. Grass
reuses its already calculated height-1 road clearance only when that value
proves the same positive-margin exclusion false. Unknown, boundary, negative
and NaN inputs retain the full test. These gates preserve the original
selection, heights and placement bytes.

Road cutters share point-array bounds only within one chunk build. Mutable
generic paving callers remain uncached. Cooperative paving yields between
groups of 16 cutters without changing polygon order or clipping arithmetic.

## Component evidence

These comparisons use actual game modules and the pinned native Three writer.
The upload tests record the GPU queue instead of claiming hardware timings.

| Workload | Baseline | Candidate |
| --- | ---: | ---: |
| Three mirror apertures plus main: sun shadow submissions | 4 | 2 |
| Same fixture: full scene-transform walks | 4 | 2 |
| Eight dirty vertices in a 524,288-vertex tree page: vertices reformatted across both normal attributes | 1,048,576 | 0 |
| Same paired normal-writer CPU diagnostic, median | 115.56 ms | 0.004 ms |
| Understory growth fixture: subsequent upload bytes | 262,144 | 512 |
| 256-card forest growth fixture: subsequent upload bytes | 3,407,872 | 13,312 |
| Actual-city terrain/material query workload | 6,377 ms | 4,709 ms |
| Ordered four-tile junction-road build, median | 2,918.5 ms | 996.0 ms |
| Actual town grass tile: full road projections, original versus combined query gates | 4,798,723 | 5,043 |
| Same tile: redundant road-exclusion calls after known-clearance reuse | 5,497 | 0 |

The mirror fixture has exact matching target pixels, including visible-shadow
controls, moving poses, manual requests and failure recovery. Tree rendering
matches for dry, wet, snow and slot replacement. Eighteen vegetation snapshots
match, including pending writes, mutable matrices and buffer handoffs.

All 12 stored destination templates and 12 billboards match the original
geometry, material, collider, plant and light fingerprints: 865,819 triangles,
24.27 MB geometry, 1.968 MB instances, 54 materials and 28 textures.

The city-query comparison matches 120,150 Float64 terrain/material values
byte-for-byte, plus 13,756 boundary/bridge queries, eviction probes and 347
render records. Component gains do not predict a whole-game FPS percentage.

The aligned-tree batching fixture increases persistent CPU arrays from
21,430,272 to 23,003,136 bytes: +1,572,864 bytes, or 7.34%. Native GPU capacity
is unchanged, and repeated whole-page conversion arrays are removed. This is
an explicit storage-versus-repeated-work tradeoff.

## Complete-world results and limits

Implementation commit: `cb7c699b4a9a3be9aeddefca83d27177e1f55470`. Profiles were captured before
committing; the exact measured `src/` tree is retained in that commit. Its digest is
`5b2b0af8144dd4e61680b816423d590d592fe165a710cf27d2635bb2ee437c12`.
The following are single untraced runs in cloud Chromium. They use the same
released atlas, path, update count, worker-yield schedule and resident cap.
They are CPU streaming stress tests, with unpaced position updates and no
renderer or physics. Wall-clock travel speed and work completed can differ.
They do not measure player frame rates or establish a repeatable percentage
gain on a Mac Pro. The baseline predates the extra destination-slice observers;
those observers are outside initial preload and do not explain its reduction.

| Dense Mere City street, 701.5 m / 1,401 updates | Baseline | Final candidate |
| --- | ---: | ---: |
| Initial preload/startup | 171.7 s | 87.6 s |
| CPU update median | 10.1 ms | 9.2 ms |
| CPU update p95 | 21.3 ms | 18.7 ms |
| CPU update p99 | 28.7 ms | 29.4 ms |
| Maximum CPU update | 52.5 ms | 523.2 ms |
| Updates above 16.67 ms | 168 | 109 |
| Published chunks during sweep and bounded drain | 5 | 10 |
| Pending chunks after bounded drain | 76 | 72 |
| Sum of missing nearby tiles across the same 24 checkpoints | 244 | 219 |

Town startup improved substantially and more chunks completed. Long-tail
latency and coverage remain unresolved: the largest candidate slice spent
520.1 ms in `buildChunk.next()`. Current observers cannot distinguish its
unwrapped grass/street/detail/merge work from allocation or scheduling pauses.
There is no evidence to assign that outlier to garbage collection. Cooperative
deadlines apply between slices, so one expensive slice can still block a frame.
Both runs published chunks late under this stress workload.

| North Meridian cold approach, 773 m / 1,547 updates | Baseline | Final candidate |
| --- | ---: | ---: |
| Initial preload/startup | 37.5 s | 48.4 s |
| CPU update p95 | 12.7 ms | 16.6 ms |
| CPU update p99 | 20.2 ms | 31.0 ms |
| Maximum CPU update | 196.2 ms | 425.2 ms |
| Sum of missing nearby tiles across matching checkpoints | 136 | 139 |
| Pending chunks after bounded drain | 44 | 44 |

Destination preparation itself changed from a 175.2 ms synchronous build to
687 cooperative steps, with a 17.2 ms maximum measured template step. It was
ready 317.3 m from the bounds and appeared at the unchanged 249.8 m admission
point with no admission gap. This does **not** make the whole approach faster:
the final run was slower, with a 259.7 ms backdrop update plus a 119 ms proxy
update in one frame and a separate 255.5 ms understory update. These outliers
remain visible in the evidence rather than being replaced by earlier, more
favorable candidate runs.

The actual full game also initialized at a dense released town street using
native WebGPU, with 81 resident chunks and no JavaScript, local asset or device
errors. The cloud adapter was SwiftShader. The first submitted command stream
reported 1,264 draw calls and 4,978,284 triangles at 640 by 360 pixels. The
explicit GPU capture/readback exceeded its 60 s bound, so that attempt produced
no screenshot or driving trace and did not pass native visual verification.
Initialization and command counts do not prove that a displayed frame completed.

One final visual-only attempt at 320 by 240 pixels used compositor capture
instead of the explicit GPU fence/readback. It ran while correctness suites
were active, is marked ineligible for performance comparison, and reached its
bounded boot timeout before capture or driving. It also recorded no JavaScript
or local asset errors. No full-town screenshot was produced by either attempt.

Native component captures were inspected, and raster comparisons passed for
mirrors and tree normal layouts. A complete town capture and a matched hardware
drive remain necessary. This branch removes measured redundant work; it does
not establish smooth hardware FPS or resolve all abrupt scenery loading.

The next acceptance gate is a matched Mac Pro drive at normal play dimensions,
covering the dense town and a cold destination approach, with at least three
runs per revision. Record displayed frame intervals, CPU callbacks, GPU timings
when available, motion, recoveries and publication distances together. If long
CPU slices reproduce, instrument the remaining grass, street planning, discovery
and merge stages before moving that specific work into bounded tasks or workers.
If GPU time dominates, use the native pass counters to identify the expensive
view or shader before changing visual quality. Coverage must improve alongside
frame tails; reducing completed scenery is not an optimization pass.

## Validation

The production build passed. All 11 added optimization checks passed, along
with the existing batching, mirror and integration checks affected by the
change. The integration fixture now finishes cooperative preparation before
asserting residency and pooled lighting; its original assertions remain intact.

Across 131 quick checks, 126 passed, four failed and one was incomplete. Each
of the four failures also reproduced in the frozen original `4f48ad3` checkout
with the same test file and dependencies:

| Check | Baseline-reproduced failure |
| --- | --- |
| `county-rail-safety` | Missing ignored `artifacts/fidelity-execution-2026-11-04/replay-inputs.json` |
| `badlands-ecology` | Missing ignored `captures/final5-matched/capture-07-08-09-10.json` under the same artifact root |
| `landmark-fidelity` | `keeper_pier:main` road support assertion, value `0.050354655921580616` |
| `road-profile` | Tyre contact with the raised surface at x = 7.6 |

`county-atlas` did not finish within the ten-minute per-check limit. It produced
no assertion result and remains unverified; its timeout was not attributed to
the baseline or classified as a pass. The original `npm test` stop and subsequent
individual-check results are preserved under `artifacts/performance/validation/`.

The world suite completed all 11 checks: ten passed and `road-safety` failed.
Its rollover fixture expects recovery after 90 simulation steps; the same
unchanged test failed at the same assertion in the original `4f48ad3` checkout.
The full, unfiltered `discovery-detours` check passed all 96 traversals,
covering 48.437 km at seed `-379914100`. This verifies driving/collider behavior,
not displayed frame rates. No baseline failure was relaxed to obtain a pass.

## Reproduction

Install the pinned dependencies with `npm ci`. The optional browser tools need
Playwright and Chromium; `PLAYWRIGHT_MODULE` and `CHROMIUM_PATH` can select local
installations. Profiles write ignored artifacts.

Portable component checks and diagnostics:

```sh
node tests/vegetation-upload-ranges.mjs
node tools/benchmark-botanical-uploads.mjs --vertices=524288 --iterations=5
PROFILE_BASELINE=4f48ad3 node tools/profile-authored-streaming.mjs
```

The native diagnostic fixtures can be selected with
`GATE_FIXTURE=mirror-shadow-fixture.js GATE_ONLY=mirrorShadows` or
`GATE_FIXTURE=packed-normal-fixture.js GATE_ONLY=packedNormals` when running
`node tools/webgpu/material-smoke.cjs` in the cloud software-graphics setup.
`GATE_MIRROR_BASELINE=4f48ad3` selects the original mirror module, and
`CAPTURE_OUTPUT` keeps each run separate. Compare the mirror report files with
`node tools/webgpu/compare-mirror-frames.mjs before/report.json after/report.json`.
These primitives are diagnostic scenes, not full-game captures or hardware
performance qualification.

Complete-world CPU workloads:

```sh
node tools/profile-county-streaming.cjs cold-candidate
PROFILE_SCENARIO=town node tools/profile-county-streaming.cjs town-candidate
PROFILE_PROJECT=/path/to/frozen-baseline node tools/profile-county-streaming.cjs cold-baseline
PROFILE_PROJECT=/path/to/frozen-baseline PROFILE_SCENARIO=town node tools/profile-county-streaming.cjs town-baseline
```

Compare the same source-independent scenario, atlas hash, path, update count,
worker yield schedule and instrumentation. A faster time-budgeted run can
finish more work; a lower percentile with fewer completed chunks is insufficient.

Use the native driving tools and [Mac profiling guide](MAC-PROFILING.md) on the
target computer for hardware frame intervals and GPU timings. Cloud Chromium
uses software graphics. Native fixture counts, exact raster comparisons and
these CPU timings do not establish Mac Pro FPS.
