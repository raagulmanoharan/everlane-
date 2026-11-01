# Main-branch performance audit

Baseline: `f7bcda7afc1989ae5168c4f104108e81c257ae02`, seed `evergreen`.
The goal is to reduce CPU and GPU work without changing the seeded landscape,
vehicle behavior, lighting, or the current fog and scenery style.

## Changes

Terrain and vegetation make many road and region queries at distinct positions
within the same area. The route now retains the four immutable spline knots for
each active span instead of looking them up for every sample. Region sampling
retains the active pair of anchors and their transition, and village descriptors
are cached with a fixed 96-entry limit. `clearCache()` also clears the active
road spans. These caches contain exact seeded values; no positions are rounded,
no distances or terrain formulas change, and resolution, density, draw distance,
physics, lighting and mist stay the same.

`node tools/benchmark-road-sampling.mjs` runs a reproducible 24,000-query CPU
workload over the opening 960 metres. On this environment, over five timed runs
after warmup:

| Road and region sampling | Before | After |
| --- | ---: | ---: |
| Median | 81.7 ms | 49.9 ms |
| Result checksum | 897289.4835439945 | 897289.4835439945 |

The same host and Node version were used. Timings fluctuate with scheduling and
JIT activity; the benchmark does not measure frame rate. In addition, exact JSON
hashes of road positions, height, derivatives, cross sections, region profiles and
village descriptions matched across 12,000 varied coordinates and three seeds,
including a route cache reset. Existing long-distance regression checks cover
cache eviction, knot continuity, terrain seams and generation order.

## Browser streaming workload

`tools/profile-streaming.cjs` uses the real `World` and tree workers without a
WebGL renderer, with the same seed and a 700-metre position sweep over 1,400 updates. The
profile includes instrumentation overhead and uses the cooperative streaming
budgets, so each run can finish a different amount of work within its budget.

| World update time | Before | After |
| --- | ---: | ---: |
| Median | 4.4 ms | 3.2 ms |
| p95 | 6.2 ms | 5.4 ms |
| p99 | 7.6 ms | 7.4 ms |
| Maximum | 15.6 ms | 22.0 ms |

Both runs had zero missing nearby chunks at all sampled coverage checks and no
page errors. At the last sampled location the baseline had 43 resident chunks
and 43 pending; the candidate had 51 resident and 37 pending. These are single
runs, not a controlled hardware frame-rate study: the slower maximum in the
candidate shows that occasional stalls remain. Browser CPU profiles attribute a
substantial part of the baseline to region sampling, spline evaluation, terrain
height sampling and allocation/garbage collection. The timings are not GPU time.

For local reproduction, run `npm ci`, start the development server, and run the
profile in another terminal:

```sh
npm run dev -- --port 5410 --strictPort
PROFILE_URL=http://127.0.0.1:5410 node tools/profile-streaming.cjs candidate
```

The existing script requires the managed Chromium/Playwright paths and writes
ignored artifacts. The recorded reports are
`artifacts/hitch-stream-main-{before,after}.json`.

## Remaining priorities

A later pass addressed part of startup tree generation and redundant mirror
clears; see [startup and mirror performance](STARTUP-AND-MIRRORS.md). A
[Mac profiling guide](MAC-PROFILING.md) covers the hardware comparison.
The [scenery and streetlight investigation](POP-IN-AND-STREETLIGHTS.md)
documents the follow-up visual handoff and the unresolved hardware diagnosis.

1. **Measure real hardware.** Capture frame-time percentiles, GPU time, CPU
   main-thread time and memory on fixed driving routes at desktop resolutions,
   including dense foliage, settlements, storm/night and destinations. Software
   rendering and this headless CPU harness cannot establish hardware FPS.
2. **Reduce expensive duplicate scene renders carefully.** The cockpit can
   render the scene for multiple visible mirrors every frame. Measure per-mirror
   GPU and CPU costs before changing update cadence, resolution or culling;
   reflections need to remain stable during driving and camera movement.
3. **Investigate startup.** The game waits for the initial chunk ring, tree
   worker queue and shared assets before displaying the first frame. Measure
   time spent in each stage and downloaded bytes, then consider staged loading
   only if it preserves collision and avoids visible scenery popping.
4. **Audit full-screen effects and pixel cost.** Focus/motion, bloom, color grade,
   output conversion, anti-aliasing and film use separate passes. Ground mist
   also adds per-fragment math to terrain and foliage. Use GPU timings and
   before/after captures to identify costly passes before altering the look.
5. **Check adaptive resolution at standard DPI.** The current floor equals 1.0
   when device pixel ratio is 1, so sustained slow rendering cannot reduce pixel
   count on those displays. A lower floor trades visual sharpness for GPU load;
   choose and visually validate it against target hardware rather than guessing.
6. **Audit shipping and contributor tooling.** The production build is about
   140 MiB on disk, including about 63 MiB of review images copied from public;
   this is not the amount downloaded during gameplay. The main JavaScript bundle
   is approximately 4.88 MB uncompressed and 1.35 MB gzip. The optional
   `npm run build:game` now produces a smaller distribution while retaining
   credits-linked review pages; see [the distribution notes](DISTRIBUTION.md).
   Review actual network requests and split optional code after measuring impact.
7. **Investigate remaining hitches.** Cooperative chunk creation and worker
   uploads can still exceed their budget in individual slices. Profile repeated
   route scenarios, retain the chunk/physics safety checks and avoid blindly
   trading foliage detail or view distance for better numbers.

## Validation

The production build passed. Regression programs passed for regions, route
planning and elevation, route diagnostics, procedural road network, bend variety,
terrain-aware routing, terrain seams, scenery streaming, authored sites, all
recorded discovery detours, lake bridge driving and road safety. A software-WebGL
browser driving smoke test passed separately from the CPU profile: Jolt Physics
accelerated the vehicle to 30 km/h without page or console errors.
