# Streaming throughput — 8 November 2026

## Scope and recovery

This continues the user's request to reduce stutters and abrupt scenery loading
on a 2025 MacBook Pro. The exact chip/browser remain unspecified. No Mac is
available in this cloud environment, so no hardware FPS claim is made.

The feature branch is `perf/streaming-throughput-2026-11-08`. Its initial frozen baseline
was `1ab8ed98dde8367c451d631be439ff77e2fbb5d6`, including the user's three
`codex/performance-frame-pacing` commits and the previous streaming follow-up.
Those optimizations are retained. Main was fetched before work and remained at
`4f48ad3`; the previous performance work has not reached that branch/live build.
The initial frozen checkout is `/tmp/everwild-streaming-v2-baseline`.

The final fetch found another user commit, `d8b7c26`, on
`codex/performance-frame-pacing`. It is integrated on this feature branch by
`e471cb8`, preserving the runtime cleanup, dashboard/driver work, shared upload
helper and retained photo optics. Main is unchanged. The final comparison
baseline combines `1ab8ed9` and `d8b7c26` without this pass's changes, in
`/tmp/everwild-throughput-integrated-baseline` (local merge `757dab5`). Recreate
that baseline by checking out `1ab8ed9` and merging `d8b7c26`; both source commits
are preserved in the delivered history. Revert implementation commit `40beef4`
to roll back only this pass, retaining the user's optimizations.

## Strategy

1. Measure how much scenery becomes ready within the existing work budget,
   alongside CPU frame-time tails. A fast update that leaves more empty tiles
   is not an improvement.
2. Trace the expensive work. Prefer removing repeated queries and rejecting
   impossible placements early over lowering density, texture quality or LODs.
3. Preserve the output: compare actual terrain attributes, grass transforms,
   colours, variants, tree identities and distant forest instance traits against
   the frozen implementation, including landmarks and River of Hills.
4. Keep additional memory bounded; verify ordering, clearances, cache eviction,
   lifecycle, water recovery behaviour and normal driving controls.
5. Run matched lightweight city/cold-approach streaming measurements, a build
   and actual native WebGPU smoke check. Preserve limitations and intermediate
   results; distinguish software rendering from hardware qualification.

## Observed bottleneck

A fresh 200 m diagnostic city sweep used the real production county and workers.
Its Chrome CPU trace showed approximately 2.98 s inclusive in grass construction,
1.94 s inclusive in surface clearance, 1.05 s in road membership, 0.93 s in nearest
road queries and 1.11 s in road exclusion. These overlap and must not be added.
The trace includes the bounded drain and has profiler overhead; it is diagnostic,
not an FPS benchmark. The report retains source locations and hashes.

Each grass root was scanning a coarse bucket containing many irrelevant road
segments. Some tested surface buckets contained 997 segments. A second expensive
path asked whether a point lay on a road before asking whether the county had
any water there. Forest placement also did terrain/signage work for roots later
excluded by building parcels.

## Implementation

| Files | Change | Guard |
| --- | --- | --- |
| `src/ordered-bounds-index.js` | Compact hierarchy over ordered immutable records; queries can tighten their search radius as better results are found. | Float64 bounds; contiguous traversal preserves original record and tie order. Exact geometry predicates still decide the result. |
| `src/county-atlas.js` | Use the hierarchy for road membership and nearest-road broad phases. | Same apron envelopes, projection math and candidate sorting. At most 128 cached indexes / 2 MiB of typed index buffers. Tiny/pathological buckets retain linear scans. |
| `src/county-surface-context.js` | Index cached road-clearance segments, tightening the search after each accepted result. | Same ground/deck height tests, pier support handling, signed clearance and 192-bucket cap. Additional typed index storage capped at 2 MiB. |
| `src/world.js` | Reject dry county hydrology before the boolean water query's road/apron exclusion scan. | Authored water retains first priority, sea-level zero remains valid, custom providers and legacy lakes keep their behaviour. The earlier `waterLevelAt` optimization is retained. |
| `src/tree-groves.js` | Reject county building footprints before terrain probes; test other exclusions before constructing expensive sign/street plans. | Same blueprints, seed, accepted roots, connected-grove pruning and resource limits. |

No render passes, asset density, foliage geometry, material quality, fog,
resolution floor, roads, destination addresses, photos or save formats change.
No new visual assets or dependencies are introduced. Built-in props are used;
no licensed scans are transferred or committed.

## Correctness evidence

- 3,021 synthetic nearest-clearance queries match a full linear scan exactly,
  including negative clearance and tie identity. The index visits about 3.7% of
  records in this controlled layout; this is not a claim of a 27× game speedup.
- 672 shipped-county membership queries cover city junction edges, decks and
  regional roads. Nearest results, complete projected fields and road exclusion
  match an independent reconstruction. 5,000 eviction queries preserve render
  cells and stay within both cache limits.
- 6,800 mixed-height surface queries match an independent full scalar scan,
  including signed clearance, apron wings, above/below-deck vegetation and
  rotated bridge footings. Eviction, clearing and rebuilding preserve results.
- Actual terrain/grass output matches byte for byte at seven city, lighthouse,
  observatory, Sad Hill and River of Hills tiles. All near/distant forest instance
  traits match across three real county reserve positions (2,433 / 2,819 / 2,487
  instances). This is an output comparison, not a rendered journey.
- The output-parity workload retained 186,032 bytes of atlas index buffers and
  496,980 bytes of surface index buffers at its end. These exclude ordinary JS
  object/Map overhead; each typed index pool has a 2 MiB cap. GPU limits are
  unchanged. New caches clear with their existing owner lifecycle.

Reproduce the output check with:

```sh
node tools/compare-groundcover-output.mjs /path/to/frozen-1ab8ed9 \
  artifacts/groundcover-forest-parity.json
```

## Measurement protocol

Detailed local evidence lives in ignored `artifacts/perf-throughput-2026-11-08/`.
Both sides run the same `tools/profile-county-streaming.cjs` with the same atlas,
route, nonwinter weather, 0.5 m steps, 60 Hz scheduled updates and 600-update drain.
All candidate runs explicitly set `VITE_MEGASCANS_ASSET_BASE=`; the frozen checkout
has no local environment override. Runs are serial, without concurrent tests,
builds or rendering.

The final pairs use `PROFILE_PHASE_TIMINGS=0`: time only the complete
`World.update`, without wrapping every generator step. This avoids charging
fine-grained diagnostic instrumentation against cooperative deadlines. The
existing detailed mode remains available for attribution. Do not compare a
lightweight candidate to an instrumented baseline. Reports record the option
and harness/source hashes.

These remain fixed-position CPU streaming workloads, **not physics journeys,
displayed FPS, pixel-visible pop counts or Mac GPU measurements**. Missing-tile
observations sum missing nearby tiles at identical checkpoints; they are not
unique missing assets. More completed work can increase actual residency while
remaining within the unchanged 121-chunk limit.

## Final integrated results

These comparisons include the latest user commit on **both** sides. One run of
each side/scenario used the same harness, source held stable throughout each
run, identical route/atlas/options and no application or asset errors. The
portable [evidence summary](streaming-throughput-evidence.json) retains hashes,
counts, route identities, tails and validation results.

| Measure | City baseline | City candidate | Observatory baseline | Observatory candidate |
| --- | ---: | ---: | ---: | ---: |
| Distance / scheduled updates | 701.5 m / 1,401 | same | 773.0 m / 1,547 | same |
| New chunks published during movement | 23 | 47 | 62 | 93 |
| New chunks published including bounded drain | 36 | 78 | 94 | 107 |
| Nearby missing-tile observations | 119 | 15 | 6 | 0 |
| Checkpoints with any nearby tile missing | 16 / 25 | 8 / 25 | 5 / 28 | 0 / 28 |
| Chunk work still pending after drain | 52 | 15 | 0 | 0 |
| Distant forest publications, including initial build | 1 | 4 | 5 | 6 |
| Peak resident chunks / 121 cap | 82 | 86 | 90 | 93 |
| Startup to prepared world | 28.71 s | 20.38 s | 19.18 s | 17.88 s |
| World.update p95 | 8.8 ms | 9.4 ms | 8.4 ms | 8.2 ms |
| World.update p99 | 11.8 ms | 12.9 ms | 10.5 ms | 9.6 ms |
| Maximum World.update | 36.5 ms | 24.5 ms | 20.5 ms | 18.9 ms |
| Updates over 16 ms | 3 | 6 | 3 | 1 |

The city published over twice as many new chunks and reduced missing-tile
observations by 87%, within the same streaming budget. Its final sampled nearby
area was complete, although 15 other chunk jobs remained. The cold observatory
approach reached zero sampled nearby holes. Both sides completed its chunk/tree
drain; the forest reserve still reported pending work. The observatory itself
was published at the same point, about 250 m from its bounds, on both sides.

This is a throughput improvement, **not a demonstrated universal frame-time
improvement**. City p95/p99 are slightly higher, with six updates over 16 ms
versus three. The cold approach's tails improve in this pair. Single-run maxima
are not guarantees. CPU budgets are unchanged; cooperative scheduling advances
more work when individual tasks get cheaper.

The proxy also records publications within 150 m: city 24 → 24, observatory
7 → 0. These counts do not establish whether a publication was visible through
fog. Together with the remaining city backlog, they prohibit claiming that all
pop-in is solved. GPU uploads, rendering cost, driver compilation, GC and other
game systems can still produce stalls. More scenery actually becoming ready
also means more scenery can be rendered; GPU performance needs its own hardware
measurement.

### Historical evidence

The earlier `light-*` pair, before incoming commit `d8b7c26`, showed the same
city throughput trend: 37 → 80 publications and 118 → 11 missing-tile
observations. Its cold candidate had three isolated slow updates versus none
in that baseline. Those complete summaries remain in the JSON; they are not
substituted for the final integrated pair above.

Earlier instrumented city runs remain locally as `baseline-town`,
`indexed-town` and `dry-gate-town`. They used different instrumentation or
incomplete changes and are diagnostic history only. `diagnostic-town` retains
the CPU trace. The earlier native smoke is retained under `native-candidate`;
the final combined source is checked separately under `integrated-native-candidate`.

Reproduce each pair from the candidate checkout, with the appropriate frozen baseline:

```sh
VITE_MEGASCANS_ASSET_BASE= PROFILE_PROJECT=/path/to/frozen-baseline \
  PROFILE_SCENARIO=town PROFILE_PACE_HZ=60 PROFILE_PHASE_TIMINGS=0 \
  node tools/profile-county-streaming.cjs baseline-town
VITE_MEGASCANS_ASSET_BASE= PROFILE_SCENARIO=town PROFILE_PACE_HZ=60 \
  PROFILE_PHASE_TIMINGS=0 node tools/profile-county-streaming.cjs candidate-town
```

Repeat with `PROFILE_SCENARIO=cold-site` and separate labels. The harness defaults
to the North Meridian Observatory approach. Keep tests/builds and other browser
runs out of the measurement window.

## Validation and remaining gates

All 38 targeted checks passed on the combined source, including the incoming
runtime tests and shared upload-range regressions. They cover the hierarchy and actual-county query
parity, surface/water exclusions, terrain seams and paving, forest/grass output,
streaming/lifecycle, vehicle handling and controls, recovery readiness, camera
controls, photograph storage, postprocessing and wet reflections. See the JSON
for exact test names. These checks do not amount to a complete rendered journey
or verification of every location. The earlier broad-suite failures recorded in
[the preceding report](FRAME-PACING.md) were not weakened or relabelled as passes.

The production build passed with `VITE_MEGASCANS_ASSET_BASE=` (built-in props).
Vite's existing large-chunk warning remains. The source-audit self-test also
passed; the current audit reports 307 source modules, 301 production-reachable,
zero unused imports and zero unsupported dynamic imports. The six independent
modules retained by the incoming audit are still retained.

Hardware qualification remains open: collect at least three matched runs of
the baseline and candidate on the actual MacBook/browser, with the same route,
resolution, DPR and power mode. Use [the native town profiler](MAC-PROFILING.md#dense-town-workload),
checking rendered frame intervals alongside actual travel, CPU/GPU timing,
pending scenery and output pixels. This cloud has only a software GPU. No
hardware FPS parity, complete drive or universal absence of pop-in is claimed.

The actual native WebGPU game smoke passed on SwiftShader at 320×240, using
the released Mere City street and native cockpit camera in nonwinter weather.
Three animation frames responded to the accelerator, moving approximately
0.044 m without recovery, recorded application/asset errors or device loss.
Both explicit GPU-readback captures were inspected: the wet street, buildings,
vegetation, sky and dashboard render. This is a short functional check, **not a
completed driving journey or an FPS/visual-quality comparison**. External HTTPS
was deliberately stubbed; internet radio streaming was not tested or classified
as an application failure.

![Actual native cockpit smoke capture; 320×240 software renderer, not a performance comparison](captures/streaming-throughput/native-cockpit.png)

All final profiles and the native check share source digest
`71b0963f62cedfa7e8a52abe878592b872e462b4ed031eedb00ec376ff22fb13`.
This harness hashes sorted relative `src` paths followed directly by file bytes;
its convention differs from the incoming redundancy audit. Source remained
unchanged during measurement. Exact output parity was rerun against the combined
baseline and passed.

Implementation is committed as `40beef4`; `e471cb8` incorporates the incoming
`d8b7c26` into this feature branch. The final fetch still found main at `4f48ad3`
and the user's performance branch at `d8b7c26`. The branch and this evidence are
saved to Git. No merge to main or production deployment was performed. The live
application therefore does not yet contain this performance work.
