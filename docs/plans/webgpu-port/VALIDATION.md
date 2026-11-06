# WebGPU migration acceptance

> Implementation is now active on `feature/webgpu-full-port`. The planning baseline below is historical. See [current progress](PROGRESS.md) and [the latest native review](REVIEW-03.md) for fresh evidence and open gates.

This file defines acceptance gates, not a completion claim. The planning commit supplied no new runtime evidence. Implementation status is now tracked in [BACKLOG.json](BACKLOG.json), [PROGRESS.md](PROGRESS.md) and the linked reviews; partial checks do not pass whole-world or release acceptance.

## 1. Evidence discipline

Every run records code commit, asset/atlas hashes, backend and adapter, software-fallback status, OS/browser/version, viewport and internal resolution/DPR, quality settings, route/camera/weather state, timestamps and build mode. Retain page/GPU errors and application asset failures. Label old captures **historical**, newly executed runs **fresh**, and untested claims **unverified**.

Screenshots from QA/survey cameras are useful diagnostics but cannot satisfy native gameplay acceptance. ImageGen is concept/reference only. Before/after sliders require matching pose, FOV, resolution and comparable weather/time/exposure; deliberate differences must be stated. Disable or deterministically control temporal randomness for material comparison, then inspect ordinary moving play separately.

Use a render-boundary capture/readback adapter. Explicitly wait for submitted rendering when capturing; do not add a GPU queue wait to the normal frame loop. A blank image, failed GPU validation or incomplete upload is a failed capture, not an acceptable dark scene.

## 2. Baseline and data integrity — WG01–02

- Preserve baseline ref/bundle and reproducible original build. Record clean/dirty state and compare latest main before modifying files.
- Hash source atlas, destination addresses, parcel identity/appearance records and canonical geometry samples. Derived GPU assets have separate cache keys, not changed world IDs.
- Use a test browser profile containing existing discoveries, preferences and photo records/blobs. Never clear a real user's storage for a test.
- Preserve `everwild.instant-photos.v1`, IndexedDB `everwild-instant-photos` version 1, `everwild-night-survey-v1` and `everwild.interface.v1` unless a separately tested migration is necessary. Renderer work should not require one.
- Run the same route in current WebGL and candidate WebGPU at the same actual pixel count/quality. Timing runs are distinct from screenshot-readback runs.
- Reconcile every runtime material/texture variant with its workstream. Test dynamic weather/site/season branches, imported GLTF materials, workers and Canvas textures. A static grep list is not completion.

## 3. Native capability and failure matrix — WG04–06

Test supported desktop Chromium/Edge and available native Safari/WebKit on real hardware; record actual adapter/features. Probe Firefox where available rather than assuming equivalent support. Cover an integrated GPU representative of the user's Mac laptop and at least one desktop/discrete GPU when accessible.

For each: native backend initialization; storage-buffer/texture limits; optional timestamp queries and compression; resize/DPR/fullscreen; window minimize/tab restore; device loss/recreation; deliberate missing asset; unsupported WebGPU; software adapter. Unsupported optional features choose a coherent normal-WebGPU/low-cost path. Unsupported WebGPU shows a useful desktop compatibility notice. Phone landing/controller routes must not initialize/download the world renderer.

Native WebGPU means the active backend really is WebGPU. `isWebGPURenderer` and `forceWebGL:false` alone do not establish that. SwiftShader is native API software rendering and must be labeled accordingly. It is not hardware FPS evidence.

Test far-county coordinates, 0.045m cockpit near clipping and long-distance background. Depth reconstruction must match ground/bridge/deck heights. If a render-origin scheme is introduced, cross its threshold while driving, observing wind/noise/texture continuity, mirrors, motion vectors, fog and shadows. Saved/collision/world coordinates remain canonical.

## 4. Integrated pilot journeys — WG26–28

The pilots use the **actual production atlas and simulation**, not the finite standalone experiment. Exporting an isolated scene does not count as integration.

| Pilot | Complete ordinary-control journey | Visual stress |
| --- | --- | --- |
| Mere City civic centre | Receiving road → entrance → court/visitor arrival → stopping/photo → valid service circulation → exit → receiving road; repeat from opposite approach | Wet road/markings, walls/roofs/glass, shelter, warm practicals/blue night, signage, urban greenery, reflections, mirrors |
| Coastal forest and Keeper Pier | Receiving road → forest/coastal approach → visitor stopping/viewpoint → seated photo of lighthouse/water → turn/exit → receiving road; repeat opposite approach | Dense unique trees, full/far/impostor handoff, undergrowth, soil/rock slope, layered mist, waterline/beacon and bridge/pier structures |

Log real keyboard or controller input, vehicle position/speed/surface/level/contact/recovery state and a continuous timeline. No teleport, QA pose update or recovery between journey segments. A recovery invalidates that attempt. Initial test positioning may establish a start on the receiving road before logging begins; it cannot replace any part of the trip. A physics-only controller test complements, but does not replace, browser drives using ordinary controls.

For **both pilots**, inspect **native cockpit and native third person** in **nonwinter day, dusk and night**: at least 12 view/time combinations overall, with entrance/arrival/photo/exit coverage and motion footage for moving effects. Complete full journeys in each lighting period; use both cameras during each run and capture matching stationary poses. Repeat both travel directions. Diagnostic close-ups are additional evidence.

Test winter and weather transitions as extra cases, not as a substitute for the nonwinter views. Pilot acceptance also includes WG22 photo persistence, mirror behavior, radio/UI and repeated streaming trips.

WG28 cannot pass on attractive screenshots alone or on software-only performance data. Missing hardware leaves that subgate open while useful code/correctness work can continue.

## 5. Visual acceptance matrix

| Family | Reject these defects | Required evidence |
| --- | --- | --- |
| Road and terrain | Floating edges, mismatched collider elevation, texture grid, smooth plastic asphalt, fresh perfect paint, severe z-fighting | Near tyre-height detail plus ordinary cockpit/chase drive across paved/dirt/bridge transitions |
| Buildings/props | Missing material hooks, white surfaces, repeating stains, stretched normals, unreadable signs, disconnected foundations | City pilot plus rare material gallery and site-specific views |
| Trees | Opaque leaf rectangles, pale foliage, thin or vanished crowns, mirrored normals, shaking wind, clipping bounds, mismatched shadow/reveal | Matched species/seed gallery, native travel and calm/gust motion with shadows |
| Grass/plants | Patchy stick fields, flat bright stamped cards, hovering roots, plants on clean asphalt, winter gaps | Native low-angle/day/night/winter views, slope/soil masks and wind/car interaction footage |
| Fog/cloud/sky | Clear bubble or hard horizon, volume box edge, green cast, pale mountain-tree crowns, frozen mist, patchy sky, double background | Moving mountain road, dawn/dusk/night and individual fog/cloud-volume ablations |
| Lighting | Emissive spots without reach, pitch-black adjacent façades, detached headlight glow, leaking shadows, overbloom | Native night with headlights/practicals independently toggled and exposure held |
| Water | Duplicate levels, clipping shores, dry transition, screen-edge SSR blackening, reflections through hills | Coast/reservoir/river movement plus reflection on/off and underlying water/recovery checks |
| Car/cabin | Missing driver/wheels, broken glass, dark bridge blackout, clipped bonnet/dashboard or incorrect mirror orientation | Native controls/camera switches in day/night, bridge/underpass and mirror clips |
| Post/optics | Double tone map, washed contrast, black crush, grain dominating detail, chromatic halos, ghosted leaves, driving blur in photos | Same-camera ablations and motion clips; album capture/reload comparisons |

A port first passes visual parity at comparable settings, then improves the material/terrain/foliage issues against the user's wet-road reference. Improvement is assessed in context, not by maximizing shininess or geometric density. Native player-scale views matter more than a close material ball. No new inhabitants, crowds or bright clean aesthetic.

## 6. Entire-world expansion — WG29

Use `tests/journey-registry.mjs` and the current runtime site registry as authoritative; reconcile names/IDs rather than freezing a stale list. At this baseline cover: `keeper_pier`, `north_observatory`, `hollow_grove` (dense old-growth interpretation), `sad_hill`, `reservoir_steps`, `winter_conservatory`, `echo_underpass`, `last_mile_overlook`, `orchard_screen`, `relay_garden`, `blue_hour_lido`, `departure_court`.

For each, complete receiving road → entrance → arrival → stopping/photo → exit → receiving road in both directions. Include optional hall/service routes that are actually drivable; do not drive pedestrian steps to claim every visible polygon is a road. Walk-only areas remain visually correct and physically consistent with existing rules. Preserve the unique site's discoverable ID and clues.

Regional checks include Mere City, Dunwich, Greyhaven harbour/industrial frontage, Bracken/Alder/Millstead villages, forest, countryside, reservoir/lakeshore, estuary/coast, mountain passes, wet badlands/desert material variants and snow village. Cover highway forks/dividers/cones, all flyover/slip-road families, bridges/underpasses, roadworks, dirt/gravel loops and naturally closed world-edge circuits. No invented new geography is necessary.

Inspect native cockpit/chase in nonwinter day/dusk/night at each destination and each distinct regional rendering family. Record exceptions as missing coverage. Do not extrapolate all-world correctness from ten selected photos or a passing shader test.

## 7. Functional regression matrix

| Flow | Acceptance |
| --- | --- |
| Driving | W/up, S/down reverse, handbrake, steering, horn, native mouse look and camera switching behave as before; physics timestep unaffected by render settings |
| Collisions and recovery | Ground/bridge surfaces agree with rendered geometry; water/topple/manual recovery fades and returns safely; no unintended recovery on valid journey |
| Photography | Click seat camera, finder/zoom/focus/DOF, safe high-resolution capture, gallery/download/delete, instant print look, exit restores camera/renderer and driving |
| Persistence | Old photo blobs/metadata remain readable; new photo/discovery/settings survive reload and renderer restart; quota/failure cases do not wipe data |
| Map/notebook | Open/close while paused, pan/zoom/recenter, correct baked road geometry, discovery pins, clues and saved destination links |
| Radio/audio | Station next/previous, metadata, static, volume/pause and tab policy unchanged; terrain/impact/engine/weather audio continues normally |
| Phone | Menu pairing, QR/pair, steering/forward/reverse/handbrake, disconnect/reconnect; phone controller entry independent of game capability |
| UI | Escape pause/resume, focus transitions to photo/gallery/radio/menu, resize/fullscreen, desktop gate and mobile landing |
| Analytics | Existing usage events remain intentional, no duplicate initialization or migration-only telemetry unintentionally sent |
| Failures | Lost GPU, failed image/decoder/worker, denied audio autoplay, unavailable station/PeerJS service and failed storage are distinguished and handled |

Live external-service failures are recorded separately. A deterministic mock can validate local UI/error behavior but is not proof that radio stations or a remote pairing service are live.

## 8. Performance and resource gates

Freeze fresh numeric baselines in WG02. The existing caps below are verified source values, not timings:

- 64m terrain chunks, radius 4, retention radius 5, maximum **121 resident chunks**.
- Two botanical workers; tree upload flush defaults to **one completed job** and a **1.5ms admission budget**. One job can exceed the target; measure the maximum, not just the loop condition.
- Local practical-light state reports total capacity **12**, with no local-light shadow maps in that pool. Headlights and the directional shadow are separate.
- Ground-air volume currently budgets **24 steps**, quarter resolution capped at **480 × 270**, **6 lights** and **900m range**. Native WebGPU parameters may differ internally but cannot silently add an unbounded cost.
- Preserve current pavement/cache/instance-pool limits, shared resource ownership and finite reflection/mirror targets. Record their exact resolved values in WG02 rather than inventing a global VRAM budget from one screenshot.

Measure three or more runs of each workload on the same hardware, after warmup and with no screenshot readback in the timed interval. Keep a separate cold-start run. Collect CPU update/traversal/physics/stream/compile/upload timings, total frame p50/p95/p99/max, long-frame timestamps (>33, >50 and >100ms), GPU timings when available, network/decode/startup times, resident queues and allocation estimates. Optional GPU timestamps being unavailable is not zero GPU time. Include mirrors, shadow and cloud-cache work; the old timer's main-pass-only scope is insufficient.

Proposed initial thresholds, to confirm/freeze against representative hardware before quality tuning:

| Gate | Target |
| --- | --- |
| Parity frame pacing | At equivalent visual settings/pixels, p95 and p99 no worse than baseline beyond a 5% tolerance; explain measurement variance |
| Hitches | No recurring compile/upload stall as assets become visible; no newly introduced >100ms application-caused driving stalls; investigate every >50ms event |
| Meshlet adoption | Meaningful measured bottleneck benefit (initial target ≥10%) without >5% total p95 regression, worse p99 or violated memory caps |
| Main-thread generation/upload | Preserve bounded staging; target ≤2ms slices, report worst single job and move indivisible work out of the driving frame |
| Resource residency | Existing world/light/worker caps maintained; new render/history/meshlet buffers explicitly budgeted before enabling |
| Repeat trips | After one warm-up, at least five loops show plateau after allowed cache fill; no monotonic resource/job/worker growth or use-after-dispose |
| Soak | At least 30 minutes ordinary travel with camera, weather, photo and region changes; no device errors, growth trend or recurring stalls |
| Product aspiration | Smooth 1080p/60 on a declared representative desktop, with a measured lower-cost tier for weaker GPUs; this is a target, not a present guarantee |

Count full-pass cost, not just main-view triangles. Record CPU heap, renderer-tracked bytes and device/browser memory observations separately; renderer counters are not total VRAM. New buffers must have a numeric cap based on WG02 evidence. A deliberate higher-fidelity tier may have different budgets only if clearly labeled and measured; it cannot pass parity by comparing lower resolution, fewer trees or disabled mirrors against the old game.

Add toggles for baseline/meshlet, occlusion/depth-prepass, shadows, SSGI/AO, reflections, clouds/volume, mirrors and AA. Use these to locate bottlenecks. Do not use `gl.finish`, blocking GPU readbacks or software-renderer FPS as normal-driving evidence.

## 9. Existing checks and new checks

Existing commands (run from repository root; choose targeted checks during implementation, full sets at integration/closeout):

```sh
node docs/plans/webgpu-port/audit.mjs
npm test
npm run test:world
npm run test:county
node tools/run-checks.mjs roads
npm run build
npm run build:game
```

Existing tests that assert WebGL shader strings/targets must be replaced or extended with equivalent behavior/render checks. Keep physics/identity/road-clearance assertions. Do not weaken a failing test just because its implementation changed.

**New work, not existing commands:** runtime material-coverage collector; capability/device-loss probe; node material/alpha/normal/shadow gallery; matched native-camera capture adapter; continuous ordinary-input browser route runner; full-frame timestamp accounting; meshlet eligibility/fallback/overflow instrumentation; photo state-restore fixture; resource soak report. Implement only tests that verify meaningful behavior or migration risks, not tests mirroring every helper.

## 10. Required evidence record and closeout

For every completed task append: task ID/status, commit and changed files, existing/new check commands and results, capture/clip paths with metadata, performance scope/counters, remaining defects and dispositions. Evidence statuses are `pass`, `fail`, `blocked` or `not-run`, never implied from a sibling task.

Suggested run layout:

```text
evidence/<commit>/<scenario>/
  manifest.json        source/asset hashes, backend, resolution, view/weather
  inputs.json          continuous ordinary-control timeline
  checks.json          assertions, errors, failures and omissions
  telemetry.json      measured CPU/GPU/resource data with scope
  captures/           native before/after, diagnostic views labeled separately
  motion/             wind/fog/LOD/drive clips
```

WG28 reports two pilot gates independently. WG35 reports all world families and destinations, storage/camera/radio/controller behavior, qualified hardware, unsupported environments and uncompleted optional enhancements. Provide portable before/after sliders and direct image links, avoiding workstation-only links for the user's review. A missing hardware environment delays performance acceptance; an unavailable radio service is not automatically a rendering defect.

Final candidate remains on the feature branch. No merge/deployment, no current-game renderer switch, and no deletion of the recoverable WebGL baseline until the later release decision.


## Continuous native pilot runner (review 04)

`tools/webgpu/pilot-journey.js` feeds ordinary analogue gas/reverse/brake/steering into the actual game's fixed-step loop. It has no pose setters or recovery API. Its course builders mirror the existing pilot physics checks. `tools/webgpu/pilot-journey-physics.mjs` independently runs that same controller through both lighthouse and civic photo journeys in both directions, including genuine stops and reverse-out.

A capture input must contain **exactly one** starting placement, e.g.:

```json
[{"name":"keeper-forward-day","id":"keeper_pier","renderedJourney":{"siteId":"keeper_pier","direction":1},"mode":"third-person","resourceProbe":true}]
```

For Mere, use `"civicId":"mere-council-court"` instead of `id`, and the same `siteId` in `renderedJourney`. Set direction to `-1` for the opposite approach. `mode` accepts native `cockpit` or `third-person`; `dusk:true` or `night:true` selects the existing nonwinter review climate. Run each separately. Optional civic `service:true` selects the service itinerary. A complete photo itinerary is not proof of optional service or hall completion.

```sh
CAPTURE_BACKEND=webgpu CAPTURE_HARDWARE=1 \
CAPTURE_RENDERED_JOURNEY=1 CAPTURE_INPUTS=/absolute/path/one-journey.json \
CAPTURE_VIEWPORT=1280x720 CAPTURE_OUTPUT=artifacts/webgpu-port/keeper-forward-day \
PILOT_ATLAS_ROOT=/absolute/path/to/pilot-design-r2/atlas \
CHROMIUM=/absolute/path/to/desktop-chrome \
node tools/pilot-current-captures.cjs
```

Hardware mode opens a visible desktop browser, removes the software-adapter flags and rejects an unidentified/software WebGPU adapter. This **prepares a hardware run; it has not been qualified on hardware here**. Default software mode can check compatibility but does not establish desktop frame pacing. The current software full-world run does not complete the journey within its wall bound.

The runner records progress, stops, actual rendered frame numbers, recovery, streaming residency and renderer/device errors. It captures native frames periodically, pausing only for GPU readback. It never teleports between course segments, trims the scene, accelerates simulation or uses recovery to finish. A wall-limit expiry, skipped phase, missed stop, loss of road support, residency overflow or GPU error fails acceptance. The standard source/atlas/tool digests distinguish candidate versus shipping data and detect mutation during capture. A low-resolution controls run is not the full-resolution fidelity gate.

The runner deliberately does not auto-approve photo persistence, radio service availability, every weather variant, resource plateaus, mirror correctness or hardware FPS from a completed drive. Those remain separate checks in this document.
