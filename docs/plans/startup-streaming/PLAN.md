# Startup and streaming architecture decision

Baseline: c237fe6479a74edcfbaf69adda548b9da76c6666 (live/main, 17 November 2026).
Branch: perf/startup-streaming-contract. Preserve existing adaptive rendering,
road release, random starts, all saved identities and resource/streaming budgets.

## Verified observations

- There is no remote rendering service. The browser does physics, geometry
  assembly, tree workers, weather and all WebGPU rendering. Radio is a live
  network stream; terrain “streaming” currently mostly means local construction.
- Startup fetches the complete immutable county atlas: about 54 MiB stored files,
  before assets. Its manifest expands to 67,794,422 JSON bytes. 33,370 detailed
  parcels account for roughly 40 MB of JSON serialization; 450,759 pavement
  offsets and 25,767 road records are also global. Existing immutable HTTP
  caching already helps repeat visits; a second duplicate asset cache is not a fix.
- Synchronous bootstrap completes 45–52 terrain tiles intersecting 220 m, then
  tree workers. Historical c237fe6 local software town capture spent ~14.2 s in
  the uninterrupted terrain preload and ~2.6 s awaiting trees. These are not
  network or hardware FPS measurements. Fresh traces confirm 113.02 MiB of
  encoded `/assets` + `/world` responses: 59.09 MiB assets, 53.93 MiB atlas.
  This excludes the app bundles and physics module; local transfer times are
  not representative of Internet download times.
- World.ready also builds detailed grove, cemetery and lighthouse templates even
  when distant. Complete site construction already has a cooperative generator
  and recognition shells; it does not need those three global eager builds.
- CPU completion is mistaken for visual readiness: a complete tile is attached
  directly; its first actual draw may allocate GPU buffers and compile pipelines.
  Three r187 compileAsync explicitly stages buffers/bindings/pipelines with
  cooperative yielding and the renderer's original target/light context.

## Chosen ownership and loading boundary

| Data/work | Ownership and timing |
| --- | --- |
| Roads, road support, physics and frozen destination identities | Locally available before driving. Never let a network request decide whether pavement/collision exists beneath the car. |
| Car, cockpit, driver, common materials, foliage atlas, sky/fog and physics engine | Preload once, reuse and cache. Render the real opening behind the curtain, then fence GPU completion before play. |
| Opening landscape | Complete existing 220 m circle in all directions, including mirrors/reversing. Yield during construction. Do not shrink it to manufacture faster readiness. |
| Upcoming terrain/buildings/foliage | Keep existing local CPU deadlines, one tile publication per update and residency limits. Existing road/forest reserves retain coverage. Live GPU warm-up is a separate unpassed gate (see below). |
| Distant landmark interiors/decorations | Prepare only on approach, under the existing private site preparation/retention schedule. Keep lightweight recognition shells. |
| Expensive physical geometry/detail | Build offline or in workers where possible; stable identities and exact pavement must survive transport changes. Rendering, LOD, physics, weather, controls and audio mixing remain local. |
| Radio | Connect/stream only after user powers it on. No startup dependency. |
| Photos, notebook and controller pairing | Open on demand; photographs stay in existing local storage. |

## Implementation gates for this branch

1. Record startup downloads, long tasks and actual full-game opening on the
   untouched baseline. Preserve rollback c237fe6 and its live deployment.
2. Remove unconditional detailed distant-site preparation, proving generator
   parity/collider access and approach preparation remain intact.
3. Cooperatively complete the same initial circle and background reserves;
   report actual completed tiles. Keep the loading screen until CPU work and
   the first rendered frame are complete, including GPU completion.
4. Evaluate streamed tile/site GPU preparation before publication. **Not admitted:**
   the native experiment exposed target-dependent update callbacks during
   compileAsync yields; restoring the target early produced a glass-format
   error and invalid captures. Keeping it active is safe during the loading
   curtain, but would interfere with live views. A loading-only variant rendered correctly but added first-frame wait in the
   software comparison. It was also removed from the final candidate; the
   actual first rendered frame is fenced without a duplicate compile pass.
   The existing streaming publication path is preserved.
   A future bounded upload/pipeline adapter must pass interleaved cockpit,
   mirrors, photo, resize, error and disposal tests before replacing it.
5. Verify exact initial coverage, resource bounds, error cleanup, actual native
   opening/camera/photo controls, and continuous road journeys. Separate native
   software rendering from hardware FPS and CPU-only long driving tests.

## County transport expansion, deliberately separate from this runtime gate

Spatial network streaming needs a versioned offline format, not ad-hoc fetches
inside synchronous road/terrain queries. Generate a compact global navigation /
height / discovery index; partition detailed parcels, pavement and landmark data
into content-addressed regional packages. Include a validated overlap halo at
sector seams. Fetch predicted sectors with bounded concurrency and cancellation,
decode in workers, retain a small recent-neighbour cache, then stage GPU work.
Choose lookahead from measured preparation latency × travel speed plus braking /
turning reserve. Prepare both branches of an upcoming junction. Keep exact
fallback road geometry available if optional regional detail misses its deadline.

Acceptance before selecting that format: lossless parcel/road/address parity,
both-direction sector-seam drives, offline/cache-hit repeat trips, forced slow /
failed fetches, bounded decoded/GPU memory, no holes, and actual first-time town /
forest arrival captures. Current .bin.gz chunks are ordinal buffers, not spatial
sectors; fetching only the first few would silently corrupt road queries. This
branch must not claim that network sharding is implemented or that 54 MiB has
been removed until those gates pass.

## Follow-on implementation order and acceptance criteria

These are architectural decisions and future gates, not features claimed by this
branch. Keep the current immutable atlas as a rollback until each gate passes.

1. **Spatial transport format.** Keep a compact global road/navigation/height
   core and frozen discovery IDs. Select the random start using that core, then
   fetch the opening region and its neighbours before driving. Move detailed
   parcel descriptions, pavement cut polygons and local decoration into spatial
   packages. Do not reuse today's ordinal gzip part boundaries as regions.
   Version packages together so a cached core cannot pair with a different bake.
   Prove all parcel appearances, addresses, physics heights, supported road
   surfaces and seam topology against the current atlas before admission.
2. **Offline geometry and worker decoding.** Buildings and static terrain are
   deterministic in this contained world: bake their reusable geometry/material
   groups instead of reconstructing complete neighbourhoods during a drive.
   Reuse the existing Meshopt decoder and transferred typed arrays; workers own
   decode/preparation, not the WebGPU device. Keep the present bounded tree
   workers and cached shared vegetation. Do not add a second worker per system.
   Compare total transfer bytes, decoded peak memory and cold-arrival CPU tasks;
   a smaller download that takes longer to decode is not automatically a win.
3. **Texture delivery.** Audit the 59 MiB shared asset payload by importance.
   Keep the car, road, normal/roughness maps and opening foliage available;
   defer destination-only detail. Evaluate GPU-compressed mipmapped textures
   using the existing artwork, including normal-map quality and colour-space
   checks. Distant/low-budget views must not fetch the maximum texture tier first
   and then merely render it smaller. Avoid increasing cache duplication.
4. **Bounded predictive delivery.** Use measured package preparation p95 and
   speed to calculate lookahead; cover both plausible branches near a junction.
   Reprioritize/cancel remote optional detail on reversal, with bounded requests,
   worker queues, upload bytes and recent-region retention. Keep road support
   and existing recognition shells until a validated replacement is ready.
   GPU preparation must preserve live target state, shadows, mirrors, photo
   captures and resize/disposal; the rejected compileAsync experiment is not
   a qualified streaming upload adapter.
5. **Cross-device release gate.** Measure time to first completed frame,
   first-time arrival and repeat-trip frame-time p50/p95/p99, long tasks, network
   bytes, GPU allocations and peak CPU/GPU memory. Use the same routes and image
   comparisons, with CPU throttling and slow/failed regional requests as fault
   tests. Software WebGPU can validate correctness, never hardware FPS parity.
   Retain the existing workload adaptation; don't enlarge the resident window
   or preload the whole county to make one benchmark appear smooth.

Opening acceptance is **same useful landscape and controls, fewer blocking
bursts, no extra distant detail, and no unreported increase in first-frame wait**.
A longer preload followed by unchanged arrival stalls fails the product goal.
