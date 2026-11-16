# Restore varied roads and session starts separately

16 November 2026. Baseline: `873ef9e`, clean and equal to fetched main. Runtime
baseline is `7234144`, the restored production release. Work is isolated on
`fix/restore-varied-roads-and-starts`.

The user wants random starts and the updated roads retained while keeping the
restored streaming behavior. This selectively restores those features from
`1fa1b2e`; it does not restore that commit's shifted streaming window or fog
changes. See the [regression investigation](REGRESSION-1FA1B2E.md).

## Runtime scope

Only three runtime files change: `county-release.js` selects the complete updated
atlas; `drive-starts.js` chooses a session address; `main.js` applies its pose.
Streaming, foliage detail, renderer, cloud cache, frame queue, fog, physics,
audio, cameras and photographs retain the stable implementation. No new assets,
dependencies, runtime road generator or per-frame spawn work are introduced.

The immutable `054354…deec` road atlas is recovered byte-for-byte from Git.
The prior `8bf9e7…23d2` atlas remains available for rollback. This recovers the
road-only work originally authored at `34e77f0`; it does not import that branch's
engine-audio experiment. Historical research and captures can be inspected in
that commit under `docs/plans/road-character/`. Those are not fresh screenshots
of this restoration.

## Random starts with a bounded opening workload

The former eight-address catalog exposed very different foliage costs. A fresh
[startup census](restored-drives/start-census.json) uses the actual atlas, World,
assets and tree workers, the same 220 m startup preload, and waits for initial
tree jobs to finish. This is CPU-side scene data, not measured GPU frame time.

| Starting area | Botanical geometry allocation | Selected |
| --- | ---: | --- |
| Northshore | 172 MiB | Yes |
| West Reach | 277 MiB | Yes |
| Mere Downs | 184 MiB | Yes |
| Pine Highway | 131 MiB | Yes |
| West Coast | 370 MiB | No |
| Forest Circuit | 633 MiB | No |
| North Fell | 416 MiB | No |
| Greyhaven approach | 1,047 MiB | No |

Admission screening limits are 300 MiB of botanical geometry and 3 million
visible foliage triangles, below the older opening's roughly 330 MiB botanical
allocation. This screens unusually heavy *initial foliage*, not all future
workloads or total scene memory. No trees or locations are removed from the
world. The catalog is fixed offline; startup never scans the county graph or
generates a scene to evaluate its cost.

Normal sessions choose among four geographically separated roads and either
travel direction. Local history avoids the previous two areas, leaving at least
two choices. Older eight-area history is accepted and filtered. Broken or
unavailable storage does not block a drive. Missing future atlas addresses fall
back through other valid catalog entries, then the legacy opening if necessary.
Explicit destination, route, mood, seed and QA links retain their existing starts.
No save, discovery, photo or county-seed schema changes.

## Road character and access

The restored atlas changes 180.36 km across 57 road sections and 85 rural
intervals. Main-valley near-straight share falls from 84.19% to 34.16%; the longest
near-straight falls from 7.51 km to 3.19 km. Broad curves keep a minimum radius
of 658 m and a maximum changed valley grade of 5.48%.

All 954,925 road samples are retained: complexity is not increased by adding
geometry samples. The connected topology, junctions, bridges, flyovers, clipped
pavement, roadworks, parcels, clues, destination identities and frozen plans,
discovery migration and measured River of Hills data are preserved. The baked
alignment remains shared by rendering, terrain support, map and collision.
The on-disk selected atlas grows by only 32,204 bytes (0.057%). Keeping the old
release for rollback does not make clients download both atlases.

## Fresh checks

- [Geometry](restored-drives/geometry.json): all protected data comparisons pass;
  1,970 changed-road support checks, maximum surface discrepancy 0.203 m.
- [Regional drives](restored-drives/regional-drives.json): valley, forest and
  coast routes in both directions, six continuous Jolt journeys totalling
  16.04 km, no recovery. These are physics journeys, not rendered journeys.
- [Spawn drives](restored-drives/start-drives.json): all four starts in both
  directions, at least 300 m each with ordinary Jolt controls; no recovery.
  Also 100 simulated session selections, recent-history avoidance, explicit
  links, blocked/malformed storage and missing-address fallbacks.
- Existing startup reserve, cooperative work budget, scenery streaming, cloud
  cache and GPU frame-queue checks pass. Streaming remains capped at 121 tiles;
  the existing 13 km streaming fixture observed a maximum of 97.

- [Native WebGPU checks](restored-drives/native-checks.json): West Reach outbound
  and Pine Highway return initialize and complete GPU-fenced scene captures.
  The former submits 5.52 million triangles across render passes; the latter
  4.42 million. These are workload counts, not frame-rate measurements. Native
  cockpit/chase switching, trackpad look, photo-mode/gallery entry and exit,
  pause/resume, notebook and updated county map pass in the Pine run.
- Built-in-props production build passes. No licensed asset transfer is needed.
- [Fresh sealed candidate gate](restored-drives/release-validation.json) passes
  all four checks: county atlas, districts, road engineering and engineering
  drives. It checks 29,968 road samples, all 13 districts/33,370 parcels, and
  12 additional bridge/entry control drives (3.93 km, zero recoveries). The
  copied release's 22 files exactly match the recovered Git blobs. Source/file
  hashes are reverified after validation.

Actual gameplay captures: [West Reach cockpit](restored-drives/west-reach-cockpit.png)
and [Pine Highway chase](restored-drives/pine-highway-chase.png). These are small
480×270 cloud checks, not concept images or visual-quality benchmarks. Native
traces cover only four and two driving frames plus camera transitions; the long
journeys above are separately validated physics drives. Neither is presented as
a completed long rendered journey.

A software WebGPU run cannot establish MacBook Pro FPS or a player
percentage. The earlier claimed 53 m publication improvement belonged to the
withdrawn streaming experiment and does not apply to this release.

Only the relevant existing checks above were run, not the entire historical
suite. Radio network availability was excluded from local browser smoke checks;
no external-service failure was classified as a rendering defect. Photo mode
and gallery were exercised, but no new photograph was taken in these runs.

## Release and rollback

The Vercel target is the existing `everwild-exploration` production project.
Deployment verification is generated in the local ignored
`artifacts/releases/restored-drives/http.json`: canonical HTML/entry/game bundle
against the tested build, expected four-start catalog, stable backpressure code,
workers/WASM, selected atlas manifest bytes and all 22 immutable atlas URLs.
The production deployment must identify the exact Git commit. Following the
earlier rollback, explicitly promote the tested production deployment if the
canonical alias has not moved.

Emergency rollback remains deployment `dpl_Bpb8c4eqftmxAHsrrBDqmt3HfFnG`
(`7234144`). Do not promote the withdrawn all-in-one `1fa1b2e` deployment.

## Reproduction

```sh
node tests/drive-starts.mjs
node tests/road-character.mjs
node tests/road-character-driving.mjs
PROFILE_SCENARIO=drive-start PROFILE_START_ID=west-reach \
  node tools/profile-native-drive.cjs mac-west-reach
```

The native profiler places the car only at initialization, then uses the real
game loop, renderer and keyboard inputs. Run matched routes on the actual Mac
for hardware frame-time measurements. `PROFILE_REVERSE=1` selects the opposite
lane/direction. The CPU streaming profiler also accepts this start fixture, but
its fixed-position sweep is not a rendered driving test.
