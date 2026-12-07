# Qualification and evidence

7 December 2026. These are **proposed acceptance targets**, not achieved results.
See [PLAN.md](PLAN.md) and [BACKLOG.json](BACKLOG.json). Do not turn an unmeasured
field into zero, a pass, or a universal hardware claim.

## 1. Freeze a reproducible baseline

CQ01 records exact main commit, selected atlas hash, dependency lock, build mode,
assets, starting address/direction, weather/time, camera, viewport, DPR and quality.
Record the actual GPU adapter/backend, browser/OS, power mode and display rate.
Check the production URL/version separately; main is not proof of a deployment.

Classify every result as fresh native hardware, fresh software-renderer
correctness, continuous physics-only, synthetic fixture, historical capture, or
unverified hypothesis. Keep failures and aborted runs. Screenshots and CPU-only
drives do not establish full rendered performance.

First reproduce the user's minutes-later deterioration on a 45–60 minute route.
Include parking after a heavy arrival, repeated return visits and fresh regions.
Record quality-controller changes and compare equal route sections at equal
pixels; don't confuse approaching a dense town with a leak or an extra-fog tier
with a legitimate frame-rate improvement.

## 2. Instrumentation

Use one bounded telemetry collector, off by default outside QA/opt-in diagnostics.
No per-frame network logging, unbounded arrays, forced GC or ordinary-frame GPU
readbacks. Separate capture runs from timed runs and measure collector overhead.

Collect:

- Presented/submitted-frame intervals, p50/p95/p99/max, >33/>50/>100 ms events,
  skipped GPU submissions and input-to-visible-response where measurable.
- Main-thread physics, world build, publication, traversal, material/pipeline
  preparation, upload and UI work; identify the longest indivisible job.
- GPU totals and per-pass times where timestamp queries work. Include mirrors,
  shadows, clouds, transparency, glass copies and post, not only the main draw.
- Resident and pending tiles, worker/decoder/upload queue depth and oldest-job
  age, cancellation/discard counts, late admissions and missing coverage.
- CPU heap, decoded asset bytes, tracked geometry/texture/target bytes, high-water
  allocations, shared references, listeners, nodes and audio buffer/voice counts.
  Browser/device memory and Three estimates remain separately labelled.
- Every startup phase: script/WASM, manifest, fetch, decode, construction,
  material setup, first completed GPU frame and first usable input. Record all
  initial transfer bytes, including bundles and physics, not a selected subset.
- Per-frame effective resolution, texture tier, exposure, fog settings and scene
  tier so a lower-quality run cannot be passed off as equal-work improvement.

## 3. Numeric targets to confirm at G0

Freeze these before tuning. If measurements require a revision, document the
tradeoff explicitly; do not quietly weaken a gate after a failed run.

| Area | Initial qualification target |
| --- | --- |
| Standard cinematic tier | 1920×1080 output target, steady 60 FPS aspiration; active-frame p50 ≤16.7 ms, p95 ≤20 ms, p99 ≤28 ms on declared representative hardware |
| Clear lower-cost tier | Preserve native-small-screen/900p-equivalent minimum rendering; reduce optional scene/effect cost first. If 60 is infeasible, qualify a stable 30 FPS mode with p95 ≤36.7 ms, p99 ≤45 ms rather than unbounded blur. Do not call this 60 FPS. |
| Equal-quality regression | No >5% p95/p99 degradation versus the matched baseline on any qualified tier without a separately approved fidelity tradeoff |
| Hitches | No recurring stall at asset appearance; zero application-attributable >100 ms driving stalls; investigate every >50 ms event, with initial limit one isolated event per 10 minutes and a zero-event goal |
| Long session | After initial cache fill, final repeated-route p95 no more than 10% worse than the first matched loop; no downward quality ratchet or monotonic live-resource trend |
| Main-thread preparation | Target ≤2 ms p95 per bounded preparation/publication slice; identify every >4 ms slice and every indivisible >2 ms task. Do not hide work outside the measured window. |
| GPU budget | Initial standard-tier GPU p95 target ≤12 ms including auxiliary views; all new feature costs reported individually and in combination |
| Rain/glass addition | Initial candidate budget ≤1 ms GPU p95 and ≤0.3 ms main-thread p95 at 1080p, ≤8 MiB owned persistent state excluding the shared scene source; verify complete system cost too |
| Cold startup | Goal ≤15 s p90 to complete playable opening at 25 Mbps/50 ms RTT on a qualified mainstream device; ≤20 MiB total critical transfer as the initial architecture target |
| Cached startup | Goal ≤6 s p90 on the same device; no missing landscape, late cockpit assets or concealed post-start backlog |
| Streaming safety | Zero missing road/support or clear-view silhouette gaps; zero unready critical admissions; no uncontrolled decode/upload queue growth |
| Existing caps | ≤121 resident terrain tiles, existing 81-tile steady window, bounded worker/light pools, ≤320 MiB tree pages including the 48 MiB close reserve |
| Revisit plateau | After allowed caches fill, equivalent-region live allocations settle within 5% after queues/GPU work retire; no positive trend over five loops. Explain allocator reserve separately from live ownership. |
| Meshlet adoption | Initial target ≥10% improvement in the demonstrated bottleneck, no >5% total p95 regression, no p99/memory/coverage/silhouette regression |

The startup payload target requires measurement of the exact global safety core.
If it cannot fit without losing physical parity, stage the format change behind
its own safety gate; report the unresolved target rather than omit safety data.
No promise of these targets on every GPU. Support the broadest practical set of
native WebGPU devices through observed-performance adaptation, not brand gates.

Photo capture is an explicit high-resolution operation with a separate transient
budget and restored driving targets. It does not excuse a lasting memory or
quality increase afterward. Default driving budgets must include the worst
combined allowed effects, not only each feature in isolation.

## 4. Route and runtime matrix

Use the exact runtime site registry, then record addresses and route lengths.
One initial placement is allowed to establish a route. Once controls begin,
teleporting, pose rewriting, recovery or skipping a segment fails that journey.
Each site route includes receiving road → entrance → arrival → stopping/photo
area → exit → receiving road. Test both receiving-road travel directions and
ordinary reverse/turnaround opportunities. Physics helpers must send inputs to
the vehicle rather than directly follow a path by rewriting transforms.

| Route group | Required scenarios |
| --- | --- |
| City/village | Cold town entry, intersections, façade and tree-heavy blocks, leave and return, 20 s parking diagnosis |
| Forest/country | Dense canopy, winding road, head turns, reverse/U-turn, descending/crest sightlines, gravel/mud transition |
| Coast/lakeside | Keeper Pier complete visit, water/land edge, lighthouse panes, sunless day/dusk/night, exposed horizon |
| Bridge/underpass | Upper and lower levels, flyover entrance/exit, camera clearance, sheltered rain, no duplicate railings/decks |
| Vehicle proving road | River of Hills rises/drops, legal normal tune and separately labelled high-speed tune, landings, safe recovery |
| Destinations | All twelve fixed sites, optional vehicle halls/service loops, photo stop, discovery and return; all 24 site mouths |
| Climatic edge cases | Nonwinter gloomy day/dusk/night first; snow village, rain-to-snow and storm start/stop separately |
| Session | 45–60 minutes, at least five repeat loops plus new regions, phone/camera/photo/menu/radio transitions |

Run the complete native cockpit and chase journeys at final settings. Cold-cache
and warm-cache paths are separate. Use three comparable runs per hardware
configuration; additional runs only for variance/failures. No concurrent builds
or unrelated load during qualification.

Minimum hardware coverage to obtain: Windows integrated GPU, Apple Silicon,
and a midrange discrete GPU. Older supported adapters and Safari/Edge paths need
capability/error checks and sampled routes. Start with browsers that actually
support the required native WebGPU features. If the environment only exposes
software graphics, continue correctness work and leave the hardware gate open.
Do not make the user supply a specific computer to design robust scheduling.

## 5. Fault injection and endurance

- Throttle regional delivery to 25 Mbps/50 ms RTT and 5 Mbps/150 ms; drop one
  optional request, return a wrong hash, fail decode and cancel on reversal.
  Preserve drive support and an intact silhouette; expose genuine fatal opening
  failures without a false Ready state.
- Exercise both forks, drive across cell corners, reverse at an admission
  boundary and revisit after eviction. Mix package versions deliberately and
  prove refusal without corrupting saved state.
- Trigger rapid look, cockpit/chase switches, mirrors, pause/resume, resize,
  fullscreen and return from a hidden tab. Cloud/fog updates must not flash.
- Repeat ten high-resolution photos and gallery/reload checks, staying within
  actual device capture limits; return all temporary GPU targets and object URLs.
- Open/close region and encounter audio repeatedly. Count contexts, sources,
  buffers, listeners and timers; keep shared master controls effective.
- Trigger GPU loss/worker errors/texture failures and prove deterministic cleanup,
  understandable recovery, preserved photos/discoveries and no double owner.
- Check thermal/power-associated changes separately from application retention;
  don't dismiss a software problem because a laptop warms up.

## 6. Visual acceptance in motion

Captures use the same native camera, pose, weather/time, exposure, output pixels
and quality profile. Match real runtime lighting; do not grade after images in
an editor. Include camera pan and moving video: many LOD, AA, grain, wind and
rain defects are invisible in stills.

- **Streaming:** annotate admission timestamps/IDs over normal footage. Zero
  obvious new silhouettes or opaque-object fade-ins inside the discernible view.
  Verify headlight-lit and skyline objects as well as the main forward road.
- **Clarity:** no newly blurred cockpit, road grain, markings or signs; no coarse
  nearby mip levels. Inspect at 100% output scale and during camera motion.
- **Materials/terrain:** no repeated bright stamps, flat clean road edges,
  hovering roots, white puddle patches, excessively smooth hills or lost normals.
- **Foliage:** coherent crown volume before/after LOD, dark wet colour and stable
  cutouts; no gaps introduced by budgeting, no fluttering pixels or jerking wind.
- **Lighting:** lamp surface and emitted pool align; headlamps light rails/walls;
  shadows remain readable and grounded without universal darkness or extra bloom.
- **Fog/sky:** gradual depth/height separation, moving mist, neutral colour, no
  blob/bubble/boundary, no green tint, white tree crowns or cache-swap flashes.
- **Glass:** bead sizes vary, rivulets move along the inclined pane, wipers clear
  their real arcs with thin residual film. No screen overlay on cockpit/HUD,
  repeating wallpaper, double refraction or world/cabin feedback copy.
- **Rain:** compatible density/angle/light response at rest and speed, correct
  shelter/receiving height, contact-driven spray and gradual state changes.
- **Post:** one tone-map chain, preserved highlight colour, restrained grain/
  halation/fringe, no motion ghosts on foliage or obscured driving sightlines.

Use existing ImageGen references before creating new assets. Newly generated
concepts remain visibly labelled; only actual game frames are before/after.
No claim of full-world quality from four selected attractive photographs.

## 7. Driving and sound acceptance

Record speed, RPM/load, tyre slip/contact, suspension travel, yaw response,
stopping distance and recovery events. Compare both dry diagnostic grip and the
wet world default; do not change the world to dry merely to pass handling tests.
Document slalom/constant-radius response, steering reversal, controlled rear
slip, braking through a bend, curb strikes and jump landings. Distinguish sedan
plausibility from reproduction of a particular real vehicle.

Capture continuous audio at idle, steady throttle, acceleration/coast/shift,
wet asphalt, gravel, grass, braking/skid, quiet impact, open rain, cabin rain,
underpass and thunder. Compare at matched loudness and listen on headphones and
laptop speakers. No clipped output, short obvious loop rhythm, duplicate engine
layers or abrupt filter/camera transitions. Thunder follows the same lightning
event with distance delay. Wiper audio follows blade phase. Radio static and
station availability are separately tested; external outages are not app failures.

Second Bell must use the real lower crossing, not the overlying highway. Test
offer/seat/drive/end/revisit, correct quiet intervals, cancelled dialogue, caption
and audio behaviour, persistence, global volume and disposal. It stays opt-in
until its full route and presentation pass. Do not add character meshes or
cinematic cutscenes merely to make the prototype sound complete.

## 8. Existing checks and additions

Run targeted existing checks while changing each subsystem, then integration
checks/builds once the candidate is frozen. Relevant current files include:

- Policy/lifetime: `tests/performance-policy.mjs`, `render-budget.mjs`,
  `stream-work-budget.mjs`, `gpu-frame-queue.mjs`, `tree-page-residency.mjs`,
  `world-lifecycle.mjs`, `pilot-resource-lifecycle.mjs`, `opening-frame.mjs`,
  `opening-textures.mjs`.
- Streaming: `tests/scenery-streaming.mjs`, `county-streaming.mjs`,
  `authored-site-streaming.mjs`, `forest-stream-progress.mjs`,
  `stream-publication-budget.mjs`, `stream-arrival-budget.mjs`,
  `fog-streaming-cover.mjs`, `surface-details-streaming.mjs`.
- Materials/weather: `tests/architecture-materials.mjs`, `architectural-glass.mjs`,
  `structural-material-sampling.mjs`, `material-relief.mjs`, `storm-budget.mjs`,
  `weather-audio.cjs`, `water-material.mjs`; inspect the remaining weather/optics
  suite before adding overlapping tests.
- Car/audio/roads: `tests/vehicle-handling.mjs`, `vehicle-controls.mjs`,
  `native-driving-baseline.mjs`, `recorded-car-audio.cjs`, `road-audio.cjs`,
  `road-contact-physics.mjs`, `road-engineering.mjs`,
  `road-engineering-driving.mjs`, `road-junction-safety.mjs`.
- Native regressions: `tests/photography.mjs`, `photo-library.cjs` and existing
  browser/controller/map/radio checks selected against the files changed.

PR #6 adds `county-curved-qa.mjs`, `site-receiving-surface.mjs` and
`curved-atlas-drive.mjs`; PR #5 adds `second-bell.mjs`. They are draft-branch tests,
not assumed present on main. Keep the normal original-atlas checks too.

New tests should cover new failure contracts: regional seam/hash/version parity,
cancelled-stage publication, glass single-source/lifecycle, bounded wet-film
state, shader-history resets and actual rendered journey/soak receipts. Do not
replace real rendering with mocked readiness or add tests that only repeat constants.

At integration, run `npm test`, `npm run test:world`, `npm run test:county`,
`npm run build`, and relevant optional game-distribution checks from CONTRIBUTING.
Atlas selection additionally requires its exact source/file-hashed acceptance
seal. Preserve pre-existing failures and their reproductions; do not relax
tolerances to manufacture a green report.

## 9. Functional preservation and final review

Verify keyboard/phone driving and disconnect handling, Escape pause, direct mouse
look, cockpit/chase switching, camera/viewfinder/focus, shutter, full-size supported
capture, gallery/reload/delete, old-photo readback, map/notebook/directions,
radio next/previous/static/volume/tab policy, mobile landing and analytics.
Keep radio/peer/analytics network failures distinct from local regressions.

Final evidence directory contains a manifest of source/build/release hashes,
environment and test versions, route receipts, telemetry summary, original frames,
short moving pairs, audio clips, before/after viewer, failures and rollback steps.
No capture-time readback contaminates FPS results. Label any missing hardware,
region, season or full-resolution photo coverage as open.

Deliver a mobile-readable review through an authenticated Cloud preview when
requested for personal access, or an authorised persistent publishing route for
longer-lived sharing. Verify that screenshots actually load at the delivered URL.
Do not rely only on anonymous links into the private repository. In-chat status
must remain understandable even if the external review is unavailable.
