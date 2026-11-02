# Connected destination roads and deserted research sectors

This change makes the ten Night Survey sites part of a paved road network. Each site has a distinct highway connection for its outbound route. North Meridian adds a useful flyover and a large drive-through instrumentation hall; Hollow Relay adds a process hall; Stillwater adds a pump-maintenance bay; Last Mile gains monumental pylons and an open colonnade. Vehicle routes pass through campus sectors and courts. Personnel stairs, pedestrian piers, pools and apparatus remain outside the driving lanes.

The implementation follows [the approved plan](../plans/CONNECTED-DESTINATION-ROADS.md) and the user's clarification that driving should mean normal paved circulation through deserted campuses. Stable site identities remain intact; journey layout version 4 changes addresses, entrances and route geometry. Directions, maps and copied links use the actual connected entry ports.

## Visual review

The [before/after gameplay gallery](../../public/review/connected-destinations.html) and [13-page PDF](../reviews/connected-destinations-before-after.pdf) were generated from the inspected captures by `tools/make-connected-destinations-review.py`. They include nine daytime comparison pairs and two separately labelled night inspections. The public gallery also serves the PDF directly.

Nine comparison views cover the highway split, flyover connector, North Meridian arrival, campus context, cockpit hall interior, chase-camera hall clearance, outbound street, survey sanctuary and relay research works. All comparison images are actual full-world game screenshots. The campus context pair alone uses a raised QA inspection camera, clearly labelled in the gallery and PDF.

The [ImageGen reference](../../public/review/connected-destinations-reference.png) was generated and inspected before new geometry. It is a concept, not a gameplay screenshot, and is displayed separately from the comparisons. Original: `exec-5b7e2c34-8f30-46b0-b42d-f913140e0a3a.png`.

## Capture provenance and limits

- Baseline: clean isolated worktree at `cdb7392174948f0fc98848b0384521da5591a8f6`, seed `evergreen`.
- Candidate: clean source commit `72c3efa7e0f655ebee7bab4c6dc1f162fd355fe4` on `codex/connected-destinations`, with source-content SHA-256 `6ffd3db3d5cc415487c841886397ee5d0e4a5ac4948d23cd9096630c36feb2d2`. It includes the visible vessel-support correction after the main implementation commit `37a30ec`. It uses the same seed and corresponding site-local/semantic poses. New planning can select different world addresses, sides, route lengths and road stations; these are not pixel-matched global-coordinate comparisons.
- Native 1280 × 720 Chromium/SwiftShader captures use the production renderer, LODs, texture quality, lighting and passes. No screenshot pixels are retouched.
- The capture tool injects QA-only vehicle/camera placement in memory, settles the production car through Jolt, and hides interface notices. It does not change shipping game source or establish uninterrupted driving.
- Overcast wet daytime is recorded per frame: cloud cover .90, wetness .78, mood .72 and daylight 1. The climate clamps mist to .66. Distance-adjusted overcast season keeps distant sites inspectable; cloud-animation phase is not pixel-matched.
- Every capture records source HEAD, a digest of the complete `src/` content, camera pose, actual weather, render/memory counts and recovery state. Final candidate views use the clean `72c3efa` source and require `sourceUnchanged` to pass.
- The initial empty baseline context image was rejected and is retained only in local rejected artifacts. It must not enter the published gallery or PDF.
- The sanctuary pair uses corresponding approach views rather than identical local positions: the baseline stays on its old main road at fraction .65 (approximately local -96.95, -92.83), while the candidate uses the new paved axis at local 0, -120. Both use the production cockpit camera with an upward head tilt. A rejected off-road baseline pose is excluded.
- Software capture duration and render counts do not establish hardware FPS or performance parity.

Capture command, from the game checkout:

```sh
CAPTURE_PROJECT=/tmp/everlane-connected-baseline CAPTURE_LABEL=before CAPTURE_PORT=5413 CAPTURE_FRAME_OVERRIDES='{"survey-sanctuary":{"anchor":"journey","edge":"main","fraction":0.65}}' node tools/capture-connected-destinations.cjs
CAPTURE_LABEL=after CAPTURE_PORT=5414 node tools/capture-connected-destinations.cjs
CAPTURE_LABEL=after-night CAPTURE_NIGHT=1 CAPTURE_PORT=5414 CAPTURE_FRAMES=north-hall-interior,relay-research-works node tools/capture-connected-destinations.cjs
```

`CAPTURE_FRAMES` selects named views for bounded recaptures. `CAPTURE_NIGHT=1` is a separate inspection condition and must be labelled separately, never substituted silently into the daytime comparison.
The capture tool finds a local Playwright installation or the managed environment's copy; `PLAYWRIGHT_MODULE` can select another module path.

## Implementation and ownership

- The trunk keeps its existing route generator. Shared sampled destination edges supply pavement, paint, road collision, grading, support positions and navigation. The old production loop-only ramps are retired.
- Ground roads follow the trunk while diverging, then grade their own corridors. Flyovers use independent decks, underside clearance, rails, piers and crossheads. A crossing at the same X/Z is not automatically a graph junction.
- Campuses grade individual foundations and routes rather than flattening the entire reserved rectangle. Major halls are shells with clear vehicle portals and side-mounted research equipment.
- Large sites use extent-aware residency independent of their centre terrain tile. Render and collision queries consider structure bounds; manual recovery remembers the actual road and level.
- Streaming prepares bounded prefixes of road choices and follows lateral travel. Normal chunk retirement, fixed light pools and shared material/geometry ownership remain in use.
- Highway barrier and edge-paint openings follow the full paved taper. Town fixtures and sidewalk triangles respect the same road reservation in rendering and collision. Ordinary building compounds are filtered using actual transformed collider bounds, including long fences far from their model origin.
- Research details include dormant vacuum/pressure equipment, process vessels, crane rails, cable trays, control racks, valves and personnel platforms. They form coherent installations outside the road corridor; there are no inhabitants, creatures or crowd ambience.
- Existing Building Tools near/far models supply detailed support wings. All eight file hashes were checked against `public/assets/landmarks/manifest.json`; the models retain the MIT license and pinned upstream provenance recorded in [LANDMARKS.md](../art-direction/LANDMARKS.md). No new external model package or runtime generator is introduced.

## Validation

The implementation passed the 30-check quick suite, the complete 10-check world suite and the production build. The road acceptance suite contains ten checks, including the highway-access regression added after physical testing exposed old walls and an ordinary compound fence across new routes. After the visible vessel-support correction, renderer budgets, road/ownership integration and navigation checks were rerun; the correction changes visible support geometry while preserving all road samples and collision descriptors.

Commands:

```sh
npm test
npm run test:world
node tools/run-checks.mjs roads
node tests/discovery-journeys.mjs
node tests/authored-road-integration.mjs
npm run build
```

The road acceptance checks cover real graph reachability, distinct exits, compatible joins, swept pavement, curvature, grade, ground-road crossing compatibility, underside clearance, source-order determinism and reservations. Their final report results are:

| Evidence | Result |
| --- | --- |
| Connected-road geometry, seeds `42`, `1`, `-379914100` | 30 site plans; 13,169 samples, 23,431 road cells and 1,249 overlapping road-pair checks. Maximum grade 5.400%; minimum bridge underside clearance 7.750 m. |
| Full journey geometry, seeds `1`, `42`, `-379914100` | 22,028 route samples; zero failures. Maximum ground/surface difference 0.0869 m, with all fixture-footprint protection checks retained. |
| Highway-access and ordinary world-fixture regression | 530 open taper cells, including 386 beyond the old small junction opening; 1,554 swept vehicle samples; zero world-collider conflicts. Four sampled lower guardrails remain beneath the elevated crossing. |
| Every site and road, production Jolt car | All 40 road edges across all ten sites driven forward and backward: 80 successful traversals, approximately 41.642 km actually covered, 535,488 physics steps, zero recovery interruptions. Maximum tracking error 1.972 m. |
| Complete North Meridian itinerary | Approximately 2.57 km highway → branch → flyover → campus → hall → exit → highway in each direction, without intervening teleports/resets. Both runs enter the actual hall; maximum tracking error 0.565 m. |
| Crossing levels and recovery | Upper and lower roads each driven in both directions with zero recovery interruptions. Separate manual-recovery checks preserve the upper deck or hall road rather than moving the car to the trunk below/outside. |
| Dedicated campus streets | All nine campus edges passed forward/reverse drives, 18 traversals. Return Crossing has no duplicate campus edge and retains its canopy/underpass through-route. |

The all-road physical report is `artifacts/discovery-detours.json` with `requestedSites: "all"` and `requestedEdges: "all"`; partial diagnostic runs must not replace it at publication. Report hashes and bounded result summaries are copied into the public review JSON. The maximum all-road error includes view/photo turnoffs; geometry tests separately enforce the clear primary-road widths and actual vehicle envelopes.

Collision telemetry separates startup from driving. In the complete North Meridian CPU validation, the initial forward emergency build reported approximately 968 ms, while the subsequent recorded slice maximum was 25.81 ms; the reverse run recorded 12.94 ms after startup. These are validation-host collision timings, not GPU frame timings or a performance-parity result.

Runtime resource checks cover the current 121-chunk limit, independent campus retirement, shared buffer disposal and pooled fixtures. The existing per-site ceilings remain 85k triangles, 40 material draws and 64 collision solids, with authored template buffers under 32 MiB. Real model reuse and the streamed scene are reviewed separately from isolated geometry counters. No hardware frame-rate claim is made.

## Publishing the inspected evidence

After inspecting all candidate images and correcting visible defects, validate both complete captures and publish only the exact reviewed source digest:

Each report's `visualReview` records `status: "approved"`, the reviewer, `sourceContentSha256`, and an `images` mapping from JPEG filenames to their SHA-256 values. The published capture reports contain complete examples. Recreate these annotations after any recapture; a successful render alone does not approve its framing or visible geometry.

```sh
python tools/make-connected-destinations-review.py --check
python tools/make-connected-destinations-review.py --publish --include-night --reviewed-after-sha 6ffd3db3d5cc415487c841886397ee5d0e4a5ac4948d23cd9096630c36feb2d2
```

The generator rejects missing frames, failed captures, pending recovery, changed source, incomplete Codex visual-review annotations and missing/failed required validation reports. The annotations bind each inspected image's SHA-256 and the frozen source digest; they record assistant visual review, not human user approval. It copies original JPEGs, writes public capture provenance and report hashes, and creates the PDF without retouching the images. Generated dependency caches and rejected captures remain local under `artifacts/`.

Optional `--include-night` adds the separately inspected North Meridian hall and relay works night images only after their own `after-night/capture.json` completes against the same reviewed source. They are explicitly labelled additional night inspections with no matched baseline, and are never included automatically or used to replace the daytime pairs.
