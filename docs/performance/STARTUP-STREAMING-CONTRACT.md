# Loading architecture and opening readiness

17 November 2026. Baseline main/live: `c237fe6`. Candidate branch:
`perf/startup-streaming-contract`. No world bake, saved-address migration, visual
asset replacement, merge or deployment.

**Decision: preload a complete local opening; progressively deliver regional
content; keep simulation and rendering in the browser.** The current game has
already downloaded most world data when driving starts. Many later “streaming”
stalls are local construction/upload work, not Internet bandwidth. Moving
requests alone will not solve them.

The [architecture and follow-on gates](../plans/startup-streaming/PLAN.md) specify
which data stays local, what should become spatial packages, worker/offline
ownership, predictive scheduling, rollback and cross-device acceptance.

## What changed in this candidate

- Opening terrain uses bounded, cooperative updates. It still completes every
  tile intersecting the existing 220 m opening, including reversing and cell
  corners. Background reserves finish under the loading curtain. The same
  ordinary streaming deadlines apply; the normal 81-tile window and 121-tile
  residency cap are unchanged. Legacy synchronous QA/recovery preload remains.
- The loader reports completed opening tiles. It no longer spends the entire
  terrain stage in a single JavaScript task.
- World.ready no longer eagerly constructs detailed lighthouse, grove and
  cemetery templates for every start. Existing private approach preparation
  builds them as needed. Collider metadata, exact models and cached revisit
  identities remain intact.
- Removed the separate 900 m cemetery shortcut that synchronously finished its
  template and started shader preparation from the driving update.
- The loader waits for the actual first GPU frame to complete before declaring
  readiness. The animation loop retains its nonblocking two-frame queue; this
  extra fence runs only once during startup.
- Added resource/long-task/first-capture observations to the native harness,
  cooperative-opening coverage and failure tests, opening-frame failure tests,
  and cold template/collider/revisit checks for the three changed destinations.

## Measurements and their limits

Fresh native WebGPU game runs in Chromium with **SwiftShader software rendering**
at 480×270. These are correctness, workload and responsiveness observations,
not Mac/Windows hardware FPS measurements. Localhost transfer times are not
Internet download times. The [validation summary](startup-streaming/validation.json)
records runtime/harness provenance and hashes for the ignored raw reports.

| Town opening | Baseline | Candidate |
| --- | ---: | ---: |
| Encoded `/assets` + `/world` responses | 113.02 MiB | 113.02 MiB |
| Terrain construction stage, elapsed | 13.80 s | 16.29 s |
| Largest long task overlapping that stage | 13,802 ms | 112 ms |
| Largest task anywhere during opening | 13,802 ms | 7,194 ms |
| Ready signal after navigation | 31.04 s | 69.85 s |
| First completed GPU capture after navigation | 65.22 s | 70.38 s |
| Opening resident chunks after initial draw | 52 | 52 |
| Draw calls, including mirrors/passes | 920 | 920 |
| Rendered triangles, including passes | 4,345,476 | 4,345,476 |
| Three resource accounting total | 635,234,599 bytes | 635,234,599 bytes |

**This is not a total-load-time improvement.** Cooperative construction has
scheduling overhead, and the old Ready signal preceded the completed GPU image.
The candidate's first captured image was about five seconds later in this pair.
The improvement is a responsive terrain stage and a readiness signal tied to
completed work. The synchronous first draw remains a substantial task in the
software environment. Resource accounting is Three's estimate, not measured
process RAM or physical VRAM.

A separate loading-only `compileAsync` experiment rendered correctly and moved
49 pipeline creations into asynchronous preparation, but added wait. It was
removed. An earlier attempt to restore its render target immediately failed
with a glass framebuffer format mismatch and invalid captures. Neither version
is used for live streaming. A new upload adapter needs its own interleaving,
photo, mirror, disposal and latency gates.

The unchanged download consists of about **53.93 MiB atlas + 59.09 MiB assets**,
excluding the app bundles and physics module. The manifest expands to 67.8 MB
of JSON. The existing gzip parts are ordinal, not spatial. Regional transport,
texture compression/tiering and baked static geometry are planned work, not
features this branch claims to have implemented.

## Functional evidence

- Final native town and forest openings passed with complete captures, no local
  asset failures, no runtime/device errors and unchanged source during each run.
  The native drives are short keyboard smokes, not complete rendered journeys.
- The native town flow passed cockpit/chase/return, look controls, Escape,
  notebook/map/resume, Polaroid entry, shutter, gallery and persisted image
  readback. The test photo used a 768 px hardware-limit override in the harness;
  production photo limits are unchanged.
- Keeper Pier arrival and exit each completed approximately 1.16 km using normal
  Jolt vehicle controls and changing native camera transforms, without pose
  rewrites or recovery. Both had zero missing-road and missing-under-car terrain
  samples. These longer runs have no scene renderer and therefore do not
  establish displayed FPS or GPU pop-in. Arrival was measured on the previous
  startup-only warmup variant with the same World/physics/streaming code; exit
  uses the final runtime hash.
- Arrival started with **zero cached detailed templates**. The lighthouse detail
  was already resident at the 250 m admission boundary, with no late admission
  updates. Peak resident terrain stayed below the unchanged 121-tile cap. Both
  queues fully drained. Remaining CPU spikes reached 77 ms on arrival and
  69 ms on exit; smooth town/destination arrivals are not claimed solved.
- Cold metadata, staged completion and shared revisits passed for Keeper Pier,
  Hollow Grove and Sad Hill. A separate Sad Hill drive fixture refused its route
  because the main edge does not begin 500 m outside the site. That is a fixture
  prerequisite, not a successful drive or demonstrated application defect.
- **27 targeted checks passed.** `landmark-fidelity` still fails its existing
  Keeper Pier road-support assertion: 0.0503546559 m against a 0.05 m threshold.
  The identical failure was reproduced on untouched `c237fe6`; it was not hidden
  or loosened. The production build passed with its existing bundle-size warning.
- External requests intentionally returned 503 in the browser smoke. Local radio
  tests passed; live station connectivity was not qualified in this check.

## Actual gameplay captures

No generated concepts or survey cameras. These images verify retained scene
content; this pass does not claim an art-quality change.

| Town before | Town after |
| --- | --- |
| ![Baseline native cockpit](startup-streaming/town-before.png) | ![Candidate native cockpit](startup-streaming/town-after.png) |

| Forest opening | Native chase camera |
| --- | --- |
| ![Candidate forest cockpit](startup-streaming/forest-after.png) | ![Candidate native chase camera](startup-streaming/town-chase.png) |

## Release and rollback

Saved on the feature branch only. Main/live remain `c237fe6`. There are no new
runtime assets or atlas format changes. Reverting the feature commit restores
the old bootstrap path; existing photographs, discoveries and addresses require
no conversion. The architecture's regional-download and live GPU-publication
gates remain open, and hardware frame-time testing remains unmeasured.


Follow-up (23 November 2026): [driving-quality review](../plans/driving-quality/REPORT.md)
adds coordinated scene/pixel adaptation, cached empty countryside plans,
concurrent essential asset work, opening texture uploads and bit-exact float
transport. The regional spatial-package redesign remains open in its kanban.
