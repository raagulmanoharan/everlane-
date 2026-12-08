# Sustained driving performance — work in progress

Checkpoint: 8 December 2026. Branch: `perf/sustained-driving-budget`.
Baseline: `be907a0f9f4e53ed515f9e4d2e3f47d35ed5743a`.

The user still reports FPS drops after the shadow and presentation fixes. Those
fixes are retained, but their parked-frame reduction did not establish sustained
driving performance. Main was fetched at the start: this branch contains all of
main and is 28 commits ahead, with no main-only commits. Existing work is intact.

## Acceptance and work order

| State | Work | Acceptance |
|---|---|---|
| Complete | Recoverable source checkpoint and first fresh town trace | Stable source digest; exact revision, method and limitations recorded |
| In progress | Attribute sustained stalls across streaming, physics, rendering and memory | Repeatable routes; distinguish CPU hitches, GPU work and first-use uploads; compare equal work/coverage |
| Pending | Remove the largest loading and allocation bottlenecks | Fewer long tasks on repeated matched drives; no missing road/collision coverage or growing unfinished queues |
| Pending | Reduce invisible grass/terrain work across main and mirror views | Conservative visibility; preserve silhouettes, density, wind, photo framing and resolution; native image checks |
| Pending | Bound first-use uploads and recurring allocation | No uncontrolled publication bursts; stable resource counts on repeated travel |
| Pending | Validate complete journeys and visual clarity | Ordinary controls, both directions, cockpit/chase, town/forest/night/rain; camera, photo persistence and radio checks |
| Pending | Hardware performance qualification | Fixed resolution/routes; frame-time percentiles, hitch frequency and memory over 20–30 minutes on real GPU browsers |

The implementation goal is predictable frame cost, rather than repeatedly
lowering resolution. A 60 Hz presentation has 16.67 ms for a frame; streaming
alone must not consume that allowance. This is a design budget, not a measured
hardware FPS promise. Do not relax coverage, collision or image-quality gates
to improve a timing number.

## Fresh observations

[Town baseline evidence](evidence/sustained-driving/baseline-town.json) uses the
real county, assets, tree workers, Jolt controls and native camera transforms.
It **does not render the scene**. Chrome's CPU profiler and inclusive method
instrumentation were enabled, so timing comparisons require matched settings.

- Continuous town drive completed approximately 598 m of a 602 m route in
  4,386 simulation steps, without recovery. Cockpit/chase transformations were
  exercised. Road and nearby terrain coverage checks passed.
- World updates: p50 5.8 ms, p95 9.5 ms, p99 17.5 ms, maximum 102.3 ms.
  There were 48 updates above 16.67 ms and two above 50 ms.
- The worst update spent 101.8 ms inside chunk construction. Other long steps
  occurred in terrain and building generation. A cooperative outer deadline
  cannot interrupt a long inner operation.
- CPU sampling attributes substantial work to county road/region queries,
  surface queries, garbage collection, typed-array construction and batching.
  These are candidates for investigation, not yet proven causes of every spike.
- Collision streaming recorded a maximum slice of 29.7 ms during the drive.
  Its one emergency build was also present in the initial state; the trace does
  not show an additional driving emergency.
- Resident chunks stayed bounded at 97, but the 300-update drain did not fully
  finish. Reducing loading work per frame without reducing total work could
  make visible asset arrival worse.

Reproduce from the repository root:

```sh
PROFILE_SCENARIO=town PROFILE_PHYSICS=1 PROFILE_DISTANCE=600 \
PROFILE_DRAIN_UPDATES=300 PROFILE_PACE_HZ=60 PROFILE_CPU_TRACE=1 \
PROFILE_OUTPUT=artifacts/sustained-driving/baseline-town \
node tools/profile-county-streaming.cjs baseline-town
```

## Earlier evidence, not new measurements

The preceding [preview repair](evidence/preview-frame-budget/README.md) removed
two redundant sun-shadow renders and corrected premature image enlargement.
Its native frame breakdown still contained roughly 671,000 grass triangles in
the main view, roughly 223,000–227,000 in each visible mirror, and large mountain
meshes in every view. Those counts motivate conservative visibility work; they
are not GPU timings or proof that an unimplemented culling scheme is faster.

## Current checkpoint limitations

No additional performance implementation has been made on this branch yet.
This checkpoint saves the investigation and acceptance plan. No new deployment
or main merge has been performed. The available environment uses software GPU
rendering and cannot certify hardware FPS. Long rendered journeys, sustained
hardware performance and the remaining implementation items above are open.

Raw detailed trace and CPU profile remain under ignored
`artifacts/sustained-driving/baseline-town/`; the compact evidence is committed.
