# Saw Creek · West Reach

The new Free Drive bookmark is `?mode=free&entry=drive&route=saw-creek&weather=rain&view=chase`. It starts in the left lane on solid ground about 70 m before the deck. The crossing also exists on the same road in the story. No new map destination, shortcut, reveal rule or forced journey was added.

## Why this crossing

The coastal road already crossed a tidal inlet on ordinary piers. The existing approach board calls it Saw Creek. The sound is wide here and the road is nearly tangent, with room above the water for a narrow crossing. The towers sit close to the banks, leaving the deepest part clear. On the seaward side a maintenance worker could reach the cable anchorages along a paved service walk. The other side keeps the concrete parapet. The paving ends back on land, where the route returns to a rural verge.

The [design study](study.png) and [prompt](study.txt) preceded the Blender model. The study is a generated reference. The views below come from the game. The island's original alignment, double centre stripe, local vegetation and marine weather explain differences from the study. Keeping a vehicle barrier between the walkway and the carriageway obscures some paving from the chase camera.

| View | Previous | Revised |
| --- | --- | --- |
| Greywater in rain | ![Rain before](before-rain.jpg) | ![Rain after](after-rain.jpg) |
| Dry coast | ![Dry before](before-dry.jpg) | ![Dry after](after-dry.jpg) |
| West landing | ![Approach before](before-approach.jpg) | ![Approach after](after-approach.jpg) |
| Over the water | ![Deck before](before-deck.jpg) | ![Deck after](after-deck.jpg) |
| Elevated inspection | ![Profile before](before-profile.jpg) | ![Profile after](after-profile.jpg) |

## Materials and structure

The previous sky capture multiplied its brightest colours by up to 1.78 before adding them to surfaces already lit by the sky. A strong, smooth clear coat intensified that effect. The revision uses scene radiance directly, widens the filter on enamel only and lets oxidation vary the moisture film. The panel return stays darker than the horizontal steel. The car still uses the 96 px local probe. The glass, paint, rubber and lamps keep different responses to light. Braking is unchanged.

The road is still 7.6 m wide. Its 54 existing intervals cover about 270 m. The open span between towers is about 160 m. A survey of the county's actual grade drives the Blender mesh. Concrete shoes, battered steel towers, diagonal webs, through bolts, rollers, twin main cables, individual hanger sockets, transverse girders, buried anchors, drain grilles, paving joints and a pipe railing follow the survey. The original piers remain outside the suspended span. The rail and kerb geometry use the same traffic faces in the renderer and Jolt. No lane or road graph was resampled.

The bridge uses the county concrete and metal scans. Weather and snow come from the shared environment. The separate structure is requested once within 1,350 m. It is hidden beyond 1,024 m and reuses its decoded geometry on return. The renderer changes the number of indices on a single mesh at 470 and 286 m. The tests exercise a failed download before arrival and the fallback to the original channel piers when tiles are built. This fallback does not retrospectively rebuild tiles that were already streamed.

The first cable version expanded individual flat faces at distance. This opened gaps along the wires. The final export uses radial normals for the rope sections, retained flat normals on the steel plates and a bounded minimum screen width. All 3,542 duplicate positions checked on cable faces share matching expansion directions.

### Source and scope

[Strada's bridge code](https://github.com/Leonxlnx/Strada/blob/49c6e860c5370dbeac152e8b1a59f57cb88c219a/src/bridges.js), [road detail](https://github.com/Leonxlnx/Strada/blob/49c6e860c5370dbeac152e8b1a59f57cb88c219a/src/road-detail.js) and [villages](https://github.com/Leonxlnx/Strada/blob/49c6e860c5370dbeac152e8b1a59f57cb88c219a/src/villages.js) informed the survey-based fit, bounded wire coverage, detail ranges and roadside treatments. See the [MIT notice](../../../../public/assets/STRADA-LICENSE.txt). Saw Creek uses original Blender geometry and Elsewhere's own materials and road data.

## Reproduction

Run from the repository root with the county installed. The two Blender steps are optional when testing the checked-in asset. Blender 4.3.2 saves an editable file in `artifacts/creek/Saw-Creek.blend`. It contains the structure only. The game supplies the deck, carriageway and weather. The compressed GLB is the only new runtime asset.

```sh
node tools/headlands/saw-creek.mjs
blender -b -t 3 -P tools/headlands/saw_creek.py
node tests/saw-creek.mjs
node tests/greywater-driving.mjs --creek
node tools/narrative/bench-build.mjs creek-enamel
node tools/greywater-review.mjs artifacts/creek/satin --creek
node tools/greywater-compare.mjs artifacts/creek/original artifacts/creek/satin artifacts/creek/report 2f56987 50fe050 --creek
```

Run the same review tool from the revised version against a separate checkout of 2f56987 to populate `artifacts/creek/original`. The comparison uses the same seed, viewpoint, resolution, climate and quality. The capture tool fixes positions on the centreline for repeatability. The playable bookmark and driving tests start in a lane. All samples use the game's own rendering. Browser diagnostics are injected only into the local test build.

## What changed in the captures

[Blind review log](blind.md) · [Pixel samples](paint.json) · [Complete frame counters](comparison.json) · [Checks and build costs](checks.json)

A rear-window reflection can be credible at a brightness that makes adjacent paint look like chrome. The first two trials made more of the interior visible but also made wet steel look too dry. The fourth trial preserves the broad patch of sky on the left shoulder, lets rain brighten the top surfaces and leaves the sides alone. Two earlier comparisons favoured the old wet finish. The final independent reader preferred the fourth trial with moderate confidence.

The following values are the 95th percentile of encoded luma over fixed patches of each unedited 960 × 540 JPEG, on a scale from 0 to 255. These are screen comparisons. They do not measure physical reflectivity. See the pixel file for the exact rectangles, medians and spreads.

| Condition | Area | Previous | Second trial | Third trial | Final |
| --- | --- | ---: | ---: | ---: | ---: |
| Rain | Roof | 196 | 155 | 159 | 164 |
| Rain | Boot | 170 | 137 | 140 | 143 |
| Rain | Rear glass | 110 | 74 | 78 | 78 |
| Dry | Roof | 222 | 167 | 168 | 167 |
| Dry | Boot | 144 | 117 | 119 | 119 |
| Dry | Rear glass | 107 | 72 | 73 | 73 |

## Drive and performance checks

* The [test record](checks.json) lists 44 distinct test scripts across the trials. The atlas suite sampled 30,121 locations, including 488 deck samples, and checked connectivity, intersections, support, merges and road height. It does not establish that every view is free of clipping.
* Four simulated drives used the existing Jolt car. The 1,002 m Greywater drives and the 589.67 m and 590.14 m Saw Creek drives all completed on four wheels without recovery. The two crossing drives registered no impact events, no scrape ticks and no airborne frames. Maximum deviation from the lane path was 0.084 and 0.075 m at about 14 m/s. These tests do not simulate a full-speed crash into a barrier.
* The desktop page, CSS and JavaScript dependency set grew from 1,077,286 to 1,078,597 bytes with gzip level 6. The bridge adds 467,468 bytes on approach and unpacks to 3,462,236 bytes of GLB. The cold Greywater request list excludes the bridge. The wire and structure consume 10,548, 22,920 or 35,480 triangles. Only the near detail level is visible in the measured bridge views.
* Both cold runs and the later browser checks used Chromium with software WebGPU on shared CPUs. Other jobs were running. The recorded launch times, JavaScript heap and renderer counters are diagnostic. They cannot establish a hardware frame rate, a load-time improvement or a sustained budget. Hardware motion, low-end GPU memory and a cold high-speed approach remain open in Chapter 15.

## Settled browser workload

Each pair uses a 960 × 540 image and the same camera. Counts include the other passes in the settled frame. Renderer memory here is the full tracked total at that station. It includes asynchronous asset residency and buffer capacities, so a delta cannot be attributed to the GLB alone. The separate elevated view uses a diagnostic camera after the counter sample and is excluded.

| Frame | Draws before → after | Triangles before → after | Triangle change | Tracked bytes before → after |
| --- | --- | --- | ---: | --- |
| Greywater, rain | 605 → 605 | 2,131,663 → 2,131,663 | 0% | 657,378,884 → 657,342,763 |
| Greywater, dry | 602 → 602 | 2,122,110 → 2,122,110 | 0% | 657,378,884 → 657,342,763 |
| Saw Creek approach | 433 → 432 | 1,057,394 → 1,094,194 | +3.48% | 642,638,753 → 651,802,397 |
| Saw Creek deck | 420 → 420 | 1,259,355 → 1,287,510 | +2.24% | 678,571,880 → 682,110,068 |

The steelwork accounts for exactly one draw and 35,480 triangles in each bridge frame. Other scene batches, including the changed rail and pier geometry, also affect totals. Across all four frames the total changed from 6,570,522 to 6,635,477 triangles (+0.99%) and from 2,060 to 2,059 draw calls. Neither the body nor glass required an extra render pass. The current tests do not establish a reduction in shader cost.

## Preview

Branch `feat/west-reach-homecoming`, game revision `50fe050`, preview `dpl_FBVHpNtE1rKJ6sHxz5QrA7vB13wV`. The share credential is deliberately excluded. The [browser run](preview.json) used a fresh session and no QA switches. The downloaded bridge matched the published compressed file byte for byte. Pressing W took the car from rest to 7.08 km/h with no recorded HTTP or script errors. A separate offline gallery test loaded all five pairs and exercised the sliders and detail controls at 1,200 and 375 CSS pixels. The earlier driving tests used the same road and equipment in the two intermediate previews. No production release was requested or made.

![Moving away from the Saw Creek board in the West Reach preview](preview.jpg)

## Collision timing follow-up

A simulated reverse crossing recorded a 94.67 ms peak during concurrent software rendering. The [repeat measurements](drives.json) used six separate Node invocations with the browsers closed. The instrumented driver and the four routes were identical in each invocation. Runs alternated in the order old, new, new, old, old, new. The bridge route was tested in both lanes. All 24 drives completed with no recoveries, no emergency collision builds and four final wheel contacts. No impacts, scrapes or airborne frames were reported on the 12 crossing drives.

| Drive | Median of three run maxima before | Median of three run maxima after |
| --- | ---: | ---: |
| Greywater outbound | 7.68 ms | 7.67 ms |
| Greywater return | 6.53 ms | 7.49 ms |
| Saw Creek outbound | 5.09 ms | 8.46 ms |
| Saw Creek return | 6.36 ms | 6.79 ms |

The largest individual Saw Creek peak was 34.39 ms before and 27.45 ms after. Neither set reproduced 94.67 ms. The per-direction medians rose on the crossing. These maxima include scheduling and garbage collection during the cooperative physics job. They are wall times of single tasks, with only three observations per direction. They do not determine FPS or isolate the cause of a spike. Keep collision publication and cold arrival open for a browser trace on the same physical device.
