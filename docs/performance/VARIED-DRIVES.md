# Varied drives and earlier scenery preparation — 16 November 2026

Baseline: `7234144514d09c43994aa86feda7c34f8dfb8802`, initially clean and equal to fetched `origin/main`.
Working branch: `feature/varied-drives-and-streaming`.

The user reports substantially improved performance, but visible scenery arrivals,
repeated starts and overly straight roads. This pass preserves the preceding
cloud scissor fix, bounded GPU submission queue, upload ranges, worker cancellation,
ground-road fallbacks, cooperative deadlines and adaptive resolution.

## Diagnosis and implementation

1. **Recover existing road work before regenerating geography.** Commit `34e77f0`
   contains a completed road-character candidate that never reached main. Its
   original atlas is still the atlas used by baseline main. Import only its road
   tool, tests, historical evidence and immutable release; do not import its
   unrelated engine-audio changes. Revalidate the candidate with current physics
   and terrain code. Existing road-engineering ImageGen references apply; no new
   visual asset family, texture, model or library is introduced.
2. **Start in different landscapes.** Eight explicit road addresses cover coast,
   forest, downs, fell and highway approaches, with both travel directions.
   Place the car in the correct lane using the actual sampled tangent and road
   surface. Keep four previous area IDs in a separate, bounded localStorage key.
   Explicit destination, route, mood, seed and QA links retain their existing
   starts. Geography, parcel identities, discoveries and photos do not change.
   Blocked/corrupt storage falls back to ordinary random selection.
   The first 600 m at these starts includes approximately 13–37 degrees of
   cumulative turning, depending on location/direction, rather than introducing
   the county through the same long straight each time.
3. **Prepare farther ahead with the same memory cap.** Bias the existing 9×9
   terrain reserve by at most one 64 m tile toward actual travel. Retain a complete
   near-ground region in every direction, the 11×11 retention limit, the same
   cooperative CPU budget and one complete tile publication per frame. Camera
   movement does not shift the reserve. Heading hysteresis avoids window churn;
   reversals update it before the next tile crossing. Startup preload stays at
   220 m; no additional synchronous startup ring is added.
4. **Keep air between the driver and arriving scenery.** Rebalance the existing
   horizontal/local fog split from 26/74 to 38/62 and narrow the moving bank's
   density range from 0.53–1.28 to 0.80–1.25. This fills thin noise pockets without
   raising the densest fog peaks. The near field, neutral/blue palette, continuous
   exponential falloff and moving wisps remain. No new pass, noise texture, ray
   step, shadow map or material clone is added. This is a visibility improvement,
   not a substitute for keeping detailed ground and fallback roads resident.

## Road change and recovery

Selected atlas: `/world/releases/0543542763da23acd135eb7c6cf626e7d03aeeb088b07028bdeb586c6142deec`.
Rollback atlas: `/world/releases/8bf9e74d29bad807c0532bbf1bba763945e6dc354958e453c47e85f8470423d2`.
Both complete immutable releases remain available. Restoring the former
`src/county-release.js` pointer rolls back the road change. The performance and
start changes can be reverted independently. No world-wide rebake is performed.

The imported road pass changes 180.36 km across 57 sections, with broad highway
sweeps and different coastal, woodland and country-road rhythms. It preserves
954,925 road samples, graph topology, junctions, ramps, bridges, measured River
of Hills terrain, parcels, clues and frozen destination plans. The main valley's
sampled near-straight share falls from 84.19% to 34.16%; its longest near-straight
falls from 7.51 km to 3.19 km. Minimum highway radius remains approximately 658 m.
Straight urban streets and engineered spans intentionally remain.

The imported [road review](../plans/road-character/REVIEW.md) and its captures
are **historical evidence from 12 November**, not fresh screenshots or proof that
its audio changes shipped here. Fresh checks and captures for this integration
belong in [varied-drives](varied-drives/).

## Acceptance and evidence

- Fresh [geometry checks](varied-drives/geometry.json): 1,970 physical support
  checks, unchanged protected data and road samples; maximum support difference
  0.204 m including pavement/crown.
- Fresh [start drives](varied-drives/start-drives.json): all eight areas, both
  directions, at least 300 m each using actual Jolt steering/throttle controls.
  No recovery or mid-drive pose changes. These are physics journeys, not
  continuously rendered journeys. Selection exercises 100 sessions plus malformed
  and blocked storage and explicit-link preservation.
- Fresh six regional Jolt drives cover approximately 16 km of valley, coastal
  and forest alignment in both directions, with zero recoveries.
- [Paired town streaming drive](varied-drives/streaming.json): 700 m through the
  same dense town, with real Jolt controls and scripted 33.33 ms frame-pressure
  feedback. Across 85 matching forward tiles, the median publication is
  **52.6 m earlier**. Forward publication median moves from 242.7 m to 296.6 m;
  the nearest forward publication moves from 187.3 m to 230.5 m. No missing-road
  checks or near-ground gaps; both runs finish their queued work. Peak residency
  is 105 tiles against the unchanged 121 limit (baseline 95).
- Typical CPU update cost stays similar: median 3.2 → 3.1 ms, p95 5.5 → 5.5 ms.
  This is one paired CPU-only run, **not an FPS benchmark**. Long outliers remain:
  baseline 2 updates above 50 ms, maximum 82.7 ms; candidate 3, maximum 114.9 ms.
  More work is prepared ahead and total measured update time rises about 4.5%.
  The result supports earlier availability, not a claim that all stutters are
  eliminated or the whole game became a stated percentage faster.
- [Final verification](varied-drives/verification.json): 26 targeted checks and
  the production build pass. The [fresh sealed release receipt](varied-drives/release-validation.json)
  binds all 22 atlas files and current validation sources. County checks cover
  29,968 driving-surface samples, 13 districts and 33,370 preserved lots, plus
  12 control-driven flyover/rural-entry journeys. The [long scenery check](varied-drives/scenery-streaming.json)
  covers 12.98 km, 48,741 retained-tree identity comparisons and exact revisits;
  newly generated trees stay at least 261 m away, with at most 98 resident tiles.
- [Native rendering and controls](varied-drives/native-checks.json): town cockpit
  and third-person captures, keyboard camera switching, trackpad look, pause,
  notebook/map, Polaroid entry/gallery/exit and saved capture passed. The photo
  smoke uses a test-only 768-pixel sensor cap; separate browser persistence checks
  cover reload, exact stored bytes, corrupt/full localStorage and deletion.
  Forest initialization/capture and two rendered drive frames passed, but its
  follow-up screenshot readback exceeded 60 seconds on SwiftShader. That capture
  gate remains unqualified; it is not counted as a successful rendered journey.

### Actual native gameplay captures

These are 480×270 WebGPU captures on SwiftShader, not concept art or high-quality
marketing renders. The two town images use the same cockpit, pose and nonwinter
weather. Foreground contrast is retained; the distant air is subtly steadier.
They are placed view checks, not proof of a completed rendered town journey.

| Town before | Town after |
| --- | --- |
| ![Before](varied-drives/town-before.png) | ![After](varied-drives/town-after.png) |

![New forest-road start through the native cockpit](varied-drives/forest-start.png)

The forest capture uses one of the actual starting addresses. The initial
placement is followed by ordinary native controls; this short software-rendered
smoke check does not substitute for the longer physical drive tests.

## Limits

The available Chromium GPU is software SwiftShader. Native captures can check
shader correctness, composition and controls; they cannot establish MacBook Pro
FPS, quantify a whole-game percentage improvement, or prove that every possible
streaming arrival is invisible. Long rendered highway/town trips on the user's
hardware remain the performance qualification. No merge or deployment is implied
by the historical release receipt or a local build.
