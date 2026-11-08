# Streaming follow-up — 8 November 2026

## Baseline and scope

User device: 2025 MacBook Pro; browser/chip not specified. No hardware FPS claim.
Initial investigation started at main `4f48ad3`. The user then identified existing
optimization commits. Remote `codex/performance-frame-pacing` was three commits
ahead at `a46da7c`; all three are preserved as ancestors of this feature branch.
Main was still `4f48ad3` when checked. No main merge or deployment in this task.

The earlier opening-road experiment is historical investigation, **not** the
before measurement for this follow-up. Authoritative comparisons now start at
`a46da7c`. Its resolution controller, shadow sharing, cooperative planning,
shared 8 ms work window and dirty upload ranges are retained.

## Plan and acceptance

1. Freeze the user branch in `/tmp/everwild-perf-baseline`; retain the original
   experimental edits in a named Git stash and patch. Do not overwrite work.
2. Remove repeated leaf conversion, region key discovery and understory bound
   transformation. Preserve quantized attributes, root identities, density,
   materials, collision/road data and pending upload ownership.
3. Reuse bounded forest placement results and allow a finished nearby reserve
   to publish while the latest request remains queued. Discard remote results.
4. Prepare terrain before it enters view, using the existing overall work
   deadline and background fairness policy. Compare coverage and completed
   work alongside CPU tails; lower timing with fewer loaded assets is a fail.
5. Run matched town/cold-approach streaming workloads, targeted regressions,
   production build and native WebGPU validation. Reject blank captures and
   keep software GPU results separate from Mac frame-rate qualification.

## Recovery

Before this follow-up is committed, the preserved source baseline is `a46da7c`.
Revert the eventual follow-up commit to restore it; no atlas, address, save,
photography schema, dependency or licensed asset change is required.
The pre-integration experimental patch remains in the named stash
`Recoverable profiling candidate before incorporating user performance commits`.

## What changed, and why

The city workload was spending its construction budget repeatedly asking which
roads occupied the same space. A short CPU trace identified road membership,
clearance, projection and height queries as major costs. Adding a shorter
deadline alone left more missing terrain; the follow-up instead reduces this
work and measures actual construction progress.

| Files | Intervention | Correctness / resource guard |
| --- | --- | --- |
| `src/county-atlas.js` | Reject segments outside conservative envelopes before projection; reuse apron surface points for exclusion queries; cache region field keys. | Original projection arithmetic, order and tie decisions retained. Existing bounded caches retained. |
| `src/county-surface-context.js`, `src/road-paving.js` | Cache segment deltas/envelopes, skip projections that cannot improve clearance, remove temporary arrays from triangle height queries. | Same road surfaces, heights, bridge exclusions and collision data. |
| `src/botanical-runtime.js` | Decode canopy bytes with a direct typed-array loop. | Exhaustive byte-to-float equivalence; worker payloads and aligned normals unchanged. |
| `src/understory-batches.js`, `src/undergrowth.js` | Cache transformed spheres for explicitly immutable roots; union them during the existing instance selection. | Float32 rounding, tight bounds and wind padding match the old computation exactly. Mutable callers retain live bounds. Pending GPU upload ranges remain intact. |
| `src/forest-impostors.js` | Reuse overlapping tile placements. Publish a completed nearby reserve even if the viewer crossed into the next requested cell. | At most 625 cached placement tiles, unchanged two GPU buffers / 65,536-instance capacity. Remote stale results are discarded. Latest request stays queued; existing transition still applies. |
| `src/world-streaming.js` | Give out-of-view terrain up to 4 ms rather than waiting until it is close; urgent work remains 5 ms. | User's overall 8 ms cooperative window, background reserve and rotating queue fairness are unchanged. These are cooperative deadlines, not preemptive guarantees. |

A one-cell forest shift reuses 399 of 441 placement tiles: only 42 new tiles need
generation in the deterministic fixture. Native tree residency does not grow.
No foliage density, near-tree geometry, textures, lighting, reflection quality,
resolution floor, physics, locations or save formats were reduced or changed.

Memory is a tradeoff, not free: the new bounded CPU placement cache, per-root
spheres and scalar segment metadata retain additional data. Root spheres retire
with their terrain groups; the forest cache clears on disposal. GPU buffer
capacities and terrain residency limits are unchanged. No Mac memory claim.

An intermediate implementation used larger conservative understory spheres.
It was rejected in review because it could keep extra offscreen vegetation in
render/shadow passes. The final version produces exactly the old tight bounds.

## Matched measurements

Detailed local runs are in ignored `artifacts/perf-2026-11-08/`; the portable
[evidence summary](streaming-followup-evidence.json) retains source and harness
hashes, atlas identity, full path descriptions, options, results and limitations.
The unchanged `tools/profile-county-streaming.cjs` runs real production World,
assets and tree workers. It advances fixed-position samples on absolute 60 Hz
deadlines, with a bounded 600-update drain. **It does not render or run physics;
these are CPU streaming observations, not FPS or completed driving journeys.**

The frozen baseline is `a46da7c`, including all three user optimization commits.
Both versions use the same release atlas, routes, weather and harness. Final
candidate commands explicitly set `VITE_MEGASCANS_ASSET_BASE=` to match built-in
production props. The baseline worktree has no local environment override.
Tests, builds and native rendering did not run concurrently with these timings.

### Dense Mere City road: 701.5 m / 1,401 updates

| Metric | User branch, run 1 | User branch, run 2 | Final follow-up |
| --- | ---: | ---: | ---: |
| Startup / preload | 34.30 s | 34.43 s | 25.57 s |
| CPU world-update p95 | 9.2 ms | 9.4 ms | 9.1 ms |
| CPU world-update p99 | 11.9 ms | 12.9 ms | 11.9 ms |
| Maximum CPU update | 43.9 ms | 40.3 ms | 20.7 ms |
| Terrain chunks published, sweep + drain | 20 | 19 | 37 |
| Nearby missing-tile observations | 190 | 185 | 117 |
| Pending terrain after drain | 65 | 65 | 51 |
| Maximum resident terrain chunks | 81 | 81 | 82 |

The improvement is useful work completed, not a large change to median/p95.
Nearby missing-tile observations sum missing tiles at identical checkpoints;
they are not unique missing assets, pixel visibility or a count of visible pops.
The final city still has a backlog and **does not pass a no-pop-in acceptance
gate**. Shorter timing alone must never be treated as success if work falls behind.

### Cold North Meridian Observatory approach: 773 m / 1,547 updates

| Metric | User branch | Final follow-up |
| --- | ---: | ---: |
| Startup / preload | 19.67 s | 19.52 s |
| CPU world-update p95 | 8.3 ms | 8.3 ms |
| CPU world-update p99 | 9.5 ms | 9.8 ms |
| Maximum CPU update | 36.9 ms | 16.2 ms |
| Terrain chunks published, sweep + drain | 62 | 92 |
| Nearby missing-tile observations | 25 | 7 |
| Pending terrain after drain | 26 | 3 |
| Maximum resident terrain chunks | 85 | 91 |
| Site ready at the existing 250 m admission gate | Yes | Yes |

Additional completed terrain explains the higher actual residency; all runs stay
within the existing 121-chunk cap. The final cold route still has three pending
terrain chunks. Publishing the destination itself was already timely on the
user branch; no new claim is made for that gate.

### Variation and remaining risks

Single-run maxima are not guarantees. An earlier built-in-props candidate with
the wider understory bounds recorded a 58.8 ms cold update and a 44.7 ms update
with 39.6 ms inside understory work. Another exploratory town run recorded a
62.1 ms update including 57.9 ms in backdrop work. These historical observations
remain in the evidence; their causes are not asserted to be garbage collection.
The final bounds correction preserves culling, but is not proof that rare
stalls are eliminated. Main-thread generator steps cannot be preempted by the
cooperative deadline.

The next performance gate is repeated native runs on the user's Mac at the same
viewport, DPR and quality, using the existing [Mac profiling guide](MAC-PROFILING.md).
Compare frame-time tails, CPU and GPU timing, missing coverage, upload work,
steady-state memory and repeated trips together. If the remaining city backlog
persists, profile its still-expensive individual terrain/plant generator steps
and split or move the measured work off-thread. Increasing CPU budgets or hiding
missing geometry with stronger fog is not evidence of fixing that backlog.

## Validation

All **39 targeted checks passed**. They cover road membership/clearance and
contact, streaming pools and lifecycle, deterministic forest reuse and stale
work, botanical layout and upload ranges, immutable and mutable understory
transforms, authored-site staging, photography, cameras, controls, recovery,
mirrors, post effects and render budgeting. The exact check list is in the JSON
evidence. After the final bound correction, understory, vegetation uploads,
shared streaming budgets and forest progress checks were rerun and passed.

`VITE_MEGASCANS_ASSET_BASE= npm run build` passed in 8.29 s. The existing large
main-bundle warning remains. `git diff --check` passed. No new dependencies or
visual assets were introduced. No licensed scans are included in this commit.

These are targeted results, not a claim that the full repository suite is green.
Historical full-suite failures and the atlas timeout remain documented in
[FRAME-PACING.md](FRAME-PACING.md) and [TARGET-50-FPS.md](TARGET-50-FPS.md); those
suites were not rerun or relabeled as passing here.

The final source also passed a native full-world WebGPU smoke check, with
SwiftShader software rendering at 320 × 240. The actual nonwinter Mere City
cockpit, road, buildings and sky rendered; fenced GPU readbacks were nonblank
and the scene was visually inspected. No runtime, asset or device errors were
recorded. Source hashes match both final CPU measurements.

Actual captures: [before keyboard input](evidence/streaming-followup/town-before-driving.png)
and [after keyboard input](evidence/streaming-followup/town-after-driving.png).
These are **not before/after visual-quality comparisons**. The bounded run
observed three native frames and approximately 0.05 m of movement in 11.36 s on
the software adapter. It establishes rendering/input smoke coverage only, not
a completed drive, smooth gameplay, hardware FPS or reference-quality graphics.
Photo persistence and native controls have targeted regression coverage; a new
complete interactive gallery/radio/saved-session journey was not performed.

## Delivery

Feature branch: `perf/frame-pacing-streaming-2026-11-08`. Remote refs were fetched
again after implementation: main remained `4f48ad3`, and the user's optimization
branch remained `a46da7c`. No main merge or deployment in this task. Reverting
the follow-up commit restores the user's implementation intact.
