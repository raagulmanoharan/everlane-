# Atmosphere pass — implementation and review

This is not AAA acceptance. The live game has not been merged or deployed by
this pass. Work is on `feat/atmosphere-and-visible-world`, based on `bfebfd1`;
main was fetched again and remains `783a59e`.

## Implemented

- Immutable plant groups outside the nearby foliage range are rejected before
  scanning their roots. Existing per-tree frustum culling, mirror proxies,
  near LODs, shadow bounds and instance budgets are preserved. The 121-group
  CPU fixture skips 95 groups at its final sample and visits 3,328 of 15,488
  roots. An initial microbenchmark measured p95 0.450 → 0.340 ms; this is a
  subsystem sample, not a whole-game or hardware FPS improvement. A final
  1,000-sample rerun gives p95 0.467 → 0.348 ms (25.5% lower), with identical
  selected matrix/order SHA-256 across 1,200 positions. Raw timings and shared
  CPU caveats are in `understory-comparison.json` and its two source reports.
- Existing grass and fern roots form tighter, taller thickets in selected
  patches. Mature forest crowns can overlap up to 12% more away from roads.
  No extra tree genomes, leaf geometry, texture pages or plant-pool capacity.
  Soil, pavement, building, water and driving exclusions remain active.
  Wider overlapping foliage can still cost additional pixel shading; unchanged
  geometry counts alone do not prove an unchanged GPU frame time.
- Passing showers cross otherwise rainless county pockets. The former sampled
  dry pocket now receives rain during ordinary twenty-minute climate evolution.
  Pre-rain wind, gradual onset, saturated surfaces, continuous snow transition,
  randomized lightning and distance-delayed thunder remain. Thunder is still
  reserved for sufficiently heavy rain, not every shower.
- Recorded engine/road loops start at independent sample phases and have slow,
  nonperiodic mix variation. Gear samples avoid immediate repetition. Rain gets
  soft irregular water contacts instead of only an even noise bed. RPM pitch is
  untouched, cabin rain stays very low and band-limited, and the existing
  298,309 encoded-byte / 4,885,436 decoded-byte bank budget is preserved.
- Spatial electrical ambience uses bounded nearest-three selection and 12.5 Hz
  audio automation rather than cloning/sorting emitters every rendered frame.
- The existing Second Bell draft is integrated **opt-in**. June uses a static
  5,414-triangle, 1,424,676-byte MIT model derived from the admitted driver,
  loaded near Return Crossing. No live skeleton, NPC AI, new light or population.
  The user explicitly requested this visible figure. Dialogue shares the driving
  audio context/master/limiter; bounded 24 kHz decoding, fetch cancellation and
  pause cleanup replace the draft's independent context. Saves retain
  `elsewhere.second-bell.v1`. Caption/dialogue still work if audio is unavailable.

## Review-driven corrections

The first model export had an incorrect ground origin. It was rejected and
normalized using the actual exported visible vertices; a regression checks
ground contact and human scale. The first booth-side placement was visually
obscured and its pickup zone was different from the supported stopping bay.
The ordinary driving test failed to offer the lift there. The encounter now
uses that verified apron, with a nearby invitation before parking. Both complete
production-car physics journeys reach it and expose the interaction, zero
recoveries, approximately 474 simulation seconds per direction. No route was
rebuilt to make this work. These drives are physics evidence, not completed
rendered story journeys or saved-photo acceptance.

## Visual evidence and limits

`june-concept.png` is ImageGen concept art produced before authoring. It is not
gameplay. The licensed mesh is a restrained, covered character reuse, not a
claim to match the concept's facial or cloth detail.

Forest before/after captures use native WebGPU cockpit rendering, matched
weather/camera/640×360 resolution and explicit final-target readback. Their
source digests and raw reports are retained. The first forest after capture
predates the additional crown spread. It shows only a subtle near-ground change;
thin/pale distant trees remain a visible weakness, not a solved realism gate.
The rejected first June capture is not final acceptance and was invalidated
as source changed during the placement correction. Preserve it as rejection
evidence rather than presenting it as a completed comparison.

The final forest capture (`forest-final-native.json`, implementation `9a555be`)
includes the additional crown spread. Native keyboard camera switches reach
third-person and return to cockpit with finished transitions. Trackpad look,
photo-mode entry, gallery and Escape exit also pass; this does not establish
saved-photo persistence. All four final target readbacks succeed, source stays
unchanged, and no local asset, runtime or device errors are recorded.

Visual critique of `forest-final-switched-view.png`: the wet, dark forest mood
is coherent and the near verge has volume, but distant silhouettes remain thin
and repeated. The linear shoulder, markings and uniform grass band still look
too maintained. The raw 640×360 software capture cannot qualify full-resolution
rain detail, aliasing or foliage fidelity. Keep those visual gates open.

## Open gates

June remains at `?destination=echo_underpass&encounter=second-bell` until the
native offer → ride → end → revisit journey passes. Ordinary game startup does
not enable the encounter yet. Full-resolution day/dusk/night review, moving
windshield/rain listening review, GPU-ready publication without visible
spawning, long-session stability and measured hardware frame times remain open.
This environment exposes SwiftShader software graphics. No 60 FPS, universal
hardware support, 90% performance or AAA claim follows from these tests.

## Targeted validation receipts

- Production build passes. `build.log.gz` retains the actual output.
- Existing understory bounds/LOD/streaming parity, overgrowth access exclusions,
  tree-grove identity/spacing and foliage realism checks pass.
- Weather synthesis, precipitation transitions, persistent wetness and gloomy
  climate checks pass. `passing-showers.json` exercises ordinary weather over
  twenty minutes at three positions, with no forced rainfall/lightning events.
- Both recorded-audio browser suites pass at 44.1/48/96 kHz, including failure
  and disposal checks. Byte/voice limits are unchanged.
- `second-bell-browser.json` passes actual browser loading and lifecycle:
  one shared context, six voice clips, 2,831,360 decoded encounter bytes,
  visible waiting figure, parking offer, pickup, suspension and zero remaining
  scene objects after disposal. This fixture is not a completed vehicle journey.
- `june-interaction-drive.json` passes both complete ordinary-control physics
  journeys and the actual parking interaction, with a 1,350 kg production sedan
  and zero recoveries. Story-unit checks separately cover memory completion,
  pause, persistence, upper-deck rejection and the later second bell.
- Final June cockpit capture has no local asset/render/device errors and an
  unchanged source digest. The diagnostic image is real native software WebGPU.
- [Offline forest slider and June capture](review.html) embeds actual pixels,
  requires no image URLs, and is checked at 390 px and 1440 px widths.

The expanded suite completes with **178/178 checks passing**, process exit 0.
`quick-summary.json` lists every check and the full retained output SHA-256;
`quick.log.gz` preserves that output. The production build and targeted browser
receipts above are separate checks. The final forest camera report passes both
switch directions and UI smoke checks, with unchanged source. No runtime files
changed during these final checks.

The implementation is `9a555be`; this evidence commit adds reports, screenshots,
the browser lifecycle fixture and documentation only. The branch remains
`feat/atmosphere-and-visible-world`. No merge or deployment.
