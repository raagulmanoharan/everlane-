# Implementation progress — 6 November 2026

Branch: `feature/webgpu-full-port`. Recoverable implementation start: `a341afaaceb6fed6ad8f4db5d96efed99eee59a3`. Main comparison at start: `9c3e639d6a157f8b3a5051f06b19e5a581987283`, ahead 28 / behind 0. Existing work is preserved. **No merge or deployment.**

## Fresh implementation evidence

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
