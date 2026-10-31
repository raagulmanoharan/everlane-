# Driving hitch fix — 2026-10-30

The regular pause had two measurable CPU causes: synchronous collision rebuilding every 32 metres, and scenery work whose frame budget was checked only after a complete chunk. The distant terrain was also rebuilt in a single update every 256 metres.

## Changes

- Prepare collision vertices and roadside collision cells incrementally, about 1 ms per fixed step. Keep the current collider until a complete replacement can be installed between physics steps. Initial loading and teleports retain an immediate safe rebuild.
- Yield within tree-placement, terrain, road-ribbon, building and grass generation. Near scenery receives about 2 ms per update; the horizon about 0.6 ms. These are cooperative budgets, not hard preemption guarantees.
- Publish only completed chunk groups, keeping the previous horizon and the retention band while replacements build. Preserve deterministic scenery and the existing geometry, material, density and resolution settings.
- Reject grass candidates outside the grass corridor before height queries. Reuse grass transform scratch objects.
- Cache seeded region boundaries and immutable region-core profiles, with bounded caches and exact interpolation endpoint identity. This avoids repeated random-generator construction and profile allocations for grass and terrain samples.
- Dispose in-progress private resources before destroying shared world kits.

## Evidence

The browser uses SwiftShader, so these are CPU workload measurements and functional checks, not desktop GPU FPS promises.

- Original 700 m streaming test: p95 34.3 ms, p99 113 ms, maximum 249 ms per world update.
- First cooperative pass: p95 9.4 ms, p99 25.4 ms, maximum 33.2 ms. No missing nearby terrain across the drive.
- Final instrumented run, including CPU profiling overhead: p95 8.5 ms, p99 25.1 ms, maximum 47.9 ms. Geometry generation still has occasional GC/native-allocation spikes; no claim of universally hitch-free hardware performance is made.
- Combined final browser physics + streaming test: 578.3 m, 19 collision rebuilds, zero emergency rebuilds while driving, zero missing nearby chunks, maximum 89 resident chunks (limit 121), maximum lane error 0.306 m. CPU p95 5.8 ms, p99 16.5 ms. Actual cockpit and chase renders inspected after driving.
- Original physics p99 17.8 ms; sliced physics p99 4.9 ms in the Node route workload (cold first Rapier step is not a driving-frame measurement).

Reports and captures: `artifacts/hitch-*.json`, `artifacts/hitch-third-person.jpg`, `artifacts/hitch-cockpit.jpg`.

## Passing checks

`physics-regression`, `pavement-physics`, `scenery-streaming` (12.98 km and 21,098 stable tree identity comparisons), `streaming-pool`, `cooperative-geometry`, `terrain-seams`, `regions` (100 km and bounded caches), `driving-cameras`, `render-motion`, `photography`, and the production Vite build.

The additional structure-driving probes exposed existing failures: flyover seed 4729 and the seed-1 lake bridge approach. Both were reproduced with the unchanged baseline physics module at the same locations. Five other tested flyover seeds traversed correctly in both versions. Those route/structure issues are separate from this scheduling fix.
