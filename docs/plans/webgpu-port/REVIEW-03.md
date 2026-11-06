# WebGPU review 03 — actual material iteration and save compatibility

**The native candidate runs, but it is not release-ready or at the requested realism standard.** This review contains actual game captures, not generated concepts. Main and production remain unchanged.

[Before/after sliders, open locally](evidence/review-03/index.html) · [Exact pose, climate and asset provenance](evidence/review-03/comparison.json) · [Earlier WebGL/WebGPU comparison](REVIEW-02.md).

## First material improvement

Both sides below use native WebGPU. The before checkpoint is `be5744d`; after is `f50cfa6`. Camera positions and FOV match exactly; rain amount, wetness, mist, daylight and snow blend match. Both use the same candidate pilot atlas at 960 × 540 on SwiftShader. These are stationary QA placements, not completed drives.

| View | Before | After | Decision |
| --- | --- | --- | --- |
| Keeper Pier parking | [Procedural asphalt](evidence/review-03/keeper-paving-before.png) | [Existing scanned asphalt](evidence/review-03/keeper-paving-after.png) | Keep the finer aggregate and more readable cracks. The coarse carpet appearance is reduced. Pale shoreline, abrupt ground transitions and simple hills remain unacceptable. |
| Mere civic arrival | [Procedural asphalt](evidence/review-03/mere-paving-before.png) | [Existing scanned asphalt](evidence/review-03/mere-paving-after.png) | Keep the material improvement. Broad tonal patches, uniform parking geometry, repetitive façade detail and uneven vegetation still need attention. This is not reference-level weathering or grounding. |

![Actual WebGPU Keeper Pier material iteration](evidence/review-03/keeper-paving-after.png)

![Actual WebGPU Mere civic arrival material iteration](evidence/review-03/mere-paving-after.png)

The asphalt factory now borrows the highway's already admitted 2K albedo, normal and surface maps, preserving cracks and live wetness/snow. It creates five owned 512-pixel maps instead of eight. Shared scanned maps remain owned by the road system. No new asset download, world bake, road geometry, collision, parcel identity or destination address changed. The factory/clone/disposal check and [actual GPU surface-channel check](evidence/review-03/surface-contract.json) pass. No speed gain is inferred from removing these allocations.

### Unchanged shipping atlas check

[This fresh native cockpit image](evidence/review-03/canonical-keeper-cockpit-day.png) uses the unchanged `public/world/mere-v2` atlas, with **no pilot-atlas override**. [Capture](evidence/review-03/canonical-capture.json) and [atlas/image hashes](evidence/review-03/canonical-provenance.json) are retained. The game loads and renders the real Keeper approach without reported GPU errors or recovery. Dashboard, glass, mirrors, road, trees, sky and distant slopes are visible. The scene still looks flat: broad smooth hills, sparse silhouettes, subdued surface contrast and repetitive barriers need further work. This single positioned view proves neither an entire shipping-world audit nor a completed journey.

## Additional light and camera coverage

These five native views are frozen at `be5744d`, before the asphalt iteration. They supplement review 02; they are not all current-material recaptures. Earlier daytime cockpit views also predate some repairs. A complete current-version journey/time/weather qualification remains open.

| Actual native view | Critical assessment |
| --- | --- |
| [Keeper dusk, chase](evidence/review-03/keeper-dusk-chase-canvas.png) | The warm beacon and blue-grey air work together. The broad pale strip and simple hill silhouettes break scale and natural ground continuity. The chase camera naturally crops the tall lighthouse; a selected postcard view must not conceal that ordinary-player view. |
| [Keeper night, chase](evidence/review-03/keeper-night-chase-canvas.png) | Night mood survives. Foreground detail is weak and the large light band feels flat. Inspect surface response and shoreline composition before increasing bloom or fog. |
| [Mere day, chase](evidence/review-03/mere-day-chase-canvas.png) | The original coarse parking material prompted the bounded change above. Paving and vegetation still form overly tidy bands around the court. |
| [Mere dusk, cockpit](evidence/review-03/mere-dusk-cockpit-canvas.png) | Warm fixtures illuminate real surfaces. Harsh plant silhouettes against the headlights need motion/shadow review. Cabin glass and mirrors need moving-weather inspection. |
| [Mere night, chase](evidence/review-03/mere-night-chase-canvas.png) | Buildings receive practical light rather than displaying isolated luminous dots. Repeated window rhythm and thin planting remain visually obvious. |

## Save compatibility and regression checks

- [The isolated existing-save test](evidence/review-03/persistence-fixture.json) creates two JPEG prints through the frozen WebGL photo/film code, using a retained WebGL gameplay frame. It adds nonempty discoveries and saved interface preferences. These are controlled fixtures, **not private player data or exhaustive historical-save coverage**.
- The actual WebGPU game's gallery opens the old print, the notebook displays both places, and the settings controls display the saved values. A full game restart retains metadata and byte-identical JPEGs. The frozen baseline storage API then reads those same records after rollback. This final step validates the baseline API, not a fresh full WebGL driving session.
- [Actual old print in the native gallery](evidence/review-03/legacy-photo-native-gallery.png). The photograph inside this UI is the baseline fixture; it is not a screenshot of the current native world.
- [109 quick checks and both builds pass](evidence/review-03/validation.json) against production source `f50cfa6`. The existing large-bundle and Jolt browser-externalization warnings remain. The [native reflection/grade/timestamp diagnostic](evidence/review-03/component-gate.json) also passes; its primitives and software timings are not gameplay fidelity or hardware performance evidence.

## Driving checks and the failed motion attempt

Fresh **physics-only** controls drives pass with the same candidate atlas and frozen native source:

- [Keeper Pier, both directions](evidence/review-03/connected-campus-driving-keeper_pier--379914100.json): roughly 1,865 m each, through receiving highway, approach, campus and exit. No recovery or mid-route relocation; maximum tracking error is below 0.64 m.
- Mere visitor/photo trip: [forward](evidence/review-03/mere-council-court-photo-drive-1.json), [reverse approach](evidence/review-03/mere-council-court-photo-drive--1.json). Both include a complete stop, reverse-out and return to the receiving road.
- Mere service circulation: [forward](evidence/review-03/mere-council-court-service-drive-1.json), [reverse approach](evidence/review-03/mere-council-court-service-drive--1.json). Both complete the stop/reverse/exit sequence.

These tests use ordinary analogue pedal/steering inputs and the production Jolt vehicle. They do **not** render the trip and cannot pass browser-journey acceptance. The offline collision telemetry includes large build slices (including a roughly 204 ms warm maximum on one lighthouse run). The concurrent software-rendering workload makes these unsuitable for hardware comparison, but they must not be presented as a frame-pacing pass.

The [960 × 540 real-RAF keyboard attempt](evidence/review-03/native-motion-full-resolution-attempt.json) **failed its wall-time bound**: it produced eight game frames in about 132 seconds of the observation period on SwiftShader, moved about 0.50 m, and reported no recovery or GPU validation errors. The observer began after two early frames; its frame-origin accounting is corrected in the tool. The result is retained as failed, not retroactively passed. The [last actual image](evidence/review-03/motion-attempt-forward.png) is a short motion sample, not a completed route or useful wind-quality review. A separately labelled smaller-viewport controls test does not qualify full-resolution realism or performance.

The [320 × 180 controls attempt](evidence/review-03/native-motion-320-attempt.json) also **failed overall**. Forward and handbrake phases reached their eight/ten-frame targets, and the car stopped. After switching to the cockpit, reverse input moved the car about 1.11 m backwards with no recovery or GPU validation error, but only ten of twelve requested frames completed before the roughly 122-second deadline. The final stop phase was not attempted. [Actual small cockpit frame](evidence/review-03/320-native-motion-reverse.png). Keep both failures: reducing the viewport has not passed the motion, fidelity or performance gate. Hardware qualification is a genuine missing prerequisite, and no hardware FPS is inferred from these software runs.

## Resource evidence and open gates

The [resident-scene inventory](evidence/review-03/runtime-resources.json) observes 129 materials, 1,034 source geometries, 76 explicit textures and about 530 MiB of unique source buffers after the coast → city capture sequence. Five materials use ordinary Three material classes that the native renderer supports: lightning strokes, imported wheels and driver clothing/mask. They are not hidden WebGL shader fallbacks. This inventory does not cover every county/weather variant or deferred builder resource.

At that endpoint Three tracks about **906 MiB** of allocations, including GPU geometry, textures, programs and uniforms. This is not total device VRAM, a leak diagnosis or matched baseline parity. The two-location change in residency is not a repeated-trip plateau test. Main post targets still cost **36 bytes per pixel**, excluding auxiliary effects and shadows; the memory gate remains open. Native draw counters now report current-frame `drawCalls` under the game's familiar `calls` field, with cumulative submissions separately named `rendererCalls`. Older native `calls` figures must not be compared as per-frame draws.

The [desktop profiling instructions](../../performance/MAC-PROFILING.md) and `tools/profile-laptop.cjs` now default to native WebGPU, verify the active backend/adapter, retain explicit WebGL baseline mode, separate external-service failures and reject software/unknown adapters for hardware qualification. [The actual preflight](evidence/review-03/hardware-preflight.json) correctly identifies SwiftShader and stops before loading the world. The real-hardware path remains unqualified; the tool update is preparation for that gate, not a hardware result.

| Gate | Current result |
| --- | --- |
| Selected native material/scene compatibility | Passes recorded cases; rare variants and moving effects remain open. |
| Old/new photo and UI storage | New capture/reload from review 01 and controlled old-save/native restart/baseline API checks pass. Exhaustive old-data and storage-failure coverage is not claimed. |
| Visual realism | **Open.** Asphalt improves; shoreline, terrain shape, vegetation, façade variation and near-surface lighting still fail the target. |
| Complete pilot journeys | **Open.** Neither placement captures nor short control smoke checks satisfy full entrance/arrival/photo/exit routes in both directions and lighting periods. |
| Rich meshlet foliage | **Experimental.** The static experiment drops required wind/shading behavior. Production keeps the richer native batched forest. No measured benefit is claimed. |
| Repeated streaming, precision, motion and hardware | **Open.** Need full routes, resource plateau, far-coordinate inspection, moving weather and real desktop GPU measurements. Only software WebGPU is available here. |
| County expansion and release | **Blocked on pilot acceptance.** No merge or deployment. |

Continue with ordinary-input routes and moving weather/shadow inspection, then targeted fixes tied to demonstrated defects. New visual assets still require an ImageGen reference first. Do not use heavier fog, bloom or a single attractive view to pass these gates.
