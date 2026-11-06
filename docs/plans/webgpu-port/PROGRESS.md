# Implementation progress — 6 November 2026

Branch: `feature/webgpu-full-port`. Recoverable implementation start: `a341afaaceb6fed6ad8f4db5d96efed99eee59a3`. Main comparison at start: `9c3e639d6a157f8b3a5051f06b19e5a581987283`, ahead 28 / behind 0. Existing work is preserved. **No merge or deployment.**

## Latest checkpoint — foliage colour and light bloom

- [Focused follow-up, matched captures and limitations](FOLIAGE-BLOOM-REVIEW.md), against approved `f026c60`, preserved in a detached worktree. Main remains `9c3e639`; no merge or deployment.
- A shared leaf response restores muted olive colour across near leaves, grass, turf and distant stand-ins. Existing canopy/root shading gains depth. Bloom now retains saturated practical lights and brighter emitter energy with a bounded, hue-preserving shoulder; the existing blur pyramid softens the glow.
- No new assets, textures, targets, lights, geometry, instance caps or dependencies. Fourteen targeted checks and both builds pass; actual GPU channel probes pass. The standalone night test's obsolete hemisphere-fill expectation also failed on unchanged baseline, and was corrected for the existing HDR lighting model.
- The review combines one fresh baseline front-headlamp frame with three previously approved captures whose full runtime, tool and atlas hashes match. All four final native pairs pass with identical cameras, weather and near-grass populations; a coast frame with different incremental publication was retaken and the original retained. GPU grass states and phone/desktop gallery checks also pass. These stationary software-GPU captures do not establish completed journeys or hardware performance.
- V05/V12 remain partial. WG28 remains open; WG29 and A19–A22 expansion remain gated.

## Previous checkpoint — visual-target material and foliage implementation

- [Implementation, actual before/after, critique and limitations](VISUAL-TARGET-REVIEW.md). Baseline `3cd9800` is preserved in a detached worktree; main remains `9c3e639`, with no incoming commits or overwritten work. No merge/deploy.
- Road normal scale, water-film placement and reflection-mask consistency are refined using the existing scanned asphalt. Darker grass/leaves, broader low meadow forms, world-space soil normals and restrained car patina reuse existing assets. No new render target, light pool, grass cap or runtime dependency. The first road finish was too matte and was iterated.
- All 112 quick checks passed during the first candidate run; final affected targeted checks and both builds pass. Native surface-channel and four grass-state diagnostics also pass. A stale GLSL structural-material test was migrated to native channel/ownership contracts and passes. Runtime geometry, physics, atlas and save behavior are unchanged.
- Four fresh paired native captures pass at 1280 × 720 on the shipping atlas, without reported GPU errors/recovery or source changes. They are stationary QA placements on SwiftShader, not full drives or a hardware performance/realism pass. The generated art-direction image is explicitly separate concept art.
- The strategy is only partially implemented. Full channel/lighting, canopy, terrain, architecture, weather, temporal stability and complete journey/performance gates remain. WG28 remains open; WG29 and A19–A22 expansion have not begun.

## Previous checkpoint — visual-target strategy (planning only)

- [Detailed strategy, material/library choices and visual/performance gates](VISUAL-TARGET-STRATEGY.md), with [16 dependency-ordered work items](VISUAL-TARGET-BACKLOG.json). Based on the user's wet-highway target, inspected saved gameplay, current native source and pinned r187 addons. No new runtime changes, assets, screenshots, drives or benchmarks in this checkpoint.
- Fresh main fetch remains `9c3e639`; clean planning baseline `461c7a2` was 35 commits ahead / zero behind. Existing scans, EZ Tree, curved grass and XZ/height fog are retained as starting points. The plan targets art/material/lighting gaps before increasing effect cost; meshlet and temporal-rendering adoption stay measured experiments.
- Historical stationary captures are explicitly distinguished from fresh source observations. Full rendered journeys, hardware frame pacing and WG28 acceptance remain open; WG29 and pattern-language expansion remain gated. No merge/deploy.

## Previous checkpoint — player-centred horizontal fog

- [XZFog source evaluation, native implementation and paired driving-camera views](XZFOG-REVIEW.md). The requested horizontal distance rule runs in TSL with one shared car-position uniform; no WebGL material patcher, cloning or new dependency. The linked CodePen source returned 403; the forum's documented idea was independently implemented and attributed.
- WG17: a continuous horizontal veil takes 16% of the nominal local extinction; the existing moving, lit volume retains 84%. The split avoids two complete fog layers. No near-clear radius, alpha fade or hard distance cutoff. Fog render targets, 24 intervals, six lights and two volume draws remain unchanged.
- Five CPU checks and both builds pass. Seven native diagnostic states pass, with GPU/CPU transmission error at most 2.01e-7 and zero sampled height/translation differences. Main, mirror fallback and photography composition compile/render. This does not measure hardware frame pacing.
- Fresh native cockpit/chase before-and-after views match camera, climate, scenery and 4,676 near-grass roots. No GPU errors or recovery; source/tool hashes remain frozen. Visual changes at driving height are subtle, with no new ring or green cast in these views. They are stationary QA placements, not completed journeys or whole-world acceptance.
- `xz-fog` is registered for the next complete quick suite (112); only targeted checks were run this turn. WG17/WG28 remain open, WG29 expansion has not started, no merge/deploy.

## Previous checkpoint — grass-library adaptation

- [GrassSystemThreeJS source evaluation, native adaptation and actual captures](GRASS-SYSTEM-REVIEW.md). Pinned the MIT source at `b236b2a`, adapting only its circular resting-blade model. Existing native wind, seeded root placement, exclusions, terrain sampling and distant stand-ins remain; no new dependency or meshlet-grass claim.
- WG13: three shared forms retain exactly 42 / 42 / 45 triangles and the 264,192 near-detail cap. Eight curved meadow blades plus two basal leaves, arching sedges and low broad leaves preserve the height envelope. Physical snowfall normals are separate from the retained thin-leaf lighting approximation. The first dark/threadlike revision was rejected and iterated.
- Final dusk, wind-phase, night and winter diagnostics pass. The fresh actual cockpit capture matches the historical camera/weather/tree population and all 5,667 roots / 243,564 triangles, without GPU errors or recovery. It is a stationary QA inspection, not a drive. Pale headlit grass, atlas silhouettes and thin-tip aliasing remain visible; realism acceptance is still open.
- Six final targeted CPU checks and both builds pass; the unchanged placement check also passed earlier in the turn. The new arc test is registered for the next full quick run (111), not claimed as a new full-suite run. Software timing/allocation samples are not hardware performance evidence.
- Main is still `9c3e639`, no atlas/address/save/physics changes, no merge/deployment. WG13/WG28 remain in progress and WG29 expansion remains blocked on pilot acceptance.

## Previous checkpoint — review 04

- [Moving foliage, integrated views, controls evidence and remaining gates](REVIEW-04.md). This is a candidate checkpoint, not a release or Unreal-quality claim.
- WG12/WG14: the paired meshlet representation retains full seeded tree geometry, real leaf maps, rounded normals, canopy response, alpha cutouts, wetness, snow and root-phased wind. A finite conservative compute-stage envelope avoids r187's missing object matrix during bound fitting. A standalone TSL identity-matrix defect was also corrected and verified against the ordinary BatchedMesh result.
- The eight-tree diagnostic records 99.98% paired-to-meshlet upper-crown silhouette overlap in one fixed front view. Reverse and winter renders succeed, and wind changes the crown. These are narrow diagnostic checks; they do not prove moving shadows, reveal/LOD transitions, all viewpoints or performance. Pairing adds roughly 44% source triangles in this fixture.
- The integrated review adapter admits only 12 resident trees (hard cap 24 / 64 MiB extra source geometry), preserving the rest of the game. The first road-facing frame succeeds but faces away from the selected grove, so it does not qualify foliage fidelity. The subsequent close cockpit pair matches all 5,667 ground-detail roots and reports 4,646 scene and shadow clusters, with no GPU errors and finite bounds; both framing and source/tool provenance are recorded. New arrivals remain normally batched. r187 preprocessing is not yet safe to introduce into ordinary streaming.
- The new ordinary-input browser driver's four physics routes pass: lighthouse both directions and civic visitor/photo/reverse-out both directions. The full native lighthouse attempt times out after 900 seconds, about 27 m / 5.68 simulated seconds; no recovery or GPU errors in that partial run. **No completed rendered journey is claimed.** Software WebGPU is the only available adapter.
- 109 existing checks, new paired-geometry/ownership/wind-envelope tests, targeted vegetation checks and both final builds pass. The new test is now registered for future quick-suite runs (110); the recorded broad run contains 109, and the final identity fix has separate GPU/build evidence.
- No atlas, gameplay physics, discovery/photo schema or radio behavior changed. WG28 remains open, WG29 expansion has not begun, and main/live remain unchanged.

## Previous checkpoint — review 03

- [Actual screenshots, material sliders, critique and gate status](REVIEW-03.md). Two native before/after views match camera positions and climate exactly. Reusing admitted scanned asphalt improves arrival paving; pale shore, smooth terrain, uneven vegetation and repetitive building detail remain visible. No Unreal-quality or release claim.
- WG01/WG22/WG25/WG33: the isolated fixture creates two old-format instant prints using frozen WebGL storage/film code, plus two discoveries and saved preferences. The actual native gallery, notebook and settings display them. Full native restart and subsequent baseline API rollback preserve metadata and exact JPEG bytes. Seven checks pass. This is controlled test data, not exhaustive old-save coverage or a full rendered WebGL rollback drive.
- WG02: fresh resident inventory after coast → city records 129 materials, 1,034 source geometries and 76 explicit textures; about 530 MiB source buffers and 906 MiB renderer-tracked allocations. Scope and omitted resources are recorded. No matched baseline, repeated-trip plateau or hardware VRAM claim. The native draw-counter semantic mismatch is fixed; old cumulative `calls` figures are not frame draws.
- WG09: production asphalt borrows the existing scanned road set and skips three redundant generated maps. Owned/borrowed disposal and native wet/snow/normal checks pass. Source changes are `pavement-materials.js`, `render/pavement-nodes.js`, `world.js`; no world data or new visual asset changed.
- WG20/WG32/WG33: **109 quick checks, game build and entry build pass** against frozen production source `f50cfa6`. Existing large-bundle and Jolt browser-externalization warnings remain. Logs and hashes are retained in review 03. Native SSR/grade/timestamp and surface-channel diagnostics pass; these are not gameplay quality or hardware frame-budget measurements.
- Five additional native light/camera views were captured at `be5744d`. They supplement the earlier matrix but predate the newest paving. Do not label them current-material qualification or complete journeys. New capture tooling adds no production imports.
- Main was read again at `9c3e639`; canonical assets/atlas, physics, photo library and discovery implementation still match `a341afa`. No merge, world rebake or deployment.
- Full ordinary-control pilot journeys, motion/weather/shadow acceptance, repeated streaming, far-coordinate precision, eligible rich meshlets and real desktop hardware remain open. WG28 has not passed and WG29 county expansion has not started.
- Fresh physics-only lighthouse journeys pass in both directions (about 1,865 m each); civic photo and service trips also pass both approaches, including stopping, reversing and exit. No pose replacement/recovery within routes. These complement rather than satisfy browser journey acceptance. Large offline collision slices are recorded, not claimed as acceptable performance.
- Actual 960 × 540 keyboard/RAF motion failed the 120-second wall bound on SwiftShader (about 132 seconds observed, eight frames and 0.50 m forward travel, no reported recovery/GPU errors). Retained failure evidence in review 03. Corrected the tool's frame-origin accounting; a lower-resolution controls-only attempt remains separate from full-resolution acceptance.
- The subsequent 320 × 180 controls attempt also failed overall: forward and handbrake phases completed; cockpit/reverse input produced backward movement without recovery or GPU errors, but only ten of twelve requested frames completed before its deadline. Final stopping phase was not run. Both failures are retained. A real desktop GPU is required to qualify motion/frame pacing; a lower viewport is not being used to pass visual parity.
- A fresh native Keeper cockpit capture also passes on the unchanged shipping atlas, with no candidate override and no reported GPU errors/recovery. It is one stationary view, not shipping-world or driving acceptance; the obvious terrain/vegetation fidelity gaps remain. Atlas hashes and actual image are in review 03.
- Updated `tools/profile-laptop.cjs` and the Mac profiling instructions for the actual native backend/adapter and full-callback timestamp scope, retaining explicit WebGL baseline mode and separate result paths. The secure-origin hardware preflight correctly identifies SwiftShader and declines hardware qualification before world loading. Full hardware runs remain unavailable.

## Initial implementation evidence — retained chronology

- WG01: full baseline bundle `/workspace/everwild-before-webgpu-a341afa.bundle`; detached original-renderer checkout `/workspace/everwild-webgl-baseline`. Candidate atlas is selected only by the review tool, not copied over shipping world data. Existing storage keys and atlas files are unchanged. Restore testing with representative old saves remains open.
- WG03: pinned and deduplicated Three 0.187.0. `npm run build:game` passed after native integration and material ports. Dependency/build completion is not whole-game acceptance.
- WG04–05: asynchronous native renderer startup, explicit backend verification, capability/failure UI, bounded device-error logging, device-loss loop stop, opt-in frame diagnostics and explicit capture boundary. No automatic WebGL fallback is accepted as native WebGPU. Hardware/browser matrix remains open.
- WG07–13/WG16–23: existing terrain/roads/markings, pavement, buildings/props, mountain backdrop, water, botany, grass/stand-ins, car/glass/mirrors, lights, weather, fog/clouds and post effects now have native node implementations. This is a source port plus selected runtime evidence, **not proof that every location/variant works**. Full runtime coverage and visual comparison remain open.
- Native forest admission exceeded the guaranteed eight vertex-buffer slots. Packed immutable root/shape/tint/tier fields into one interleaved buffer, retaining separate dynamic readiness/reveal data. Corrected scalar normalized leaf data and instance transforms without changing genomes or placements.
- Native capture initially returned black from a paused browser canvas. Correct render-boundary readback now yields actual frames. Retained failed artifacts; successful shader submission alone no longer passes the capture gate.
- Native approach r3 corrected missing white mountain surfaces; cockpit/chase screenshots and critique are in [REVIEW-01.md](REVIEW-01.md). These are QA-placed native camera views, **not completed journeys**.
- WG14: isolated upstream meshlet pipeline admission succeeds (5,849 clusters, 374,336 triangles, one record). Production full-wind/double-sided/shadow-mask botany is **not qualified**. Regular native WebGPU batching remains active. 199.4ms diagnostic preparation is not permitted in a driving frame.
- WG20: reduced first candidate post chain from five to four full-resolution half-float color targets and removed unused fullscreen depth attachments. Main chain is now explicitly estimated at 36 bytes/pixel (scene depth included; auxiliary effects, mirrors, shadows and swapchain excluded). This remains above the original two-target composer and does not establish memory parity. `post-gate-r11` passes native shader/nonblack-image checks; integrated recapture is underway.
- WG22: repeated photo-mode entry/focus/exit and high-resolution resize preserve owned targets and bounded AO/volume sizes in the updated lifecycle test. Actual high-resolution shutter/gallery/reload gate remains underway.
- WG02: optional native timestamp adapter brackets the whole render callback, including cloud refresh, mirrors, shadows, post and finder. Sampling/readback/history are bounded and never awaited by the animation callback. Unit check passes; actual adapter readback and hardware timing qualification remain open. Resource inventory reports node textures/source buffers with explicit limits, not total VRAM.

## Checks and evidence locations

- `artifacts/webgpu-port/baseline/`, `baseline-mere/`: fresh WebGL native-camera references.
- `native-surfaces-r3/`: fresh native cockpit/chase, populated images, no reported GPU errors, unchanged source during capture.
- `post-gate-r11/`: isolated shader/target-reduction diagnostic, not gameplay.
- `meshlet-eligibility-r2/`: static meshlet diagnostic, not a production forest or performance pass.
- `/tmp/webgpu-regression-baseline.log`: initial selected controls/camera/UI/weather/atlas checks passed; old composer-specific photography check failed and was subsequently replaced with native target/lifecycle assertions.
- `node tests/photography.mjs` and `node tests/webgpu-frame-timing.mjs`: pass after updates.
- `artifacts/webgpu-port/regressions/quick.json`: broader audit in progress. Record individual old-shader test assumptions separately from genuine missing input/lifecycle defects; do not report this suite as passing.
- All browser GPU runs so far use Google SwiftShader on Chromium. **No hardware FPS or frame-pacing parity claim.** Radio/PeerJS availability is separate from local rendering/UI validation; external HTTPS is deliberately offline in screenshot tools.

## Follow-up results

- `native-city-r1`: populated Mere cockpit view and native UI gate pass. Camera switch, look, pause/notebook/map and radio controls exercised through actual UI; external streams intentionally unavailable. Actual 3840 × 2880 sensor photo (4186 × 3514 with instant print border) saved, opened in gallery and retained byte-identical SHA-256 after reload. The recorded discovery value also stayed unchanged; this alone does not cover representative pre-existing saves.
- Evidence correction: `native-ui.json` initially labels its backend WebGL2 because the helper queried an absent field in the generic draw counters. The parent run verifies actual WebGPU, and the helper now calls `rendererInfo()` correctly. Retained the original report rather than silently rewriting it.
- Review identified a missing additional pavement bump layer and incorrect off-axis mirror clip-depth convention. Both repaired. Native four-colour mirror orientation gate passes (`mirror-orientation-r1`); 18 mirror geometry/near-plane cases pass. Updated cloud-cache state test passes with native half-float storage and frozen strip inputs. Integrated gameplay recapture of these repairs remains pending.
- Avoided an unnecessary WebGPU dependency in EZ Tree geometry workers by restoring vendor-only material factories; runtime foliage uses the separate native node materials. Vendor GLSL hooks remain generator/offline-only and must not be mistaken for a shipping WebGL draw path. No vendor license/provenance removed.
- Initial broad audit: **86/107 existing checks passed**. One county-atlas run timed out under simultaneous software-GPU load (a previous isolated run passed); twenty others included old GLSL/composer assumptions and incomplete mocks. Subsequent native fixture corrections pass for groundcover QA, surface detail generation, volume budgets, canopy decoding, viewer anchoring, forest reserve, cloud cache and mirror depth. This does **not** constitute a passing complete suite. Remaining renderer-specific assertions and actual regressions are still being reconciled.
- Removed six one-off migration/transpilation scripts with machine-specific paths; no runtime shader translator is introduced. Generated TSL modules remain the maintained implementation.
- Fetched `origin/main` again: unchanged `9c3e639d6a157f8b3a5051f06b19e5a581987283`; no incoming work overwritten. Source world/assets, physics, album storage and journal implementations remain unchanged.

## Review 02 — additional native evidence

- [Matched coast/city review](REVIEW-02.md) contains five fresh WebGL/WebGPU pairs and local sliders. Same candidate pilot atlas, equal FOV, camera position difference below one micrometre, nonwinter day/dusk/night views. Native visual source is frozen at `be5744d`; baseline at `a341afa`. Each frame is a QA placement, not a continuous journey. The pale shoreline, smooth hills and flat near-ground response are present in both renderers; fidelity acceptance remains open.
- Native GPU channel probes pass for road/concrete/asphalt wet roughness, clearcoat/snow attenuation and non-flat normal/roughness fields. Known-wall SSR and neutral monotonic grade tests pass. These diagnostic panels do not pass game realism gates.
- Actual timestamp readback found and fixed a skipped-resolve bug; inactive pools now cannot repeat stale timestamps, and empty brackets do not add zero samples. One bounded async sample, bounded history, no animation-loop wait. Actual software GPU query receipt is verified; full-game hardware profiling is still unavailable.
- Actual device destruction found an upstream suppressed-loss case. Runtime now observes the loss promise directly, notifies once and stops the loop, while intentional disposal stays silent. Native lifecycle diagnostic passes.
- Actual phone landing/controller entry loads no world renderer; unsupported desktop shows a WebGPU notice. External pairing is unverified.
- **108 quick checks passed** after native test reconciliation. Updated tests retain geometry, ownership, budgets and lifecycle contracts; shader-string assertions were replaced with native bindings plus real GPU component gates where available. Added targeted stale-query checks also pass. A final frozen-code rerun and build are being sealed separately.
- Retired the unused raw-GL timer and obsolete GLSL post shader module after updating their remaining tool/test consumers. Removed 137 unused native-module import bindings with a conservative AST pass while retaining module side effects. See [cleanup evidence](CLEANUP.md). Canonical assets/world, physics, photo storage and discovery code are unchanged from the recoverable baseline.
- Additional native camera/time combinations are being captured against the same immutable visual checkpoint. No continuous-journey, all-material-variant or hardware acceptance is inferred from them.

## Open gates and next work

1. Finish integrated city/coast visual coverage and existing-save verification. High-resolution new-photo persistence and selected native UI controls pass; they do not cover all existing saves or complete journeys.
2. Inspect nonwinter day/dusk/night and weather transitions with cockpit/chase cameras; capture fog, lights, shadows, vegetation motion and water movement. No review gate passes based on an isolated material scene.
3. Complete both pilot journeys in both directions with ordinary controls; repeat streaming loops and measure residency. No teleport/recovery inside a journey.
4. Qualify precision, meshlet-compatible rich foliage, worker/offline preparation, bounds/culling and resource benefit. The static diagnostic alone is insufficient.
5. Hardware/browser frame-pacing/soak/support gate needs real desktop hardware, unavailable here. This blocks release/performance claims, not independent implementation work.
6. WG28 must pass before WG29 county expansion. WG35 closeout remains open. Legacy/offline shader and test cleanup follows caller/evidence review; no blind deletion.

## Rollback

Run the detached baseline checkout with its own locked dependencies, or create a fresh worktree at `a341afaaceb6fed6ad8f4db5d96efed99eee59a3`. The external bundle can restore all existing refs if needed. Never reset or overwrite the user's current branch. No geography/storage migration is needed. `vercel.json` suppresses automatic deployment of this migration branch. The unchanged shipping build remains the production option.

---

# Historical planning checkpoint — 6 November 2026

## Completed in this change

- Read `AGENTS.md`, reference-first instructions, fixed-world architecture/bake documentation, existing WebGPU study results, relevant rendering/streaming/photography/vegetation code and performance evidence.
- Fetched origin and verified main at `9c3e639d6a157f8b3a5051f06b19e5a581987283`; feature baseline `75c9e704699eb09df1521a049850396ad37bf71b` contains main plus 27 existing commits. Existing work preserved.
- Verified npm's latest Three release as 0.187.0 and the official r187 meshlet release/source. Read actual material/object eligibility and deformation/LOD/preparation implementation. Recorded limitations affecting this game's leaves, grass, tree pages and depth policy.
- Created 35 implementation tasks with dependencies, source references, deliverables, acceptance and validation. All implementation tasks remain **planned**.
- Assigned all 276 tracked source files to accountable workstreams; hashed them and 153 asset/world files, 545 tooling/test/experiment files and 7 root entry/build files.
- Defined complete city/coastal pilots, county expansion, resource/hardware measurements, native camera/ordinary-control journeys, storage preservation and proof-based cleanup.

## Checks

- `node docs/plans/webgpu-port/audit.mjs --write` — passed: snapshot generated, no unassigned source files, all task dependencies valid and acyclic, reference files exist.
- `node docs/plans/webgpu-port/audit.mjs` — passed: generated inventory matches current sources.
- Relative Markdown links — checked for local file existence.
- `git diff --check` — passed.
- Application source/assets/dependencies — unchanged by this documentation-only checkpoint.

No gameplay screenshots, new visual assets, runtime build or application test suite were produced/run for this planning change. Existing experiment captures remain historical evidence with their recorded software adapter and scope. No hardware performance result is inferred from them.

## Prerequisites and open decisions for implementation

1. WG01–02: recoverable build/save baseline, runtime material coverage and fresh real-hardware measurements.
2. WG06/WG14: establish a meshlet-compatible precision/depth policy and measure eligible foliage/opaque representations; leaf wind/cutout/silhouette preservation is unresolved.
3. WG15: prove bounded meshlet preparation/streaming. A worker/offline cache adapter is proposed, not an upstream guaranteed capability.
4. WG28: pass integrated native-camera city and coastal journeys before county expansion. The old studies do not pass these gates.
5. WG31: real desktop GPU/browser qualification is necessary for performance claims. Unavailable hardware blocks that claim, not independent implementation work.

No user decision blocks starting the baseline/foundation tasks. This turn stops at the comprehensive plan requested. Commit/push preserves the feature branch; no merge, deployment or production renderer switch.

## First bounded fidelity iteration

- The completed camera/time matrix exposes coarse procedural asphalt on parking/arrival areas. The shipping highway already owns an admitted scanned 2K albedo/normal/packed surface set. Production pavement asphalt now borrows that exact set at its metre scale, keeps existing crack height/weather/snow, and uses a dark neutral bitumen tint. No new asset, map download, geography, collision or parcel identity is introduced. The fallback/offline factory remains deterministic.
- Production pavement now owns five 512 maps instead of eight; borrowed maps are disposed only by the road-material owner. The new ownership/clone test and actual native GPU wet/snow/normal channel checks pass (`surface-contract-r2`). Matched gameplay recapture is pending; visual improvement is not yet claimed.
- Found a native diagnostic semantic mismatch: Three's `render.calls` counts cumulative renderer submissions, while legacy game tools expect current-frame draws. `renderCounters` now preserves the old snapshot contract from native `drawCalls`, exposing cumulative submissions separately. Prior native screenshots are valid, but their old `render.calls` values must not be used as per-frame draw counts. The dedicated counter test passes.
- A second 108-check quick run passed; the newly added counter test and updated pavement-ownership test also pass independently. The quick suite now includes the counter regression (109 checks on the next complete run). No benchmark parity is claimed from these checks.
