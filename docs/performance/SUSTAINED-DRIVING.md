# Startup, village roads and the instant camera

Baseline: `519f0dd9570b68f36bf2b25d3309d414dc404a00`, matching main and the
previous live release at the start of this investigation. Work is isolated on
`fix/sustained-driving-2026-11-14`. The earlier foliage-upload optimizations are
preserved. No atlas, destination, save format, dependency version or licensed
asset changes. Revert this branch's implementation commit to roll back.

## Findings and implementation

- **Roads could arrive after buildings.** The distant reserve included building
  masses and bridge decks, but ordinary town pavement depended on a complete
  terrain/building/plant tile. The matched original town stress sweep recorded
  59 updates without the detailed tile beneath the car and one missing road
  raycast. These are distinct measurements: a neighbouring tile can own the
  road beneath a missing ground tile.
- **Streaming lost too much of its reduced budget.** A fixed 1.25 ms background
  reservation left only 1.75 ms for nearby work at the 3 ms pressure floor.
  Background now receives at most 20% of the current budget. The total 3–8 ms
  allowance, one completed detail tile per frame and 121-tile resident cap are
  unchanged. Immediate ground gets priority, refreshed when selecting a job.
- **Town pavement now has a bounded fallback.** The existing scenery reserve
  carries nearby, clipped, uncrowned atlas road faces within a 384 m query
  band. The larger horizon remains restricted to decks and the measured hills
  road. It uses shared wet-road/dirt materials and the existing exact-owner
  coverage mask. The fallback disappears when its detailed owner publishes;
  it does not add collision, plants or another world generator. Cell decoding
  is cooperative, and cached tiles retire with the existing reserve. Fine
  crowns and markings still belong to detailed tiles.
- **Retired trees still consumed worker time.** Cancelling a retired tree now
  removes its queued jobs. An active worker retains its slot until its reply,
  avoiding double assignment; cancelled results never upload. Current visible
  tree detail and genome generation remain unchanged.
- **GPU work could accumulate behind input.** At most two world frames may now
  be submitted without completion. The loop skips submissions without blocking
  JavaScript. The next rendered frame includes elapsed time in its adaptive
  budget. Device loss follows the existing error path. This bounds backlog;
  it is not evidence of higher hardware FPS.
- **Polaroid capture had independent failures.** It waited for distant tree jobs,
  its viewfinder FOV was overwritten by the driving camera, and exceptions in
  capture setup/restoration could leave controls locked. It now photographs the
  resident scene, reapplies its optics, awaits image encoding before restoring
  the viewport and always unlocks after an error. Capturing/saving feedback is
  visible. The production sensor remains 3840 × 2880 where supported.

## Startup and remaining payload

The initial landscape now completes every tile intersecting a 220 m radius:
45–52 tiles across tested cell centres, edges and corners, instead of 81.
Normal streaming restores the outer reserve afterward. This preserves the
opening view and existing runtime distances. Distant cemetery shaders are no
longer prepared at every start; preparation begins near that destination.

Jolt remains version 1.1.1. Its standalone WASM binary now loads independently
and begins loading while the atlas/materials prepare. This removes an embedded
binary from the JavaScript parsing path. The main bundle is approximately
2.76 MB versus 5.39 MB previously, with a separate 2.02 MB WASM file. **The total
compressed download has not halved**: the compressed JavaScript plus WASM is
close to the previous compressed bundle size.

The initial immutable atlas files still total about **53.84 MiB**, before any
additional HTTP transport compression and before textures/models. The manifest
contains 33,370 lots and substantial road/pavement indexing. This pass does not
pretend unused files on disk are downloads or remove valid destinations to
reduce that total. Spatial atlas loading is remaining architectural work.
Content-addressed `/world/releases/` files now get immutable browser caching.

## Evidence boundaries

See [portable evidence](sustained-driving-evidence.json) for source hashes,
scenario settings, completion, road/ground coverage and resource measurements.
Raw local reports remain under ignored `artifacts/sustained-driving/`.

Actual gameplay captures: [native cockpit](captures/sustained-driving/native-town.png)
and [saved instant photograph](captures/sustained-driving/native-instant-photo.jpg).
These are software-rendered game captures, not concept images.

- CPU streaming sweeps use the released atlas, actual World and tree workers.
  A scripted 33.33 ms frame interval exercises the production 3 ms budget floor;
  it is not measured GPU time. Fixed-position sweeps are not physics drives.
- Continuous tests use Jolt throttle, steering and braking. They do not move
  the vehicle pose or invoke recovery after initial setup. These tests inspect
  native camera transforms and published road geometry but **do not render**.
- Native WebGPU tests run the full game on cloud SwiftShader at 320 × 240.
  They are short rendering/UI checks, not sustained hardware driving or a
  benchmark of the user's MacBook Pro. The software test uses an explicitly
  labelled 768 × 576 sensor for the saved instant print. The production 4K
  capture timed out after 240 seconds on this software adapter without a
  recorded graphics error; full-resolution hardware capture remains unverified.
- The reduced-resolution native shutter, film processing, IndexedDB save,
  gallery and exit flow passed. The saved image was visually inspected and
  contains the real cockpit/street scene. Storage regression separately checks
  reload, original bytes, full/corrupt localStorage, duplicate rollback and
  deletion. Existing photos are not migrated or removed.
- A 6.18 km intermediate continuous controls run completed 19,135 physics steps
  with zero recoveries and all 319 sampled road checks present. It predates the
  final pavement fallback and startup changes; it is not final-source evidence.
- Failed development runs are retained, not counted as passes: an initial
  village selector used a legacy location outside the closed county, a village
  spawn sat at an exact road endpoint, and a town test driver attempted 20 m/s
  on an 8.3 m/s street. Final town/village tests select released streets, start
  inside their endpoints and respect their atlas speed. These harness changes
  do not change game driving physics.

Some detailed scenery can still publish late under the constrained stress
budget. Pavement fallback is continuity protection, not proof that every asset
arrives invisibly. Long rendered journeys and FPS on the target Mac remain
hardware acceptance work. External radio availability is not established by
the local tests; radio logic has its own regression coverage.

## Completed checks

| Continuous controls route | Path / completed progress | Road misses | Missing nearby terrain samples | Recoveries |
| --- | ---: | ---: | ---: | ---: |
| Mere City street, mapped 8.3 m/s speed | 701.47 / 697.55 m | 0 | 0 | 0 |
| Alder village, forward | 404.20 / 400.32 m | 0 | 0 | 0 |
| Alder village, reverse | 404.20 / 400.28 m | 0 | 0 | 0 |

The driver stops within four metres of the path endpoint. All three runs also
finished draining their outstanding tile/tree work. The matched faster town
sweep (30 m/s position progression, not physics) still recorded five updates
without the car's detailed ground tile, versus 59 originally; its sampled road
checks all found pavement. Fifteen nearby-detail checkpoints remained incomplete.
Those gaps are not counted as a complete streaming-quality pass.

Thirty targeted regressions passed, including scheduling, startup coverage,
cancellation, GPU queueing, repeated streaming trips, uploads, vehicle handling,
camera transitions, photo optics, radio logic and recovery readiness. Browser
photo failure injection and storage persistence passed separately. The real
native UI check also passed Escape, notebook/map, resume, Polaroid save/gallery
and exit. The production build passed; Vite retains its large-chunk warning.

The broader `npm test` run passed 55 checks then stopped in
`landmark-fidelity`: `keeper_pier:main road support 0.050354655921580616` exceeds
that test's 0.05 m threshold. The identical check fails at the same value on
untouched baseline/main. It is an existing lighthouse support/tolerance issue,
not a passing test or a repaired defect in this branch. The suite was not
reported as fully green and its threshold was not weakened.

The final review also caught that unpaved reserve roads need the existing
`journeyGravel` material and its `trackDistance` attributes. That correction has
dedicated geometry/ownership checks and a final-source native rendering smoke.
The continuous town/village and Polaroid runs preceded this unpaved-material
correction; their exact source hashes remain in the evidence rather than being
relabelled as final-source runs.

## Reproduction

```sh
node tests/startup-reserve.mjs
node tests/stream-publication-budget.mjs
node tests/botanical-cancellation.mjs
node tests/gpu-frame-queue.mjs
node tests/county-silhouettes.mjs
node tools/check-photo-failure-recovery.cjs
node tests/photo-library.cjs

PROFILE_SCENARIO=town PROFILE_DISTANCE=700 PROFILE_STEP=.5 \
PROFILE_PACE_HZ=60 PROFILE_FRAME_PRESSURE_MS=33.33 \
PROFILE_PHASE_TIMINGS=0 PROFILE_DRAIN_UPDATES=1200 \
node tools/profile-county-streaming.cjs town

PROFILE_SCENARIO=village PROFILE_PHYSICS=1 PROFILE_DISTANCE=900 \
PROFILE_STEP=1 PROFILE_FRAME_PRESSURE_MS=33.33 PROFILE_PHASE_TIMINGS=0 \
node tools/profile-county-streaming.cjs village
# Repeat with PROFILE_REVERSE=1 for the opposite direction.

PROFILE_SOFTWARE=1 PROFILE_HEADLESS=1 PROFILE_WIDTH=320 PROFILE_HEIGHT=240 \
PROFILE_FRAMES=2 PROFILE_PHOTO=1 PROFILE_PHOTO_LIMIT=768 PROFILE_CAPTURE=runtime \
node tools/profile-native-drive.cjs photo

VITE_MEGASCANS_ASSET_BASE= npm run build
```

No merge or deployment is part of this fix branch. Automatic Vercel deployment
is disabled for this branch so saving progress does not publish it.
