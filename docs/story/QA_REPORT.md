# Story Mode V6 · Gameplay evidence

[Brief](../elsewhere-narrative/STORY_MODE_V6.md) · [Scene register](PROGRESS.md) · [Production plan](IMPLEMENTATION_PLAN.md) · [Route](ROUTE.md) · [Driving and rig results](DRIVING.md)

Internal review. Includes spoilers. The rehearsals use the branch starting at `c5b5f3e`. The comparison lane, time of day and assets match the previous West Reach build. Free Roam keeps the original county and controls. The old V3 evidence remains historical.

## Mere County after hours

[The signal](../art-direction/after-hours/tide/film/README.md) · In-engine films of 720 and 1,248 frames at 24 fps. The Blender game edit rendered through 720 frames at reduced resolution. Cycles spot checks include the mast, ignition cut, wipers, board, crossing, reservoir, coast, beacon and title. Corrected the road height, removed duplicate wheels and restored emissive lettering. The native audio mix matched both masters over their entire running times. Full-resolution Cycles animation and Mac performance remain open.

[Harbour and lens review](../art-direction/after-hours/tide/README.md) · [Checks](../art-direction/after-hours/tide/checks.json). Game bundle game-CWJbHXOB.js. The overhead view caught a circular rim extending over the highway. Trimming the mesh to the physical coast removed it. The ferry clearance test identified a separate pinch point. After correction the hull, quay drive and all 36 site and seed cases passed. Pixel tests checked sun, lamp and beacon glare on both renderers. Linux CPU capture costs include readback. Hardware pacing remains open.

[Weather and approaches](../art-direction/after-hours/weather/README.md) · [Game footage](../art-direction/after-hours/weather/drive.mp4) · 318b8a6, game-Drkgjhn4.js. Packaged drive and resume passed. 19 stops on desktop and touch, 22 scripted Jolt drives, 17.47 km. The WebGPU fixture held a flat road at zero false shadow pixels and left front-lit foliage unchanged. [Timing samples](../art-direction/after-hours/weather/probe.json) include readback on Linux software graphics. No MacBook measurements.

[Fieldbook](../art-direction/after-hours/Elsewhere-Fieldbook.pdf) · 537c060. Checked all 60 view switches at 375 and 1440 px. Inspected the 28 PDF pages. On a further reading the second reviewer could identify the turnoff on the phone. In the packaged game, Chromium opened Drive, drove, listed all 19 places, routed to the baths, loaded the local survey and resumed. The ZIP passed a CRC check. Both local preview interfaces returned exact copies of the files. External authenticated access and MacBook performance are unverified.

[Approaches](../art-direction/after-hours/README.md#the-last-turn) · [Harbour runs](../art-direction/after-hours/harbour-runs.json) · Following 984b3d6. Rechecked parking and regional cut in both directions after correcting the waterline. The browser ran all 19 stops with mouse and emulated touch. Independent agents read the stills. Route length, approach length and the turnoff are now distinct. No MacBook timing or human test.

[Photos and construction notes](../art-direction/after-hours/README.md) · [Jolt runs](../art-direction/after-hours/driving.json). The packaged game opened in Linux Chromium using compatibility graphics. The title entered Drive, accepted steering controls and displayed 19 public stops with a route to the baths. The separate map fixture routed every stop with mouse and emulated touch and restored Continue. The island simulation covers 24 through runs, 22 parking approaches and nine additional short drives. Shelter, screen and access changes do not constitute a story acceptance or a physical device benchmark.

## The two passenger performances

[Rehearsal and gameplay frames](CAST_AUDIT.md) · [Blind readings and complete scene audit](STORY_COVERAGE.md) · [Acting sheet](PERFORMANCES.md) · [Test list](evidence/cast/tests.json) · [Drive log](evidence/cast/run.json)

The comparison starts at `4b26a39`. Story Mode V6 uses two physical passengers. Both were fitted in Blender with the Google GNM Body identity basis. The older five-character manifest remains compatible. No model weights, reader, report, screenshots or rehearsal video are part of the playable build.

| Check | Result and limits |
| --- | --- |
| Character budget | Close view adds 480 triangles to each rider with no new draw calls. Both desktop files together grew 51,388 bytes. Both phone files grew 51,216 bytes. The actor remains streamed. The [asset checker](../../tools/narrative/characters/check.mjs) verified the skeletons, image budgets, resource release, output hashes and agreement of geometry between both tiers. |
| Pose and contacts | The [rig test](../../tests/story-v6-riders.mjs) covers both tiers, fingers, door sweep, supporting foot, floor contact, eyelines, page response, shutter, visibility, resume and exits. The test loads of 71 kg and 76 kg settled the passenger corner 9.05 mm and 9.68 mm. A larger shoulder turn and a more extreme case rotation both failed contact tests and were rejected. |
| Actor cost | In the first complete passing suite the non-rendered adapter took 0.30 / 0.77 ms median / p95 for the Photographer and 0.052 / 0.333 ms for the Stranger. Under load while rendering and rebuilding the measured wall-time p95 reached 7.37 and 0.37 ms respectively. See the paired thread timing below. This load-sensitive CPU timing excludes the GPU, streaming, full frame and driver input. |
| Story and recordings | 26 narrative test files passed. Eight simulated journeys, all four pickup decisions, 18 script entries, eight environmental clues, 122 matching lines and recordings. 29 sound cases include delayed first words, captions, interruptions and a stalled decoder. Silent captions intentionally replace a whole missed recording instead of entering halfway through it. Successful HTTP responses alone cannot prove audibility. |
| Reversal | The earlier sweep of 140 coastal speed combinations missed a player creeping to the end of a hidden bend. The additional 78 returns cover 13 directions × 2 save representations × 3 accelerations. All reached credits and continued driving. In 34 cases the glass started within the five-second fade. A four-address Node probe measured 0.27–2.75 ms on the first request per address and 0.038–0.185 ms warm p95. The lookup only runs under blackout. The atlas and timing tests exclude rendering and Jolt. |
| Map and modes | Browser tests for desktop and phone layouts passed after running the local server with network permission. Seven saved chart stages from an earlier drive and Free Roam were checked separately. |
| Graphics loss | A Mesa software adapter lost the device during startup. Cleanup attempted to invoke an uninitialised audio listener. The code now handles early loss before listeners bind. The original adapter failure remains unresolved. Desktop images below use SwiftShader. |
| Blind review | Independent agents judged individual frames, randomly ordered stills, sequences, voice clips and two transcript paths. Their readings and the rejected changes are in the linked reports. This is partial evidence. Nobody has yet confirmed comprehension while playing a full uninterrupted hour on target hardware. |

### Seated animation cost

[Measurements including the more variable concurrent pass](evidence/cast/timing.json). The same test harness from this revision ran in two work trees with the corresponding sources and GLBs, in original, revised, revised, original order. Run `node tests/story-v6-riders.mjs --bench` on Node 24. The loop times the actor update alone over ten 600-frame blocks after two warm-up blocks and reports the median CPU time per step using `process.threadCpuUsage()`. After the software rendering finished, the mean of the two medians changed from 0.088 to 0.110 ms for the Photographer and 0.028 to 0.032 ms for the Stranger. The Photographer is costlier. A character is active only during the ride. The comparison cannot predict frame rate on a Mac or phone.

### Browser drives for this change

The local QA game uses the production driving systems with test access enabled. The runner starts the car and uses real throttle before a road follower drives Touring Jolt, with a planned voluntary stop near minute 42. It advances the simulation between sample points. Loading, plotting marks, inspection and pause handling affect wall time. There is no measured hardware FPS or unassisted human journey here.

- **Desktop** · Chromium, WebGPU SwiftShader at 1280 × 720, stepped 45-second opening, keyboard ignition. 47.5 km/h on the coast followed by 55 km/h. The build includes both revised GLBs and the first acting pass. The later hair, hands, palm shading, glance, voice preparation, short-return and watched-passenger refinements were tested separately. At 3,502.4 active seconds the car had travelled 50.46 km. All 18 events completed. All 122 captions matched in order and all 122 distinct recordings responded successfully. No page errors. The map opened and closed without moving the car.
- **Skipped opening** · Chromium touch emulation, graphics draws disabled. At 47.5 km/h the sedan was already 5.33 km into the route at 7:00. The optional familiarity exchange expired. An explicit expectation that it would play failed. There were no page errors. Both passengers, the later observations, manual second ignition, map and continued driving ran. This is retained as a failed expectation.
- **Repeated approach** · The second touch run starts more slowly at 42.5 km/h to put the 5.1 km bend inside its authored period. The conditions in the game were unchanged. This build includes the short-return fix and revised face meshes. It predates the final palm shading. The bend played at 7:35. All 17 events after the skipped opening completed. All 107 subsequent recordings were requested and returned successfully. The post-credit map retained position after 50.46 km. This is a continuity check with rasterisation disabled. It is not a phone performance test.

Reproduce the timing survey with `node tests/story-v6-sequence.mjs --coasts`. Run the fast independent branch checks with `node tests/story-v6-coverage.mjs`. The browser harness expects the game build and a local Chromium.

```sh
VITE_STORY_QA=1 VERCEL_ENV=preview npm run build:game
DESKTOP_SIZE=1280x720 KPH=55 COAST_KPH=47.5 STOP_AT=2520 \
  MARKS='^(window|photographer-(glass|handoff|ground|cabin|settled)|photographer09-cabin|stranger-(glass|middle|cabin)|paper-cabin|stranger14-cabin|reveal14|return|continued)$' \
  node tests/story-v6-browser.cjs --desktop --road --study-opening
NO_SHOTS=1 KPH=55 COAST_KPH=42.5 STOP_AT=2520 EXPECT_BEND=done END_AT=3600 \
  node tests/story-v6-browser.cjs --road
```

## The turn you almost miss

[Measured site plan and unprompted reviews](../art-direction/site-design/discovery.md) · [Film](../art-direction/site-design/approaches/approaches.mp4) · [Parking results](../art-direction/site-design/parking.md) · [Roads](../art-direction/site-design/arrival-campus.json) · [Shoulders and vegetation](../art-direction/site-design/drives/sightlines.json)

The test boundary is the 12 county destinations, five visitor lanes and two town street fronts. The 25 Blender additions are distributed across those places. A service door, utility cabinet or the town clock does not need its own driveway. This entry supersedes the open driving and survey items in the earlier visitor study below.

| Check | Evidence |
| --- | --- |
| Twelve road-to-road drives in both directions | Touring Jolt, 60 Hz, 0.8 wetness. Full run repeated after tapering. Repeat both directions again at the wharf, terrace and baths after lowering soil. 24 passes include two manoeuvres at Return Crossing. The pilot slows and merges early. Rejoining too late can still hit a rail. |
| Eleven remaining parking branches | 22/22 turns in, four grounded wheels at zero speed, arrival recognised, back out, drive forward at least 30 m. Nearest parked corner at Last Mile went from 3.94 m inside the moving lane to 5.019 m clear or better. Sad Hill went from under 0.4 m clear to 2.428 m or more. The survey now recognises the actual bay on the access spur. The two directions always start on the campus street. |
| Five short approaches | [Ten wet runs](../art-direction/site-design/drives/checks.json) covered 3,079.4 m with three-second stops, max error 0.603 m, zero recoveries. Separate drive-bys checked the two urban streets in each direction. |
| Pavement and ground | 90,625 paired samples across the visitor drives. At the 12 primary forks, 1,095 points on tapered entrances clear soil by at least 13 mm. The first check failed on up to 48 mm of soil. Local cuts fixed those three mouths. The tree pass retains 311 additions in ten groups of sites, at least 6.007 m from a road edge in the sampled data. |
| Memory and signage | The two upland stops keep the old map addresses. A moving sightline can suggest a roof without visiting it. The previous 38 stop alternatives, saved visits and the lower cinema bay still pass. Plate alignment, orientation, entrance direction and a separate face for the cinema turn on the port board have automated checks. |
| Recordings | 19 places, 31 on-demand recordings and 21,176 poses. Camera replays use the actual desktop scene and recorded car translations and rotations. Wheels and chase smoothing are reconstructed. The edited film samples a 15 Hz recording at labelled rates, using Three's WebGL compatibility backend on a software renderer. A 512 × 288 silent review copy does not measure GPU frame rate. Some shots precede the final sign print and outer white line changes. The [paired runs](../art-direction/site-design/drives/pose-deltas.json) differ by at most 0.116 m across 600 approach positions. Scanned props in the physics harness use simplified test meshes. The film uses game assets. |

The [final film](../art-direction/site-design/drives/film-index.jpg) has 1,306 decodable frames and 20 chapter keyframes in 87.067 seconds. Town shots play at 1×, the rest at 3×. A local range-enabled Chromium check at 390 and 1,280 CSS pixels opened the parking chapter by hash, played, wrapped to the first chapter, jumped between six clips and checked replay destinations and layout width. These are browser viewport checks. The recording is silent. The review pages are supplementary and never start during a normal drive.

### Cost and follow-up

The point array for the two maps now costs 9,600 bytes shared, previously 6,592. The visitor drives cost 145 pavement panels and 280 triangles before skirts, previously 98 and 186. The 32 m drive index and cached 64 m vegetation tiles limit local work. At most 20 new trees were retained on any one sampled tile. Node timings under other rendering loads are in the survey data. Compare on the same GPU before attributing any performance change. A local Chromium test of the earlier preview build on the safe preset checked first load, play, the Last Mile bay, reverse lamps and switching to High Pass. It saw no added visits, localStorage writes or IndexedDB databases. Only the chosen parking trace loaded. A local ordinary release build excluded the review HTML, the film directory and the replay hook. The road-only suite passed, including the first two unrailed flare panels and 112 rail panels on 11 tiles. The five visitor lanes passed both routing directions, hidden pins and through traffic checks.

The map-free checks use unbriefed agents on numbered gameplay frames. Human recognition at natural speed in different weather, real-time native rendering, steering feel, moving mirrors and every possible path through a parking area remain unverified. A reviewer who decides to stay on the highway has made a valid choice.

### Reproduce

From the repository root run the following against the published county atlas.

```sh
node tests/arrival-campus.mjs
node tests/arrival-campus.mjs --stops
node tests/arrival-campus.mjs --parking
node tests/arrival-driving.mjs
node tests/arrival-geometry.mjs
node tests/road-site-anchors.mjs
node tests/approach-discovery.mjs
node tests/story-v6-reach.mjs
node tests/arrival-signs.mjs
node tests/arrival-navigation.mjs
npm run test:road-only
node tests/field-records.mjs
VERCEL_ENV=preview npm run build:game
```

Serve the preview build locally. Pass the local origin to `node tests/approach-film.mjs` and `node tests/field-gallery-smoke.mjs`. For an offline re-render with Chromium, the local asset server and FFmpeg, run `PACKED=1 WEBGL=1 node tools/site_design/drive-capture.mjs artifacts/render all` followed by `python3 tools/site_design/drive-export.py artifacts/render artifacts/clips --reel artifacts/approaches.mp4`. Fresh renders use current print, terrain and lighting. Expect small version differences from the field film.

## Visitor drives

Earlier survey, retained for comparison. See [the current tests](#the-turn-you-almost-miss) for revised measurements and completed parking runs.

[Image study, actual captures and lane plans](../art-direction/site-design/arrivals.md) · [Navigation at the wharf](../art-direction/site-design/arrival-signs.md) · [Survey data](../art-direction/site-design/drives/checks.json) · [Campus tests and unresolved risks](../art-direction/site-design/arrival-campus.md)

### What changed after checking the sites

- At High Pass the soil beneath the bothy fell 936 mm. Lowering the entire building buried the first tread. Keeping the model at its surveyed height leaves about 15 cm from ground to tread. The shelter datum came down 65 mm. A guardrail blocked the way from the lay-by to the steps in the first Crescent Water view. Both stops now have a narrow pedestrian opening and landing. The six exterior surveys in `road-site-anchors.mjs` passed.
- At Greyhaven, a timber barrier extended across the old parking taper. The first Touring test hit it 18.83 m before the bay. The barrier now stops where the **remaining island** narrows. `story-v6-cinema.mjs` passed all four original drives in both modes and checked 6,803 surface samples per mode.
- The first terrain survey put the bank up to 42 cm above the centre sightline from the new court. The revised seated-eye test clears terrain by at least 1.49 m at the four stopping stations. The test checks facing and looking away. The terrain results alone missed the projection booth.
- An unbriefed reader of the two early Greyhaven frames would have missed the turn and kept driving through the stop. The upper terrace gained a pair of advance signs, three sets of worn bay marks, reflector discs and coping joints. A wider cut softens the repeated triangular hillside. The reader reviewed only those early stills.
- A second unbriefed reader recognised the split in the wider shot but would still have missed the cinema. They took the centrally placed projection room for a garage. We moved the cabin to the side in Blender and pointed the ports at the screen. The stair initially sank 207 mm into the rendered slope. Raising it 350 mm left a measured 146 mm step to the ground at the tread centre. The exported mesh check now rejects a cabin protruding into the viewing cone. Two light-coloured advance boards, a sign at the fork and a parking board use existing county materials. The two local sign faces add two short-range 512 × 224 textures. The cabin still has 6,748 triangles and uses 8,460 additional compressed bytes. Total for 25 updated assets is 1,328,117 bytes.
- A third unbriefed reader, seeing the final approach, terrace and overhead stills in that order, chose a bay on the right. They could not read the fork sign from the first frame and were unsure whether the blank screen was a billboard. The first frame is about 64 m before the island board and after the advance board. Confirm the full approach with a new driver in motion. Recognition from a single distant frame remains open. The lower bay was checked separately.
- Return Crossing’s outlying decorative lot was 38.74 m from the nearest exit centreline. There are now three actual spaces on the apron. At Hollow Relay the bench leg crossed the approach. Moving the bench clear resolved the intrusion. The viewpoint at Last Mile remains a roadside stop.

### Checks on the active county

| Check | Result | Evidence |
| --- | --- | --- |
| Geometry | Five drives, 61,250 paired samples of through and visitor pavement. No sampled root, wet cell or terrain overlap. Minimum clearance to the terrain mesh exceeded 49 mm on the through lanes and 100 mm on the new lanes. | `tests/arrival-geometry.mjs` |
| Handling | Ten directional passes over 2.381 km. Touring, wetness 0.8, 7 m/s target. A three-second stop on each pass, no impacts, scrapes, recoveries, dropped wheel contacts or emergency collider builds. | `tests/arrival-driving.mjs` |
| Navigation | Both ends of every lane route in and out. No through trip cut across a parking area. Undiscovered pins stay hidden. Existing map, navigation and save checks passed. | `tests/arrival-navigation.mjs`, `map-navigation.mjs`, `v3-navigation.mjs`, `v3-map.mjs`, `v3-knowledge.mjs`, `v3-save-history.mjs` |
| Desktop maps | Chromium restored seven recorded WR4 checkpoints and rendered the unrestricted Free Roam chart. The separate desktop UI check passed read-only controls, preview loss and physical visits. This is restored history, separate from new driving tests. | `tests/story-v6-chart.mjs`, `tests/story-v6-map.mjs --desktop` |
| Story | Prior visits survive. A drive-by alone cannot visit the new courts. The tunnel and old viewing bay are valid alternatives. The approach, both story clocks and 38 alternate stops are covered. | `tests/story-v6-reach.mjs`, `story-v6-geography.mjs`, `story-v6-sequence.mjs` |
| Twelve campuses | 66.21 km of progress across the 24 route tests after rechecking short merges. Both Return Crossing parking manoeuvres passed. The other 11 branches have surface, static clearance and wet settling checks. | `tests/arrival-campus.mjs`, `--stops`, `tests/arrival-campus-return.mjs` |
| Buildings and signs | 26 approaches to the 13 signed stopping points. Gates placed clear of bend rails on the released county. Campus template, road-only and clearance checks passed. | `tests/arrival-signs.mjs`, `destination-scene-roads.mjs --atlas`, `authored-discovery-renderer.mjs`, `community-site-clearance.mjs`, `county-surface-context.mjs`, `road-only.mjs` |

### Cost and scope

The five lanes use 98 local panels and 186 pavement triangles before skirts and railings. A 32 m spatial index avoids testing every drive during road queries. The two maps share 6,592 bytes of extra point buffers. A warm Node 24 diagnostic measured median times of 0.65 µs for a terrain lookup off the drives, 1.77 µs per local pavement probe and 42.93 µs per local grade sample on the shared CPU. Reproduce with `node tools/site_design/access-survey.mjs --timings`. The grade is sampled while preparing terrain. These costs exclude rendering, physics, startup and other game systems.

Driving tests use automated steering and pedals in the physics engine. The desktop stills use the actual WebGPU build under software rendering and independent camera positions. They do not establish native GPU frame rates, uninterrupted streaming or human recognition in motion. Some wide inspection views show abrupt distant terrain transitions. Review the remaining individual approaches in changing weather. The earlier turn-in on four campus tests is a change to the test driver. A driver holding the shoulder too long can still strike the resumed guardrail.

## Sites of Mere County

[Phone guide](../art-direction/site-design/Elsewhere-Site-Guide.pdf) · [Design and reproduction](../art-direction/site-design/README.md) · [Mesh counts](../art-direction/site-design/measurements.json) · [Drive records](../art-direction/site-design/checks.json)

Based on West Reach `65a048c`. All 18 map destinations receive a distinct Blender addition. Seven existing story settings receive physical fittings. The county survey, route and story director remain the source of presentation and access. The projection room also appears in Free Roam. The cottage only gains trim when the existing house variant is present.

### Review and correction

- The first in-game approach exposed a catwalk crossing the image. Turning the gallery around its local axis put it behind the sheet. The mesh test now rejects any such intrusion into the projection area.
- One unbriefed reader recognised the cottage and the projection booth. On the approach they saw a billboard and a continuous wall. At the steps they suspected a blocked path and plants through the seats. They saw no definite floating pieces. The revision adds a weathered red CINEMA heading above the original title, moves the seats forward 0.8 m and clears a cross aisle. The pedestrian gate stays closed. Ambient light still reaches the timber, and both ports stay unlit.
- A second unbriefed reader identified the cinema and the marked parking bay in the revised stills. The gate was hard to pick out and the stair handrails appeared to stop in midair. We raised the existing gate by 36 cm, gave the leaves timber slats and rebuilt the landing guards and handrail returns. The reader also questioned the short snow fence, the uphill edge of the bothy and the fan house footing. Review those ground transitions from the road in motion.
- The bothy and fan house initially intersected tree roots. Local ground-cover exclusions reserve their modest footprints. The fire station has two solids. The Grove adds one small solid and Orchard adds three. Orchard's rear stair box includes the space below the flight. Static shapes remain if an optional visual download fails.
- The first combined budget at Sad Hill was 29 draws against 28 allowed. Sharing an existing batch between the stone chips and the valley limestone restored the limit. The template fixture now checks every campus with its additional mesh.

### Repeatable checks

| Check | Result and boundary |
| --- | --- |
| `tests/site-details.mjs` | 25/25 actual exported files. Compressed and already expanded HTTP responses, normals, colour, physical channels, one mesh, prefetch, eviction, stale house response and disposal. The initial 25 files totalled 1,319,657 bytes and 127,304 triangles. Largest individual geometry attribute and index buffers total 679,248 bytes. One shared material, two sampled county scans, no new image maps or light pools. |
| `tests/road-site-anchors.mjs` | 12 automated Jolt passages, 1,451.66 m combined. Both directions at all six roadside sites. No impacts, scrapes, flights or recoveries. Largest centreline tracking error 0.181 m. Includes footings and tree samples. |
| `tests/story-v6-cinema.mjs`, `story-v6-geography.mjs` | Each mode and direction entered, held and left the cinema bay. 6,803 pavement points per surface check. Seat and cross-aisle clearance, both marquee lines, title and camera rays tested. Six positive sight stations in each forward view and none on return. These sight tests use the game template. The added screen hardware is checked separately in the mesh test. |
| `tests/authored-discovery-renderer.mjs`, `authored-site-streaming.mjs`, `community-site-clearance.mjs` | Passed private staging, cancellation, shared ownership, colliders and geometry tests. The lowest point of the suspended clock clears the lane by 6.45 m. Fixture budgets exclude the optional existing headland models and surrounding world. |
| Road and geography | `crosstown.mjs`, `road-only.mjs`, `county-surface-context.mjs`, `v3-world.mjs`, `sad-hill.mjs`, `sad-hill-arena.mjs` and `sad-hill-woodland.mjs` passed under Node. |
| Story | `story-v6-reach.mjs` and `story-v6-sequence.mjs --coasts` passed, including both rides, map reconstruction, the windows and 140 sampled coastal speed combinations. |
| Release | `npm run build:game` passed. All 25 files matched the source bytes. No Blender library, art-direction folder or prompts shipped. The existing large-chunk and Jolt browser externalisation warnings remain. |

### What remains unverified

The desktop image checks used the ordinary WebGPU profile with SwiftShader at 1024 × 576, a disposable save and placed cameras. The test frames are separate from the 25 geometry studies. A frame can reveal a bad contact or blocked sightline but cannot measure motion. No claim of hardware FPS, no mobile benchmark, no uninterrupted drive around every site and no follow-up recognition result at road speed. Check adverse-weather visibility and cold network arrival on a real device. The new meshes are optional. Their arrival may be late on a slow connection.

## The road he remembers

[Visual walk-through](ROAD_MEMORY.md) · [Scene register](PROGRESS.md) · [Story opportunities and access](ROUTE.md#following-the-places)

West Reach game revision `1ec57c9`, based on `675b895`. The chart and save changes are incremental. V6 now draws remembered addresses in the same cartography as the player's driven road. The destination browser remains specific to Free Roam. There are no new performances, mandatory visits, player-facing progress counters or routes set by the voices.

### What changed under test

- **Captions.** Chromium at 1440 × 900 computed 14.976 px, #ffdf69, transparent background, no background image and no backdrop filter during the opening, pickup and normal play. [The desktop frame](evidence/wr4-caption.jpg) displays the last line of the opening. With software rendering the shutter request at 16 s returned late. The frame is evidence for type treatment only.
- **Route.** The planning graph found 19,668.65 m to the viewing bay from ignition. The closest of the 18 original destinations is 3.55 km from the reference drive even in a straight line. A minimum spanning tree in straight-line distance through ignition and those places measures 217,353 m. That lower bound excludes bends and backtracking. Keep the optional detours and the shorter circuit.
- **Access.** [Four Touring Jolt drives](../../tests/story-v6-cinema.mjs) started roughly 80 m from the bay. Both directions in both modes entered, stopped for 3 s, then joined the road without a collision, wreck or recovery. The test checks each tyre within 24 m of the bay centre. All four stayed in contact on asphalt. The 6,803 height samples across the ten new triangles had 35 mm minimum clearance from the underlying terrain. The viewer still needs to see the front of the screen to hear the line. [The bay](evidence/wr4-bay.jpg) was captured in the 1600 × 900 WebGPU desktop renderer with the QA camera at the actual parking position. That view reported 81 loaded chunks, 539 draw calls and 1,610,338 triangles for the frame, without a WebGPU error or lost device. The same view before the parking marks drew 539 calls and 1,610,282 triangles. The revised frame added 56 triangles. The camera was relocated for this composition.
- **Discovery.** [The survey](../../tests/story-v6-reach.mjs) checks every county association against saved identified and visited states, early visits, no words before the corresponding dialogue, the stop's elevation, loss, reload, and retained visits. [The physical site tests](../../tests/v3-world.mjs) check the original visitor surfaces separately. The survey also fed up to 96 m of real approach geometry into fresh story sessions at two times per destination. All 36 runs established a visit, stayed quiet on a pass or a 3.8 s pause, and responded to a deliberate stop. The late tests stayed parked through the departure question. None played “There he goes.” The [Blue Hour Baths map](evidence/wr4-detour.jpg) reopened a save from one such trial. These are isolated tests with a seeded clock, not a single drive through every address.
- **Map and return.** A 52 km/h survey without passengers ran the real director through blackout, restart, the second window and credits, reaching continued play at 57:54. This samples the actual atlas and director with generated poses. It does not use Jolt or stream the landscape. [The desktop chart](../../tests/story-v6-chart.mjs) opened those saves in the game UI, confirmed the title stays put under the pointer and showed a remembered line without setting a route. Free Roam’s Places menu set a 19.7 km route from the matching start.
- **Timing.** The director suite checks the approved 122 lines, the missed-ride alternate, a parked screen view, two detour windows, skipped beats, both passenger branches and 140 sampled coastal speed combinations. Optional events still require enough quiet time. A 45 km/h through drive passes the research site too late for that interview. The road and building remain available.

| Survey, no passengers | House | Cinema | Meridian |
| --- | --- | --- | --- |
| 45 km/h | 24:56 | 26:56 | Passed during a later scene |
| 52 km/h | 21:40 | 23:25 | 44:13 |
| 60 km/h | 18:52 | 20:24 | 38:25 |
| 65 km/h | 17:28 | 18:53 | 35:31 |
| 60 km/h, skipped opening | 18:07 | 19:39 | 37:40 |

The samples end when the atlas survey runs out or disconnection begins. Only the 52 km/h sample follows the director through the second ignition. The other survey checks also evaluate a reversed-state fixture.

### In the game

The desktop QA build used Chromium WebGPU, SwiftShader, 1280 × 720 scene and presentation, post-processing and the balanced desktop profile. A stepped opening run with keyboard ignition and initial throttle reached the photographer at 9.5 km. The first red-house line played at 18.1 km and the cinema exchange began at 19.6 km, 51.86 km/h, 24:29 of story time. The [map from the Jolt save](evidence/wr4-passenger-map.jpg) carries the photographer's real bay on Greywater Coast. A separate opening run captured the [first pane](evidence/wr4-window.jpg) in the actual cockpit. The browser tests render selected frames and step the driving simulation between them. These runs began before the later map layout, detour, reverse fork and earlier facility timing refinements. The desktop chart reopened the original checkpoints with those changes.

[Automated drive record](evidence/wr4-drive.json) · The stepped run reached continued play at 58:22 with 18 completed events, all 122 authored captions in order, 122 distinct successful voice responses and no page errors. The car entered both pickup shots without braking input at 53.7 and 54.7 km/h. The driver used the keyboard to restart, then opened and closed the map after the credits. The recorded position stayed identical and the car returned at the same 52.37 km/h. The [return map](evidence/wr4-ride-return.jpg) preserves both rides. The recorded 50.456 km is a station on the test path including the return leg. It is not a vehicle odometer. HTTP success confirms delivery only. The tests do not establish performance quality or sound balance.

[Second drive with the native opening clock](evidence/wr4-native.json) · Continued play at 58:23, 18 completed events, 122 captions in order, 122 successful voice responses, no page errors and 52.38 km/h before and after opening the map. This is the run that supplied the [photographer](evidence/wr4-rider.jpg), [approach to the research site](evidence/wr4-meridian.jpg), [last window](evidence/wr4-last-pane.jpg) and [continued driving](evidence/wr4-continued.jpg). After the opening the test steps the physics and draws selected frames. Both drives used the same earlier build. For the later gameplay edits, the reruns covered the survey, director, saved charts, turnouts, geometry and desktop approach views separately.

### Independent visual review

Two AI readers saw chronological desktop images without source, brief or explanation. The first followed the loop and distinguished the fading house and cinema from the retained road. The reader noticed a backwards arrow. The saved-image harness had passed body yaw where the normal UI takes the velocity bearing. Corrected the replay and added contours over the middle zoom range. Kept the returning thought legible later in the fade. A separate issue surfaced when the You badge hid the cinema at arrival. Extra positions around the badge restored the name.

The second reader correctly traced the drive and picked up the change to “Her window.” They only realised that older thoughts were interactive after seeing an example. A fine underline now identifies inspectable names. The active phrase's place name has a warm accent, including at the research building. The readers saw stills. They did not play, hear a mix or independently validate the complete story. First-time player comprehension and real-time hardware performance remain open.

A third reader saw the original [bay](evidence/wr4-bay-before.jpg) and the chase camera. They recognised an outdoor screen but mistook the parking area for a shoulder. The sign sat behind the roadside wall. The revised approach raises the sign and uses worn edge breaks and two parking dividers on the existing asphalt geometry. Rechecked tyre contact, surface clearance and the marking mesh. See the [approach](evidence/wr4-approach.jpg) and [driver position](evidence/wr4-bay.jpg). In a follow-up, the same reader recognised the outdoor cinema, could read the showtime and identified where to pull in. The single visible stripe left the exact stopping point ambiguous. The bank partly hides the seats. Keeping the screen unlit fits the deserted present. Confirm the entrance from a moving seat with a new player.

### A reading of the complete arc

A fresh AI reader received the 122 visible lines in order and fourteen numbered images of the drive and map. They received no brief, character names beyond the dialogue, game code or sound. They identified the brother as June remembers him, followed the loop, and took the unscripted stop and the unfamiliar road as evidence that he could act for himself. Watching fragments of films from the road helped them understand why the destination was “Nowhere.” Their strongest clues were the empty seat, fading names and the change from “The open window” to “Her window.”

They could not tell from one path whether driving differently would matter and struggled to assign the last lines without sound. Retain the requested plain yellow text. Check attribution with first-time listeners and check the chance of spontaneous detours in unprompted play. This was a reading of one recorded route, with no steering, performance or audio review.

### Cost and reproduction

The five survey save samples used 14,584–15,051 UTF-8 bytes across the story and geography keys before the return. The story adapter keeps nine road addresses, at most six additional incident addresses and small keyed fragments. Only the local road is checked at each discovery sample. The window reuses the original coastal address. An extra site lookup is gated by deliberate braking and an eligible time. The desktop chart uses its existing mask and contour sampling budget. There is no additional game render pass. The screen streams in within 480 m and retires beyond 570 m. A warm sample of 168,036 calls to the V6 place adapter measured 7.78 microseconds at p95 under shared CPU load. A repeat after the WebGPU work finished measured 0.14 microseconds at p50, 4.39 at p95 and 7.52 at p99 over the same 168,036 samples. This excludes rendering, streamed object creation, dialogue and the map. It does not establish a desktop GPU frame rate.

Run from the project root. The charts and JSON records go to the ignored artifacts directory.

```sh
node tests/story-v6-sequence.mjs --coasts
node tests/story-v6-geography.mjs --bench
node tests/story-v6-cinema.mjs
SURVEY_OUT=artifacts/wr4/survey node tests/story-v6-reach.mjs
OUT=artifacts/wr4/survey MAP_OUT=artifacts/wr4/chartFinal node tests/story-v6-chart.mjs
OUT=artifacts/wr4/survey MAP_OUT=artifacts/wr4/mapDetour node tests/story-v6-chart.mjs detour
node tests/story-v6-map.mjs --desktop
```

For the full renderer, build with `VITE_STORY_QA=1` and run `CHARTS=1 DESKTOP_SIZE=1280x720 EXPECT_BEND=done MARKS='^(cinema01)$' OUT=artifacts/wr4/keydrive node tests/story-v6-browser.cjs --desktop --road --study-opening`. Omit the last argument for native opening timing. Set `GAME_DIST` for an external QA build. The desktop runner uses keyboard ignition, throttle and return, with automated Jolt controls between captures. Selected frames run through desktop WebGPU. Its elapsed clock cannot demonstrate live frame pacing.

## Desktop approach

[Greyhaven and the complete story](OPEN_AIR.md) · [Protocol](IMPLEMENTATION_PLAN.md#first-drive-protocol) · [Scene status](PROGRESS.md#desktop-story-review)

The previous phone report concerned the iPhone failures and controls. Use the desktop renderer and the normal keyboard for creative approval. The new approach is on the same route, 300.62 m beyond the former court. It requires no move of an existing road or building. The ground blend has a quick coordinate bound and changes only the bank in V6. The screen, benches and supports add 1,254 local triangles relative to the old 688. No extra material pass, downloaded image, film, light or renderer. Verify physical GPU cost separately.

**Regression checks.** The geography test surveyed 83 road sections, both directions at 25, 50 and 75 km/h, the original shopfront, sign alone, an averted camera, a nine-tile tree sample, 16 road heights and the projection plane from the two desktop cameras. Six stations qualified in each forward view and none coming back. At the qualifying stations rays reached the centre and four off-centre patches. Added a check after an early placement obscured the lower corner. Tested the projection gap under both sides and confirmed no district lot within 60 m. The places microbenchmark sampled 168,036 calls, with 5.76 µs at p95 on this host. It measures cue evaluation only.

The foundation, rider, pull-in, sequence with 140 coastal speed combinations, streamed turnout clearance with 513 door paths and desktop chart tests passed. The UI test covers a read-only story map, visit and preview loss, plus unrestricted Free Roam controls. This does not establish sustained frame rate, hardware audio behaviour or first-time story comprehension.

### What the desktop run verified

[Desktop route log](evidence/wr3native.json) · 3,502.533 seconds of active story time. The opening used its native clock. All 18 event results were **done**. All 122 displayed caption writes matched the script in order. The 122 distinct voice recordings returned HTTP 200. The page reported zero errors. This checks availability and order. It cannot prove acoustic clarity or that the player heard an entire line while driving.

- The photographer and Stranger approached automatically at 9.505 km and 26.836 km. The test driver was applying no brake at either trigger. Touring Jolt brought the car to rest for the cutscenes.
- The field conversation began at 24:28 on the native opening pass and 24:29 on the stepped opening pass. Stations 628, 640 and 647 correspond to the three lines on the picture pass. The first line begins with the screen in view. The driver is past the theatre for the last one.
- During disconnection, map access and early restart were rejected. The keyboard E press restarted the car after the silence. The return held the window open, credits ended and driving continued. Opening and closing the map preserved the car’s position and speed of 52.38 km/h.
- The [first study](OPEN_AIR.md#the-open-air-theatre) prompted an unbriefed identification of an outdoor cinema. Reviewers in the story context placed it independently. Two readers made predictions before seeing the reveal. Their varied results and the limitations of the audio-only and missed-lift paths are in the [review](OPEN_AIR.md). No test establishes human approval.

### Picture pass and failed checks

The [stepped picture run](evidence/wr3study.json) used the same desktop game and 28 capture points. Its 18 events, 122 ordered caption writes, restart and map handoff completed. **It failed the full audio assertion.** Advancing multiple lines in a single JavaScript call cancelled seven opening requests before the browser could fetch them. All 107 later cues were fetched. The independent native-clock test above is the source for the complete set of recordings. Neither the stepped picture run nor the presence of a subtitle establishes audible delivery.

The harness now yields between film samples, waits for presentation and captures a direct WebGPU image for the first window. The [focused retest](evidence/wr3opening.json) passed all 15 ordered caption writes and all 15 voice requests returned HTTP 200 on the stepped opening. We did not repeat the entire picture pass. The normal opening in the full route passed independently.

The two staged readers received the 27 usable chronological stills plus the replacement first window, timed words with no speaker labels and sparse input notes. One also heard all 36 numbered parts of the separate offline mix, with driving gaps shortened. They had no backstory. The delayed first window reached them after the second rider and before the reveal. The listener heard a few lines past two intermediate cutoffs. The extra reviewer who read the older missed-lifts transcript had a partial preview beyond the first intended cutoff. These limitations matter for assessing when they formed their theories.

### What was actually rendered

West Reach [d86b367](https://github.com/raagulmanoharan/everlane-/commit/d86b3671b4c0866d7e1a8c32a55e188563f0b876) contains [8dc4ff8](https://github.com/raagulmanoharan/everlane-/commit/8dc4ff8737005c30bd27c25f250f305600fb8609) with the new field. The preview returned the game, main module and places module with the new field and gate code. Production stayed at f9e1944. The playable route tests used the matching local QA build. Only the preview deployment and assets were checked remotely.

- The [old road camera](evidence/wr3-before.jpg) and [new road camera](evidence/wr3-field.jpg) ran at 1600 × 900. These use QA relocation on different parts of the same road, looking at the respective theatre. The previous frame reported 589 draws and 1,301,482 triangles. The new one reported 540 and 1,621,430. Both had 81 resident chunks. Different views have different terrain and cover. Do not infer an improvement in frame time. The extra 1,254 triangles in the local mesh are the comparable cost.
- Both journey runs used Chromium, Three WebGPU on SwiftShader, a desktop keyboard, 1280 × 720, native scene and output resolution, balanced desktop settings and post-processing. No touch, safe graphics or phone renderer. Rendering is CPU-bound here. These runs cannot measure hardware GPU performance, real-time stutter or the experience of steering for an hour.
- After the key and initial W input, the test driver steers, accelerates and brakes via Touring Jolt at 60 Hz. It follows the existing lane, waits for safe boarding and brakes again for the voluntary stop. The renderer draws selected moments. Interior glances are directed for inspection. The continuous route uses no relocations or scene jumps. This measures active story time, cue eligibility and handoffs. It cannot determine whether a new player will choose these turns.
- Early graphics probes produced black or stale captures and one native opening screenshot timed out. Rejected frames are excluded. The replacement window was checked against the game surface after draining the GPU queue and waiting for presentation. The reverse inspection angle put the parked car in front of the field. The QA parking point has since been moved farther along the lane. The reverse image remains unverified. Reverse trigger tests passed.

Reproduce with a game build using `VITE_STORY_QA=1` and Chromium with WebGPU. Provide `GAME_DIST` if the build is outside `dist-game`.

```sh
node tests/story-v6-geography.mjs --bench
node tests/story-v6-sequence.mjs --coasts
node tests/story-v6-map.mjs --desktop
node tests/story-v6-props.cjs --desktop cinema-lane cinema
DESKTOP_SIZE=1280x720 MARKS='^(window|cinema01|return|continued)$' EXPECT_BEND=done OUT=artifacts/v6/wr3native node tests/story-v6-browser.cjs --desktop --road
DESKTOP_SIZE=1280x720 MARKS='^car$' OUT=artifacts/v6/wr3opening node tests/story-v6-browser.cjs --desktop --road --study-opening --opening-only
```

## West Reach second review

[Phone edition](WEST_REACH_REVIEW.md) · [Annotated PDF](West-Reach-Field-Report.pdf) · [Open work by ID](PROGRESS.md#second-field-review) · [Changes since the first cast](https://github.com/raagulmanoharan/everlane-/compare/e0a3300741e6ec3637468a35ed339a5bb3ab689a...12a80aa1a53acf4392f5294d0626673100a84225)

The changes at `12a80aa` retain the script, five Pocket TTS voices, Touring Jolt and existing route. There are two distinct ways the review can fail. Automated tests can catch a false cue, a broken grip constraint or a missed start. They cannot tell us that a passenger feels alive. The camera and listening reviews below used individual samples. No new realism score is assigned.

### Driving and continuity

- [Automatic pickup and keyboard return](evidence/wr2final.json) used the browser QA driver at 47.5 km/h on the coast, 55 km/h requested thereafter and a deliberate late stop. It clocked 58 min 23 s of simulated time. Both riders were offered automatically with zero player brake at 9.505 km and 26.836 km. The bend reply came at 5.159 km. All 18 states completed. All 15 opening and 107 subsequent lines appeared in order with 122 unique successful requests. Speed stayed at 52.36 km/h and position was identical across the map handoff after restart. The keyboard and navigation checks include rejected early input.
- [Alternate route](evidence/wr2solo.json) skipped the opening and continued past both passengers. No forced ride, 67 unique recordings fetched, no failed requests. Optional cues expired. The touch restart, ending and continued driving still ran.
- [Picture run](evidence/wr2shot.json) repeated the automatic approach with touch restart. All 18 events, 122 recordings, 25 captured frames and [continued play](evidence/wr2-continued.jpg) passed on the selected cast.
- The driver advances the actual simulation in accelerated steps. Keyboard and alternate tests suppressed rasterisation. The picture run rendered at selected marks. Screenshots of local architecture also use fixed camera positions. The resulting timestamps measure active story time. They do not measure GPU throughput, the length of a real play session or voice intelligibility.
- The [first capture attempt](evidence/wr2-capture-interruption.json) on an intermediate cast failed while collecting the last frame. The host recorded a memory kill while several browser, build and test processes shared it. The run is excluded. We reduced concurrent work and repeated the route. This does not establish a cause for crashes on a physical iPhone.

### Decisions from blind review

Eleven independent AI reviewers saw anonymous alternatives without revision labels. They judged short sequences of still frames and listened to audio excerpts separately. The panel saw candidate revisions. Later conservative adjustments are recorded below. Nobody watched a continuous hour or supplied a new whole-game score.

- **WR01–02.** All three entry reviewers preferred the revised photographer pickup. [Transfer](evidence/wr2-photographer-handoff.jpg), [grip](evidence/wr2-photographer-middle.jpg), [footwell](evidence/wr2-photographer-ground.jpg), [release](evidence/wr2-photographer-release.jpg) and [seated](evidence/wr2-photographer-settled.jpg) show more of the step and separate the hands. The wider shot trades away his face. Seat occlusion limits the read on case contact and the buckle. The [rig tests](../../tests/story-v6-riders.mjs) check both levels of detail. Another three critics found little difference in the Stranger’s reaction. The collar and fixed stare were recurring concerns. We retained the previous exit gaze, reduced the shoulder motion and kept the new finger timing. Compare [page](evidence/wr2-paper-cabin.jpg), [last look](evidence/wr2-stranger-last.jpg) and [vacant seat](evidence/wr2-stranger-vacant.jpg).
- **WR03–04.** In round one, two of three listeners preferred the existing Stranger passage over seed 643 and two preferred the earlier revelation over 540. All three preferred the final researcher calls from take 540. Two fresh listeners preferred the existing Stranger over 4341 and found no clear gain in another second “June?” during the revelation. The softer release on June’s last word divided them. We used take 4821 after the first listeners flagged the abrupt ending. The four replacements are `loss05–08`. The script and identities are unchanged. [Mix log](evidence/wr2-rides.json) covers 122 cues in 738.12 seconds, retaining passenger silences and the 7.6 s silent interior. Long idle gaps elsewhere are shortened. Mock car states drive this offline mixer. Real speakers in a moving car still need a listening pass.
- **WR05–07.** All three cinema critics recognised the updated [screen](evidence/wr2-cinema-lane.jpg). The seats look blocky up close. The three entry reviewers preferred the new [research entrance](evidence/wr2-meridian.jpg) but preferred the earlier backdrop at the [red house](evidence/wr2-cottage.jpg). We restored the two nearest lots and recaptured both plot states. The property must be out of view including cabin mirrors before it changes. [Empty plot](evidence/wr2-empty.jpg) and occupied plot are fixed return states. Natural discovery in traffic-free play remains open.

### Road, sound and control checks

- [Geography tests](../../tests/story-v6-geography.mjs) cover film screen occlusion and signs, reverse approach, the jetty, the hidden lot and forward return after a save. Four cockpit and three chase positions qualified at the cinema, zero in reverse. The research sign cleared a 64 × 6 px test at three speeds in both directions and camera views. Real-time reading still needs a person. The changes to eleven mill lots reduced 63,062 triangles to 60,080 with 106 material groups and the same collision boundaries. The cinema and facility test meshes use 688 and 226 triangles. [Fixed captures](evidence/wr2-views.json) include preload work in the counters. The [geography microbenchmark](../../tests/story-v6-geography.mjs) ran 168,036 queries per setting. Median, p95 and p99 were 0.13, 3.38 and 6.34 μs with V6 on and 0.13, 2.88 and 5.11 μs off.
- **WR08–09.** The [reply](evidence/wr2-bend.jpg) depends on the camera and direction when due. Driving out of the eligible stretch during the prediction cancels it. Brief stops allow a forward restart within 24 seconds. [Sequence tests](../../tests/story-v6-sequence.mjs) exercised missed roads, reverse, stops, timeout and 140 coastal combinations. Twelve stations were checked at 25, 50 and 75 km/h. The tree cards vary with existing instance orientation. We checked two offsets, three headings and two rain settings. See the [near dry](evidence/wr2-trees-dry-0--15.jpg), [near wet](evidence/wr2-trees-rain-0--15.jpg), [far dry](evidence/wr2-trees-dry-42--15.jpg) and [far wet](evidence/wr2-trees-rain-42--15.jpg) views. The [continued coast](evidence/wr2-continued.jpg) has an apparently detached crown just right of the vanishing point, also visible on the [previous build](evidence/wr-continued.jpg). Inspect the ground and tree fade together during continuous pans before attributing it to placement or mist. Streaming seams and popping still require motion.
- **WR10–11.** [Audio interruptions](evidence/wr2-audio.json) in emulated Chromium and WebKit recovered from suspended and rejected starts with real input, one context, one start of the first line and zero repeated requests for the eight engine samples. Background transitions were simulated. [Second ignition](evidence/wr2-second-key.jpg) now uses the same local light nearer the hand. The 126 × 100 px crop at x=222, y=188 measured mean decoded luma 29.19 earlier and 36.57 revised (+25.3%). The sample measures image brightness. Grip quality and outdoor readability require separate review.

### WR12–13 validation

[Group results](evidence/wr2-checks.json) include 23/23 narrative, 12/12 exploration and 31/32 phone checks on first run. Clear route exceeded the 3500 ms touch limit. A standalone retry of the unchanged phone layout test passed every size with the same limit. The 22 overlapping focused checks are listed separately. The fresh game build passed with the existing large chunk warning. All 122 bundled audio files matched the source inventory, 1,741,432 bytes against 1,742,776 earlier. No voice model weights, listening tests, tracker or report ship with the game.

Matched landscape iPhone 13 emulation in Chromium 156, software WebGL2 on Linux, 1080 × 499 output. Each run starts in a fresh profile and advances 16 identical throttle frames. Load includes compilation. CPU here is wall time to submit the frame. The next timing includes synchronous pixel readback. Neither predicts a physical GPU frame rate. Graphics bytes are the game's estimate. Transfer bytes come from the browser’s Resource Timing entries.

| Measure | [Archived](evidence/wrrepeat.json) | [Earlier, rerun](evidence/wr2control.json) | [First](evidence/wr2perf.json) | [Repeat](evidence/wr2repeat.json) | [After control](evidence/wr2after.json) |
|---|---:|---:|---:|---:|---:|
| Load (s) | 62.18 | 64.46 | 94.50 | 94.67 | 63.28 |
| Submit median (ms) | 46.2 | 62.2 | 65.5 | 56.2 | 50.6 |
| Submit max (ms) | 153.4 | 247.7 | 295.7 | 172.1 | 215.6 |
| Submissions above 100 ms | 2 | 4 | 2 | 3 | 3 |
| With readback, median (ms) | 850.0 | 914.7 | 1170.3 | 913.0 | 878.1 |
| Median draws | 188 | 188 | 189 | 189 | 189 |
| Median triangles | 412,047 | 412,047 | 412,047 | 412,047 | 412,047 |
| Peak graphics (bytes) | 135,594,795 | 135,674,667 | 135,315,847 | 135,428,231 | 135,792,775 |
| Resources (bytes) | 62,537,721 | 62,537,721 | 62,539,144 | 62,539,144 | 62,539,144 |
| Passenger files at start | 0 | 0 | 0 | 0 | 0 |

Both candidate runs loaded slowly. We then ran the earlier West Reach QA build with the previous cast and immediately repeated the candidate. That pair loaded in 64.46 s and 63.28 s. The slow starts did not repeat in the last run. These are separate browser profiles on shared CPU hardware. There is insufficient evidence to assign the variance to either shader compilation or other host work. Keep startup variability open. All three candidate samples show one more median draw (189 vs 188), unchanged median triangles, 1,423 additional transferred bytes, the same 133 resource entries and zero startup passenger downloads. Peak graphics estimates varied from 135.32 to 135.79 MB. The median CPU sample moved in both directions relative to the control. The run does not demonstrate a speedup. Both builds had spikes over 100 ms. The comparison covers the opening throttle only.

**Acceptance remains open** for three first-time humans, continuous normal-speed performance and animation, natural alternate approaches, hearing all roles in context and repeated cold, warm and sustained tests on iPhone Safari and Intel Mac Chrome. Test physical speaker interruptions, thermal behaviour and recovery through the restart and continued drive. Retain the earlier scores until paired whole-journey reviews exist.

### Repeating the tests

Use the existing QA build and a fresh profile per run. Set `GAME_DIST` to that build and `EARLIER_QA_BUILD` to the previous West Reach QA build with cast `19448080cd46`. The browser driver also accepts a marks filter to limit rendered screenshots. The picture run recorded 33 state snapshots. The marks filter below saved pictures of 25 of them, from the bend through continued play. Use the release build separately for the shipped voice checks.

```sh
node tests/story-v6-riders.mjs
node tests/story-v6-geography.mjs --bench
node tests/story-v6-sequence.mjs --coasts
node tests/phone-audio-lifecycle.mjs
node tests/phone-audio-lifecycle.mjs --webkit
node tests/phone-layout.mjs
FULL_RIDES=1 OUT=artifacts/wr2/hear node tools/narrative/v6-listen.mjs
LISTEN_DIR=artifacts/wr2/hear node tools/narrative/v6-evidence.mjs wr2-rides
node tests/story-v6-props.cjs cinema-lane cinema meridian trees cottage empty
NO_SHOTS=1 KEY_RETURN=1 WATCH_OPENING=1 COAST_KPH=47.5 KPH=55 STOP_AT=2520 EXPECT_BEND=done END_AT=3600 OUT=artifacts/v6/wr2final node tests/story-v6-browser.cjs --road
NO_SHOTS=1 KPH=52.75 EXPECT_BEND=expired END_AT=3600 OUT=artifacts/v6/wr2solo node tests/story-v6-browser.cjs --road --pass
WATCH_OPENING=1 COAST_KPH=47.5 KPH=55 STOP_AT=2520 EXPECT_BEND=done END_AT=3600 MARKS='photographer-(glass|handoff|middle|contact|lean|ground|release|latch|settled)|bend|house01|cinema01|paper-.*cabin|stranger-(last|vacant)|meridian02|loss05|second-key|wake-2|return|continued' OUT=artifacts/v6/wr2shot node tests/story-v6-browser.cjs --road
EXPECT_FULL_CAST=1 node tools/narrative/v6-evidence.mjs wr2final wr2shot
node tools/narrative/v6-evidence.mjs wr2solo
TEST_FRAMES=16 node tests/phone-motion.cjs wr2perf --reference
TEST_FRAMES=16 node tests/phone-motion.cjs wr2repeat --reference
GAME_DIST="$EARLIER_QA_BUILD" TEST_FRAMES=16 node tests/phone-motion.cjs wr2control --reference
TEST_FRAMES=16 node tests/phone-motion.cjs wr2after --reference
node tools/narrative/v6-evidence.mjs wr2perf wr2repeat wr2control wr2after
python3 tools/narrative/west-reach-report.py
```

## West Reach cast

**Revision 19448080cd46** · [One recipe](../../tools/narrative/voice/v6.py) · [Recording inventory](../../tools/narrative/voice/v6-cast.json) · [Running decisions](PROGRESS.md#west-reach-cast-revision) · [Checks](evidence/wr-checks.json)

The comparison starts at [c5d1411](https://github.com/raagulmanoharan/everlane-/commit/c5d14114136fd36f8e7b832676248b8a6d905835), with the earlier report and tracker at a1403ac. Figures below supersede the cast and route results in the earlier sections. All in-game times refer to the active story clock. Spoilers follow.

### What changed in the recording

The old recipe allowed reused recordings, different synthesis settings and a cache keyed by cue. The room filter also changed several times during a single interview. Every clip has been remade with the same pinned Kyutai Pocket TTS English 2026-04 FP32 weights, four flow steps and one synthetic reference per character. June keeps her voice when her script label changes. In each car conversation the driver has the same dry, close voice. The microphone changes distance at the door and when the researcher turns away.

The [sound tests](../../tests/narrative-sound.mjs) check the five assignments, script, MP3 hashes, timing limits, mix and caption behaviour. The build caches raw synthesis by reference digest, model, settings, words and seed. The game requests each file with the bank revision. It still streams clips on demand. This is 1,742,776 bytes across the whole county, 149,952 bytes smaller than the prior bank (7.9%). There is no model download or runtime inference.

[Listening run](evidence/wr-listening.json) · All 122 cues decoded in sequence in the offline browser mixer. The 29 sections total 564.12 seconds, with recorded rain and engine sounds, representative speed, mock boarding and shortened long gaps. An MP3 decode check found 7.6 seconds of digital silence inside the eight-second blackout. The game keeps its original pauses.

### Blind listening

Three successive groups of three independent AI reviewers received numbered audio extracts with the identities withheld. The first group preferred older delivery and two missed part of the warning. The next heard the corrected warning but still preferred several older performances. We changed hesitations and line spacing within the approved script, cut related lines from shared readings and checked June’s name again. Final paired extracts were normalised to −19 LUFS. The two columns in each cell give realism and voice consistency out of ten. Each arrow goes from the previous preview to this revision.

| Extract and neutral IDs, previous → new | Reviewer 1 | Reviewer 2 | Reviewer 3 | Preferred new |
| --- | --- | --- | --- | --- |
| Stranger questions 12 → 71 | 7 / 6.5 → 8 / 8.5 | 7 / 6.5 → 8 / 8.5 | 7.5 / 9 → 8.5 / 8.5 | 3 of 3 |
| Opening and reveal 07 → 83 | 7.5 / 7 → 7 / 8 | 8.5 / 7.5 → 7.5 / 8.5 | 7.5 / 8.5 → 8 / 8 | 2 of 3 |
| Two rides, shortened 62 → 29 | 7.5 / 6.5 → 8 / 8 | 8.5 / 7 → 7.5 / 7 | 8 / 8 → 7.5 / 8 | 1 of 3 |

All three distinguished the other man answering the researcher, transcribed the Stranger’s four questions and responses, heard “I wouldn’t let him know you can hear him” and caught “Leave it running.” Several still found the researcher thinner on the second call. The most consistent criticism of the passenger edit was how abruptly the Photographer went from quoting his wife to admitting what he had forgotten. That particular montage omitted two lines and most of a 30-second pause. Keep the V6 silence. The interview’s identity improved more reliably than its delivery.

An additional [real-time dialogue run](evidence/wr-rides.json) verified every interval across all 14 exchanges in the first ride and 19 in the second against director time to within 2 ms. A fresh unbriefed AI listener heard the same driver and two different passengers. They rated speaker consistency 9/10 for each ride, delivery realism 8/10 for the Photographer and 7/10 for the Stranger. The lift into the wife's quoted voice at 0:43 and hesitation at 1:22 in the first ride read as the same man. They found the Stranger’s delivery at 1:16–1:45 rehearsed, with similar emphasis across sentences. The quiet spans felt long in both rides. Times are relative to each extract.

These are excerpt preferences. The four original whole-game scores stay unchanged pending matched full-speed tests and unbriefed human players. See [review criteria](IMPLEMENTATION_PLAN.md#improving-the-four-review-scores).

### Gameplay and image checks

| Run | Result |
| --- | --- |
| [First integration](evidence/wrall.json) | Earlier cast 322a9c553911. All 18 events fired. The “Like that?” response still landed on an almost straight road. This exposed the need to test the view itself. |
| [Slower circuit](evidence/wrcast.json) | Earlier cast 04053aa6d024. Corrected bend shown. Optional house and facility windows expired. Continued after credits. |
| [Both rides](evidence/wrfinal.json) | Final cast, 43 km/h coast target then 55. Auto pickups at 13:15 and 33:19 at 53.7 and 54.7 km/h with zero brake input. The red house expired. The other 17 events ran, including stopping, restarting by touch and continuing past credits. 118 unique clips. This capture predates the last camera adjustment. |
| [Other lane](evidence/wrlone.json) | Same cast. Skipped film, 52.75 km/h target, neither rider, no deliberate stop. No extra shutter. Optional turn and cinema expired. All four house lines available. Blackout, key, final window and continued play passed with raster disabled. 66 unique clips. Together with the previous drive this covered all 122 URLs with the expected revision and HTTP 200. |
| [Title replay](evidence/replay-wr.json) | Normal shipping build, no QA hooks. Tap settings, replay, skip and ignition, then accelerate. Throttle reached 4.39 km/h. Raster disabled for this interaction check. |
| [Final camera and full cast](evidence/wrplay.json) | With a 47.5 km/h target on the coast and 55 beyond, all 18 events completed in one run. All 122 different clips returned successfully. The [house](evidence/wr-house01.jpg), cinema and [research approach](evidence/wr-meridian02.jpg) all qualified. The facility is present but still hard to identify from the first approach. |

The [test driver](../../tests/story-v6-driver.js) steers and brakes through Jolt. After ignition it advances in fixed steps, rendering selected checkpoints in Chromium at 844 × 390 CSS pixels. The route is continuous, apart from the intended return under black. The run measures event order, branches, cue requests and input handoff. It cannot establish real-time frame pacing, the audibility of every live line or uninterrupted animation quality. Fixed location studies below use a separate QA save.

* **WR01–02** · An early release left the case unsupported. The grip now follows it to the floor and the rig checks sample the release at 240 Hz on both detail levels. The 71 kg and 76 kg riders settled 9.05 mm and 9.68 mm. A blind still comparison slightly preferred both [page reaction](evidence/wr-paper-cabin.jpg) and [last look](evidence/wr-stranger-last.jpg) from this version. The fingers still look posed. It preferred the older lean to the [first insert](evidence/wr-earlier-entry.jpg) and tied the latch. The two entry frames were at different times in the action. We widened and redirected that insert. A separate reviewer followed the revised [arrival](evidence/wr-photographer-glass.jpg), [lean](evidence/wr-photographer-lean.jpg), [lowering](evidence/wr-photographer-release.jpg) and [buckle](evidence/wr-photographer-latch.jpg). The [handover](evidence/wr-photographer-middle.jpg) still suggests an extra hand above the door and a floating hip. The [settled view](evidence/wr-photographer-settled.jpg) shows the latch better. Inspect the mirror and transfer at display speed before closing.
* **WR05–08** · The [screen](evidence/wr-cinema01.jpg) clears the facade by 0.91 m. A geometry survey found four cockpit and three chase stations with a view, zero in reverse. The marquee on its own cannot trigger the line. A blind reviewer could still miss the screen at speed and preferred the [fixed close-up](evidence/direction-cinema.jpg) for legibility. Check the [court](evidence/wr-cinema-lane.jpg), [empty gate](evidence/wr-empty.jpg), [red house](evidence/wr-cottage.jpg) and [North Meridian](evidence/wr-meridian.jpg) separately from natural timing. The screen and Meridian supports measure 696 and 252 triangles in local batches. A survey of 12 bends covers 25, 50 and 75 km/h. Projected deflection over 80 m changed from 7 to 59 pixels in the test view. [The replacement](evidence/wr-bend.jpg) beat the [old straight](evidence/direction-bend.jpg) in the still review. Across 168,036 V6 place queries the measured median was 0.19 µs, p95 4.50 µs and p99 8.68 µs.
* **WR09 and WR11** · [Late road](evidence/wr-loss05.jpg), [second ignition](evidence/wr-second-key.jpg), [return](evidence/wr-return.jpg) and [continued driving](evidence/wr-continued.jpg). The new foliage threshold, mist and rear lamp settings preserve the road edge. Distant trees still form dense blocks. The key reads more clearly than the gauges. The small handbrake label retains the original tap area. Verify wet and dry transitions and hand contact at normal speed.
* **WR10** · [Stop and no-stop outputs](evidence/wr-motor.json) use the game mixer, a 10 Hz Jolt trace around the voluntary stop and a second uninterrupted drive. Both are rendered in cabin and chase views, then repeated in forced rain with 26 wiper cycles per wet render. The listener heard rolling, slow-down around 7–10 s, waiting until 25 s and acceleration in the wet cabin and ordinary chase recordings. The cabin rev was less clear. No change to vehicle physics, base engine, road or wiper levels. Check physical phone unlock, interruption, backgrounding and resume separately.

### Performance and release checks

[Named results](evidence/wr-checks.json) · 23 of 23 narrative, 12 of 12 exploration and 32 of 32 phone groups passed. The additional 22 focused reruns overlap the suites and include 140 coastal speed combinations. The revised dashboard camera also passed both rider and photographer cut tests. Every MP3 in the release directory matched its expected SHA-256. No model weights or take sheet shipped.

The same landscape profile and 1080 × 499 WebGL2 target ran 16 accelerator frames with synchronous readback in Chromium on llvmpipe. No character downloads on either departure. The CPU column measures frame submission, excluding the forced readback. Graphics bytes are the renderer’s estimate.

| Sample | Load s | CPU median / max ms | Median draws | Median triangles | Peak graphics bytes | Transferred bytes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Prior build](evidence/wrprev.json) | 62.02 | 60.7 / 491.2 | 188 | 412,047 | 135,365,473 | 62,536,373 |
| [New build](evidence/wrnext.json) | 66.23 | 44.6 / 152.4 | 188 | 412,047 | 135,384,123 | 62,537,721 |
| [New repeat](evidence/wrrepeat.json) | 62.18 | 46.2 / 153.4 | 188 | 412,047 | 135,594,795 | 62,537,721 |

Loading took 62.02 s on the original and 66.23 then 62.18 s on the revision. The initial 4.21 s difference did not repeat. Over the 16 frames per run, CPU submissions above 100 ms numbered 5, 3 and 2 respectively. The same driving input ended at identical coordinates. The new graphics estimates rose by 18,650 and 229,322 bytes. Transfers rose by 1,348 bytes across 133 requests. Median forced readback alone took 895, 895 and 850 ms. The maximum is also the nearest-rank 95th and 99th percentile in these small samples. These data cannot establish hardware frame rates. Keep WR12 and WR13 open for cold and warm starts, sustained driving on iPhone Safari and Intel Mac Chrome, and first-time human reviews.

Use the existing QA build instructions below. For this matrix set GAME_DIST to that build and run the following from the project root. Use a normal game build for replay. Keep the evidence and production recipes outside the runtime.

```sh
node tests/story-v6-geography.mjs --bench
node tests/story-v6-riders.mjs
node tests/narrative-sound.mjs
WATCH_OPENING=1 COAST_KPH=43 KPH=55 STOP_AT=2520 END_AT=3600 EXPECT_BEND=done OUT=artifacts/v6/wrfinal node tests/story-v6-browser.cjs --road
NO_SHOTS=1 KPH=52.75 EXPECT_BEND=expired END_AT=3600 OUT=artifacts/v6/wrlone node tests/story-v6-browser.cjs --road --pass
WATCH_OPENING=1 COAST_KPH=47.5 KPH=55 STOP_AT=2520 END_AT=3600 OUT=artifacts/v6/wrplay node tests/story-v6-browser.cjs --road
EXPECT_FULL_CAST=1 node tools/narrative/v6-evidence.mjs wrplay
MOTOR_TRACE=artifacts/v6/wrfinal/result.json OUT=artifacts/wr/motor node tools/narrative/v6-listen.mjs
FULL_RIDES=1 OUT=artifacts/wr/long node tools/narrative/v6-listen.mjs
LISTEN_DIR=artifacts/wr/long node tools/narrative/v6-evidence.mjs wr-rides
TEST_FRAMES=16 node tests/phone-motion.cjs wrnext --reference
```

## Scene direction

**West Reach only.** This pass builds on `7c2f439`. The [V6 scene register](PROGRESS.md) lists eligibility, fallbacks and remaining checks. V6 has two physical passengers. June and the researcher are heard from the interview room. The island stays in view through the revelation.

[Open fixes and retests](PROGRESS.md#west-reach-open-work) · [Portrait review with annotated game frames](Elsewhere-Realism-Review.pdf) · [Proposed comparison protocol](IMPLEMENTATION_PLAN.md#improving-the-four-review-scores)

The report uses images from this review cycle, including the [bend from the skipped-opening test](evidence/direction-bend.jpg) and the [driver moving again](evidence/direction-moving.jpg) after a voluntary stop. Gold corners are editorial annotations. The two cottage states and the institutional frontages are fixed test views. The gap between a station-based bend check and a visible turn needs investigation. The town marquee can satisfy the cinema trigger. The absence of an obvious sightline in one view does not establish visibility from every angle.

The accompanying 80-second listening review pairs stills with extracts from the offline mixer. The six sections start at approximately 00:00, 00:12, 00:22, 00:31, 00:55 and 01:08, using excerpts 05, 06, 10, 12, 16–17 and the corrected 23. The captions follow the spoken lines. The stills illustrate the scenes and cannot establish lip sync or continuous motion. The dialogue uses edited [Kyutai Pocket TTS](https://huggingface.co/kyutai/pocket-tts) renders, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). These materials include spoilers. No new gameplay, hardware or blind-review results were added in the planning pass.

### What the player sees and hears

| Story time on the full route | Direction | What changed after review |
| --- | --- | --- |
| 00:00–08:08 | A fragment of the room, rain, the passenger side and then the coast. The player turns the first key. A window makes the first move. | Kept the opening, first bend, regulator, page and empty seat as references for later scenes. A remembered coast works even if the player skips the opening. |
| 11:55–16:54 | The camera stays by the wing to meet the Photographer. He hails the car and leans into the glass. Follow his case, camera and belt. At the stop, cut outside and back to the seat. His second shutter comes much later. | Cleared the parking symbol, eased the wrist from about 105° to 40°, followed the hand down and brought the receiver up 52 mm. The closest sampled clearance above the console is now 34 mm. Changed the grip and confession gaze. Replaced hollow boarding sounds. |
| 22:28–27:00 | The trees and the line of the road frame the empty plot. Only a second view can show the house. The cinema has a sheltered entrance. The driver asks about the engine. | Turned the cottage towards the approach, deepened windows and eave shade, gave the cinema a box office and the lab a side entrance. Paths and closed gates interrupt the masonry without opening a driving shortcut. |
| 32:48–36:48 | A held palm on the upland road. The car comes to a fixed roadside lens. A view over the bonnet gives way to a tight profile. The page turns. At a safe stop the last look, road and empty profile share one sightline. | Settled the shoulders, fingers and attention across his silences. Stabilised coat detail at the verge. Changed the pitch of the camera, driver gaze and falloff across the lamp glass. The pickup still uses the same stopping, hazard and recovery checks. |
| 40:09–47:33 | A new road, an optional stop and the research approach. The voices notice the car stopping and moving again. | Verified a stopped response at 42:06 and departure at 42:17. Driving straight through expires the optional stop. The facility may also pass outside its time window. |
| 50:00–52:06 | The road stays under the driver's control. The room comes forward. The reply cuts the interview sound for five seconds, leaving the car. | Restored the room with the next question. Shortened the catch in June's recognition. Rerecorded the off-mic final instruction after the first listener misheard the ending. No camera takeover or score. |
| 55:16–58:08 | The distance fades before the car goes silent. After eight seconds in the dark the player turns the key. The dashboard lifts into the coast. The original passenger window opens again. The title gives way to driving. | Brought up the actual instruments and glove light. Moved the prompt off the horn in landscape. Connected the existing hand rig to the ignition barrel through spring return. The hand returns to the wheel at 1.50 s. The starter releases the car at 1.65 s. |

### Gallery

These are frames from the game, sampled from several checks. The roadside architecture studies use fixed QA viewpoints and a restored test save. The two cottage states are separated by a return trip in the design. They are shown side by side only for inspection. The key image comes from the later lighting test. The phone control opacity and print brightness were adjusted after the earlier captures.

| Approaching the Photographer | A request through the glass | Stowing the case |
| --- | --- | --- |
| [![Approaching the Photographer](evidence/direction-wing.jpg)](evidence/direction-wing.jpg) | [![A request through the glass](evidence/direction-pass.jpg)](evidence/direction-pass.jpg) | [![Stowing the case](evidence/direction-case.jpg)](evidence/direction-case.jpg) |

| The buckle press | Between pictures | The optional stop |
| --- | --- | --- |
| [![The buckle press](evidence/direction-latch.jpg)](evidence/direction-latch.jpg) | [![Between pictures](evidence/direction-portrait.jpg)](evidence/direction-portrait.jpg) | [![The optional stop](evidence/direction-stop.jpg)](evidence/direction-stop.jpg) |

| Empty site | Restored on return | Last showing |
| --- | --- | --- |
| [![Empty site](evidence/direction-empty.jpg)](evidence/direction-empty.jpg) | [![Restored on return](evidence/direction-house.jpg)](evidence/direction-house.jpg) | [![Last showing](evidence/direction-cinema.jpg)](evidence/direction-cinema.jpg) |

| Waiting in the uplands | Boarding from outside | A sound in the room |
| --- | --- | --- |
| [![Waiting in the uplands](evidence/direction-wait.jpg)](evidence/direction-wait.jpg) | [![Boarding from outside](evidence/direction-glass.jpg)](evidence/direction-glass.jpg) | [![A sound in the room](evidence/direction-page.jpg)](evidence/direction-page.jpg) |

| One last look | Eyes back on the road | The same profile |
| --- | --- | --- |
| [![One last look](evidence/direction-last.jpg)](evidence/direction-last.jpg) | [![Eyes back on the road](evidence/direction-road.jpg)](evidence/direction-road.jpg) | [![The same profile](evidence/direction-vacant.jpg)](evidence/direction-vacant.jpg) |

| Mere County research | The driver replies | The last memory |
| --- | --- | --- |
| [![Mere County research](evidence/direction-facility.jpg)](evidence/direction-facility.jpg) | [![The driver replies](evidence/direction-yes.jpg)](evidence/direction-yes.jpg) | [![The last memory](evidence/direction-loss.jpg)](evidence/direction-loss.jpg) |

| Second ignition | The passenger window | Free to drive |
| --- | --- | --- |
| [![Second ignition](evidence/direction-key.jpg)](evidence/direction-key.jpg) | [![The passenger window](evidence/direction-window.jpg)](evidence/direction-window.jpg) | [![Free to drive](evidence/direction-continue.jpg)](evidence/direction-continue.jpg) |

Earlier views of the [dashboard instead of the case](evidence/direction-bag-previous.jpg), [lamp blocks](evidence/direction-oldglass.jpg), [unbroken cottage wall](evidence/direction-oldhouse.jpg) and [restart](evidence/direction-oldkey.jpg) show what prompted the changes. [Hand and prompt correction](evidence/direction-hand.jpg) preceded the last instrument-light adjustment.

### Blind review

Review agents got numbered images or audio without the brief, script, file names that describe the plot, or code. They were asked for their interpretation and faults. Scores are subjective. A 5 on the visual scale means recognisably a game with convincing details. A 10 means it could pass for filmed material. Reviewers and samples changed between rounds, so a change in score is directional. There was no human panel or complete real-time screening.

| Visual selection | Realism / 10 | What reviewers inferred and remaining issues |
| --- | --- | --- |
| Previous pass, 48 images | 4.3 overall | Opening 5, coast 4.5, Photographer 4, town 3, Stranger 4, revelation 5, ending 4.5. The two men looked like the same person at different ages. |
| First revised pass, 53 images | 4.5 overall | Opening 5.5, coast 5, Photographer 4, town 3.5, Stranger 5. The memory of a woman, a second listener and the missing seat read. Belt framing, handbrake icon, flat storefront and stiff poses stood out. |
| Later journey, 27 images | 5 overall | House 3.5, wet stop 6.5, facility 4.5, reveal 5.5, loss and key 5, last window 6. Dim instruments and buildings without convincing approaches needed attention. |
| Rider motion samples, 54 and 59 images | Photographer 4, Stranger 5 | The first reviewer caught a finger entering the console. The second read the vanishing cut, scored its staging 7.5 and flagged the collar, fixed hands and low headlamp angle. |
| Return and roadside studies, 31 images | 5 overall | House 4, cinema 4, research 5, reply 6, loss and key 5, empty seat and onward drive 5.5. The reviewer read a memory experiment and the lost passenger. They noticed the wall and driver grip. The fixed empty/restored pair is a study. It never changes while watched in gameplay. |
| Revised belt and matched passenger shots, 28 and 18 images | Photographer 4 and 5 across two reviews, Stranger 5 | One reader found the first exit ambiguous. The reader seeing both called the Photographer melancholy and the Stranger threatening. They scored story clarity 8 and 9 respectively. The dashboard obscured the case and the driver stared ahead. The later camera pass follows the bag and gives the driver a glance. |
| Follow-up on the two doorways, 31 images | Photographer 4, Stranger 5.5 | The later empty profile clearly read as a disappearance. The earlier exit left room for an ordinary drop-off. Following the case exposed a weightless crouch and an abrupt grip release. The next pass led with the shoulders, kept the rear foot planted and fitted the right hand to the handle through release. |
| Gates, road, reply and restart, 25 images | 5.5 overall | House 4, cinema and facility 3.5, observation 7, revelation 6, blackout and key 5, final window 6. The gate gave the missing house a fixed reference. The reviewer inferred the memory experiment from the road, then loss and continued driving. They were unsure whose voice answered from images alone. Distant trees, shutters, hill shapes and dim hands still showed the renderer. Increased key light and print contrast and adjusted gauge and control brightness. |

**Listening.** The first listener picked up the independent reply and the repeated page sound. A second listener independently understood the brother speaking outside June's memory and driving after contact ended. They scored the complete condensed mix **6.5/10**. Both heard the sequence in 29 parts. An early “Leave it running” sounded like “runny” and was rerecorded. The voices are synthetic. Some metered phrasing, accent drift and high breath noise are still audible.

| Sound in story order | Score / 10 | Follow-up |
| --- | --- | --- |
| Opening and coast | 7, 8 | Keep the sea ahead of the window. |
| Photographer and town | 7, 6 | The first listener raised boarding from 5.5 to 7 after the vehicle recordings replaced the puffs. The revised smile excerpt scored 7.5. |
| Stranger and observation | 5.5, 6 | Revised Stranger excerpts scored 6.5. “Where did you start?” still shifts accent. |
| Revelation, loss, last window | 7.5, 6.5, 8 | The revised recognition excerpt scored 8 and the loss excerpt 7.5. The follow-up heard the final instruction correctly. These excerpt scores do not replace a full-mix score. |

**Audio method.** [The offline harness](../../tools/narrative/v6-listen.mjs) plays the actual director, game mixer, recorded dialogue and effects into Web Audio with representative engine speed, road and cabin inputs. It condenses gaps over five seconds to two, except the blackout. [Decoded master](evidence/listening.json) covers 122 distinct lines in 564.12 s. The middle 7.6 s of the eight-second hold is digital silence after excluding the codec edges. The new 31,724-byte [boarding edit](../../public/assets/field-audio/boarding.mp3) uses existing recordings and streams on demand. Thirteen lines have revised takes. Voice inference stays offline.

**Cross-check of sound and picture.** One last unbriefed agent listened to all 29 excerpts, then inspected 47 gameplay and location images. They scored story clarity **8.5**, sound realism **6.5**, visual realism **5** and performances **5** out of 10. They identified June, her brother, the experiment, the unscripted reply and the empty seat. They initially confused the researcher and driver. The Stranger's delivery, hand positions and the repeated windows remained the most distracting. They also heard a missing “June” in the researcher's question. Direct playback of the isolated clip confirmed the omission. We restored the full [question](../../public/audio/story-v6/reveal13.mp3) with the same voice, rebuilt the listening set and kept the original cue duration. The same listener transcribed both uses of “June” from the updated mix and checked ten final captures. They could follow the case, door and belt sequence and read the key and vacant seat. The wrist still looked sharply bent and the handle grip loose in two views despite the measured improvement. The straight stretch in the bend sample and the timing of the subsequent turn deserve a real-time review.

### Verification boundaries

[Browser driver](../../tests/story-v6-driver.js) and [capture runner](../../tests/story-v6-browser.cjs) used Chromium with a landscape phone viewport. The game starts from the menu with real inputs. After first throttle the test driver advances fixed Jolt steps, steers the route and pulls over for departures. Times are game time. Marked images use local asset warm-up, selected orientations and a zero-delta render. The wiper can appear stationary across samples. The cockpit looks are test actions. Full-motion contact timing, fleeting clipping, pop-in, phone heat and full-rate motion still need device testing. Some blind comparisons mixed passes at different odometer readings. No evidence here establishes a frame rate on a phone.

| Build or check | Evidence |
| --- | --- |
| [First run](evidence/scene-a.json), [full opening and drive](evidence/scene-b.json) | Skipped opening through the institute and, separately, all 18 entries with continued driving at 58:25. Both automatic pickups began without driver braking. |
| [Skipped opening and detailed rider frames](evidence/scene-c.json) | Reached continuing play. The narrower facility window expired on this route. The later mandatory conversation still played. |
| [Revised first 20 minutes](evidence/scene-d.json), [upland section](evidence/scene-e.json) | Rechecked the buckle and stopped departure. The second pass starts at a QA relocation at 25.97 km and 32 minutes, then drives through the Stranger's exit. |
| [Full retake run](evidence/direction-final.json) | All 18 entries and 122 voice requests with zero missing. Arrivals at 51.5 and 52.4 km/h. Continued at 58:25. This run omitted raster draws. |
| [Checks](evidence/direction-checks.json) | 23 narrative groups, 12 exploration groups and 32 phone groups. 18 focused rechecks overlap the first groups for 80 distinct tests. The two windows and credits passed 140 speed combinations. The rig tests include fingertip clearance and a real Jolt suspension settle of 9.05 and 9.68 mm. The driver test covers 31 key poses and a steady grip on the other hand. |
| [Revelation and key](evidence/scene-f.json), [lens retest](evidence/scene-g.json) | Another full drive through all 18 entries, 122 requests and hand on key. The separate uphill retest starts from a marked QA relocation. |
| [Release replay](evidence/replay-final-cut.json) | An already-watched Story Mode slot opened the replay button. Skip, ignition and throttle worked in the release bundle. This functional browser test suppresses raster draws. |
| [Last route check](evidence/scene-i.json) | The prior focused capture ended during the second ride. Its runner expected only one pickup before 40 minutes, even when the second rider was already seated. We left the failed assertion out of the pass counts, corrected the partial-run check and repeated the route through both exits. The opening was skipped and the optional facility cue expired. The second ignition, window and continued driving all worked. |
| [Case and door retest](evidence/scene-j.json) | Started at the beginning of the route and drove through the first pickup. The roof rail briefly obscures his head. The final change to the researcher's question was checked separately in the listening mix after the drives. |

**Rig and contact.** The [passenger check](../../tests/story-v6-riders.mjs) uses the actual skeleton, seat, case, belt and cabin. Across six measured poses the fingers compress the handle by 2.7–3.4 mm and clear the lid by 3.9–8.1 mm. The case-carry wrist bend dropped from 99° to 36° in the sampled action. The [driver check](../../tests/driver-pose-cache.mjs) tests the glance and the second ignition. The [geography check](../../tests/story-v6-geography.mjs) covers tile seams, the three closed gate spans, unchanged collision and culling. Cinema and research trim use 636 and 216 triangles respectively in their existing support batches. No additional cabin or scene light is allocated.

### Matched cost

Each run below used 16 fixed-input frames with readback on Chromium 156 WebGL2, ANGLE and Mesa llvmpipe at 1080 × 499. The timer includes software rendering contention. No passengers were requested at startup. These runs do not measure either rider's rendering cost.

| Build | Load, seconds | Median CPU, ms | Last draws / triangles | Last reported graphics bytes | Transferred bytes |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Previous preview](evidence/p5lastperf.json) | 71.82 | 70.9 | 188 / 412,047 | 135,368,655 | 62,532,147 |
| [First candidate](evidence/directionperf.json) | 71.60 | 86.9 | 188 / 412,047 | 135,564,881 | 62,536,276 |
| [Isolated repeat](evidence/directionrepeat.json) | 75.03 | 73.8 | 189 / 412,047 | 135,784,161 | 62,536,373 |

The first candidate included CPU samples of 408.5 and 494.2 ms. Final geometry and draw count were unchanged. The first candidate increased reported graphics allocation by 196,226 bytes. Repeating with the other renders stopped gave a median 2.9 ms above the previous preview, one additional draw at the last frame and 4,226 additional bytes transferred. One 626.8 ms spike remains unresolved. A short benchmark on a CPU rasteriser cannot establish smoothness or rule out a regression. Check sustained gameplay on iPhone and Mac before any production release.

### Reproduce the scene checks

Run the following from the project root on a workstation with Chromium, FFmpeg, Playwright and the installed game dependencies. Use a temporary output directory for renders.

```sh
VITE_STORY_QA=1 npm run build:game
KPH=52.75 STOP_AT=2520 WATCH_OPENING=1 END_AT=3600 OUT=artifacts/v6/scene-b node tests/story-v6-browser.cjs --road
KPH=51 STOP_AT=2520 REEL=1 END_AT=3600 OUT=artifacts/v6/scene-c node tests/story-v6-browser.cjs --road
OUT=artifacts/direction/gates node tests/story-v6-props.cjs cottage empty cinema meridian
OUT=artifacts/direction/master node tools/narrative/v6-listen.mjs
LISTEN_DIR=artifacts/direction/master node tools/narrative/v6-evidence.mjs listening
node tests/story-v6-riders.mjs
node tests/story-v6-pull-in.mjs
node tests/story-v6-geography.mjs
node tests/story-v6-sequence.mjs --coasts
node tests/driver-pose-cache.mjs
TEST_FRAMES=16 node tests/phone-motion.cjs directionrepeat --reference
npm run build:game
NO_SHOTS=1 OUT=artifacts/v6/replay-final-cut node tests/story-v6-browser.cjs --replay
```

## Phase 5

**What changed.** In Story Mode, approach either rider in the ordinary left lane. Keep driving. The tracking shot begins as the car reaches braking distance. Steering and braking are temporary inputs to the same Jolt car. After a check for stopped wheels and door clearance, the shot moves inside. You drive again as the belt settles. You can lift your foot during the shot. Approaching in the wrong direction, missing the bay or a hazard can still prevent boarding. Drop-offs remain voluntary. Free Roam never invokes the arrival.

**What we drove.** These are in-game captures and log files. Chromium ran the menu, opening, ignition and first throttle with normal browser input. The route driver then ran accelerated fixed steps with the game's physics, director, road geometry, driving controls and audio requests. It steered, held a target speed, stopped on request for exits and looked toward the passenger at selected checkpoints. We rendered selected frames with assets warmed at each mark. Times below are story clock times. The credits lead back to live driving.

| Pass | Evidence | Observation |
| --- | --- | --- |
| Previous build | [Before](evidence/p5base.json) | Full opening, two manual stops and continued driving. 237 images, 147 through minute 20. |
| Automatic arrivals | [Both rides](evidence/p5cut.json) | Opening watched. Both arrived without driver braking, photographer at 12:20, 49.8 km/h and Stranger at 33:55, 50.7 km/h. Shutter at 14:16, first exit at 15:20, echo at 17:20. Page at 37:06. Second exit at 38:01. Return at 57:16. Continued at 58:07. 108 voice responses, none missing. House, voluntary stop and Meridian dialogue expired on this route. |
| Alternate journeys | [Both, opening skipped](evidence/p5auto.json) · [Miss first only](evidence/p5solo.json) | Physics and event checks with sparse images. The second run passed the photographer wide. No shutter or echo. The Stranger still boarded. Both continued beyond credits. |
| Refined opening and first ride | [20:01](evidence/p5final.json) | Arrived at 12:18, 49.8 km/h, no manual brake. Shutter at 14:14, departure at 15:17, echo at 17:17. 37 voice responses, none missing. |
| Follow-up with opening skipped | [58:27](evidence/p5proof.json) | Both automatic arrivals. House, cinema, Meridian and the return played. The voluntary stop expired. 104 voice responses without a missing file. The mirror angle below changed after this pass. |
| Camera follow-ups | [First 20 minutes again](evidence/p5belt.json) · [Second pickup](evidence/p5shoulder.json) | The final 20-minute drive skipped the opening. Approach at 11:34 with no driver brake. The second test deliberately started at minute 32, km 25.96 and drove through the Stranger's pickup. |
| Release path | [Replay](evidence/replay-p5.json) · [Retest](evidence/replay-p5-last.json) · [Release rehearsal](evidence/replay-p5-ship.json) · [Checks](evidence/p5checks.json) | Replay from title, skip, turn key and drive. 23 narrative, 32 phone and 12 exploration groups passed. Also checked 140 speed pairs against the two coastal windows and credits. |

**Blind review method.** Two independent visual agents were given only numbered, timecoded pictures. The second reviewed 278 samples including 165 through minute 20. Coverage concentrated on the opening, entries, exits and key transitions, about five frames per second during the rider cuts and often 34 seconds between ordinary road views. The later drive has larger gaps. Two other agents heard separate anonymous editions of 36 short reels covering the 122 cues in order with long silences condensed. A fifth reviewer saw 15 revised images and heard 12 isolated clips. A sixth viewer reviewed 27 more pictures from the follow-up drive. They confirmed the captions were clear but flagged a distracting reflection of the passenger's face, the grip near the collar and the parking brake icon over the wrist. No reviewer received the brief, source, expected reactions or the other reviews. The listening material was dry dialogue. These are observations about sampled images, performances and sequence order. They cannot certify real-time pacing, continuous animation, the cabin mix, performance on a phone or absence of every intersection. No human playtest is claimed.

| Moment | Observations across passes | Action and limits |
| --- | --- | --- |
| 00:23–00:45 | The first viewer saw an empty door and missed the key prompt. The second recognised a seat and a return to rain. | Reframed the lens, tested projected points at 24 and 60 Hz, lifted parked rear lights, gave the ignition a visible button. Kept the player responsible for the key. |
| 04:39–08:39 | The coast had already been visible. The first viewer could not always tie the familiarity question to that particular bend. The second linked the pane to the opening. | Kept the geographic reveal and the long pauses. Whether the direction lands for an unaided driver remains open. |
| 07:38–18:58 | Long identical brick frontages, a stuck speed readout in the capture and text across lamps or hands. | Reused three finishes in the surveyed 350-lot district. Kept near batching. Updated the test driver’s speed display. Raised phone captions. The fifth reviewer spotted a line through “Sorry.” We traced it to the phone minimap and moved it to the upper left throughout V6. Window repetition remains. |
| 12:20–12:36 | First pass lost the signal and missed boarding behind a nearly static dashboard. Second pass read the tracking shot but lost the grip against the coat. | Longer second hail, approach shot, look into the car, dash glance while the door moves, then follow the clasp. A follow-up flagged the tucked elbow. Changed the viewing position and webbing twist. Chest rays and a projected width check cover both model resolutions. The step through the door stays off camera. |
| 12:55–17:20 | The occupied profile looked rigid. The empty seat worked. Two listeners objected to a spoken laugh and a clipped apology. | Shoulder settling, eye lines, word-driven movement and a shared apology take. Edited [the laugh](../../public/audio/story-v6/photographer05.mp3) into the breath. The fifth reviewer found it warm and rueful. Static grip on the camera and limited facial articulation still show at close range. |
| 33:55–38:02 | Both viewers noted repeated blocking. The first listener heard the same man pitched down. The second heard a more distinct performance. | Separate [Stranger voice](../../public/audio/story-v6/stranger05.mp3), longer cabin inspection, brace and release, alternate rear angle and a look toward the mirror on exit. Same door and fastening mechanism. See the controlled sky comparison below. |
| 40:00–56:49 | Narrowing roads and the bridge conveyed loss. Some room responses sounded cut off or interchangeable. The recognition broke into three fragments. | Rephrased the performance within the V6 text, joined paired reads, eased edit points and raised the driver's reply. Last listener heard a gasp in [the recognition](../../public/audio/story-v6/reveal19.mp3). Reduced its breath tail by about 10 dB before mastering. The last mix still needs a speaker test. |
| 56:49–58:07 | Both readers connected the empty seat and Mere County framing to the first window. The full HUD weakened the title. | Preserved the return, clarified the second key and dimmed the HUD during credits while keeping controls usable. |

| Opening before | Opening after |
| --- | --- |
| ![Door in the earlier cut](evidence/p5-before-seat.jpg) | ![Seat in the new opening](evidence/p5-seat.jpg) |
| **First passenger at the glass** | **Second passenger at the glass** |
| ![Photographer](evidence/p5-first-glass.jpg) | ![Stranger](evidence/p5-second-glass.jpg) |
| **Earlier boarding cut** | **After the belt correction** |
| ![Dashboard](evidence/p5-before-dash.jpg) | ![Drawing the belt over the lapel](evidence/p5-photographer-belt.jpg) |
| **Dialogue above the passenger** | **Second departure** |
| ![Separated map and subtitle](evidence/p5-dialogue.jpg) | ![Glance toward the mirror](evidence/p5-mirror.jpg) |
| **Recognising the bend** | **Continuing drive** |
| ![Mere County](evidence/p5-return.jpg) | ![Credits over driving](evidence/p5-credits.jpg) |

**Last camera correction.** The forward lean exposed a distracting second face in the mirror. Brought the viewpoint back, advanced the hand and both belt ends together by up to 84 mm off the lapel, and cut as the grip starts coming down. The [rig regression](../../tests/story-v6-riders.mjs) checks both ends against the moving tongue and the shoulder against the coat. The [latch](evidence/p5-photographer-latch.jpg) stays close to the lower edge before [settling](evidence/p5-photographer-settled.jpg). In a deliberate glance across the moving cabin the functional brake icon can overlap the hand. It remains available during driving. The eight seconds of black before the second key are intentional.

The same viewer rechecked both corrected cuts. They found [the Stranger's grip](evidence/p5-stranger-belt.jpg) easier to see, the mirror clear of the duplicate face and both settled poses readable. They still saw open fingers and a partly cropped clasp. The last polish closes the fingers further and follows the clasp down before coming back up. A projection assertion checks the latch at 30 Hz on the rig. The photographs above precede that last pitch and finger adjustment.

The [recording check](evidence/p5levels.json) decoded every shipped MP3 to floating point. Peak sample level was −2.28 dBFS with zero samples at full scale. The shortest interval between the last sample above −36 dBFS and its scripted cut was 79 ms. The measured headroom applies to the isolated recordings. Live summing, device speaker behaviour and the perceived ends of words require listening in context.

### Ridge and buckle recheck

The final [focused drive](evidence/p5clean.json) reproduced the approach and boarding at the same upland turnout. Holding the view still and toggling scene groups narrowed the dark marks to the instanced four-view forest. The fix selects the angle at vertices and excludes the outer 12 texels of each 192-pixel tile. The [atlas test](../../tests/forest-reserve.mjs) checks that opaque foliage stays at least 16 pixels inside each tile. No tree instances were removed. Reserve, upload range and stream progress checks passed.

| Before | After |
| --- | --- |
| ![Dashes above the trees](evidence/p5-upland.jpg) | ![Filtered forest on the same approach](evidence/p5-upland-after.jpg) |
| ![Webbing drawn away from the lapel](evidence/p5-strap-final.jpg) | ![Hand over the visible red buckle](evidence/p5-latch-final.jpg) |

At 844 × 390 we counted pixels darker in green by more than 14 levels than both neighbours two rows above and below, in the lossless browser capture before JPEG encoding. Within x 106–489, y 4–99, the count went from 39 to 8. All eight remaining candidates sit at tree height. Within y 4–79 it went from 15 to zero. This is one matched approach. The last reviewer saw clean sky and a natural mirror, with the red buckle and hand visible together. The open grip and wrist angle still need work. The waiting man can be hard to pick out against the road.

### Cost of the review build

[Earlier V6](evidence/post.json) and [Phase 5](evidence/phase5.json) used the same reference station and 16 serialized throttle frames at 1080 × 499 in software WebGL 2. The comparison is between separate runs. The new measurement precedes the final camera, belt, lamp, breath and minimap adjustments. Both load zero rider models at startup.

| Measurement | Earlier V6 | Phase 5 |
| --- | ---: | ---: |
| Startup including software graphics initialisation | 60.99 s | 71.21 s |
| Bytes transferred | 62,526,359 | 62,532,023 |
| Median CPU submission | 53.80 ms | 59.65 ms |
| Final frame draw calls | 188 | 189 |
| Final triangles | 412,047 | 412,047 |
| Tracked graphics bytes at end | 135,782,020 | 135,718,548 |
| Complete dialogue library on disk | 2,011,000 B | 1,901,560 B |

The new sample was slower to start and submit. The renderer was CPU-backed with blocking readbacks. Timing variation and streaming make a single pair inconclusive. There is no measured FPS gain. Run sustained A/B drives on device before raising quality or claiming a performance win. The district survey found up to two additional distant wall groups in 13 of 44 proxy surveys. The reference station does not exercise the full district or passenger.

### Reproduce the Phase 5 drive

Use the QA build only for the route runs. Omit REEL for the smaller set of stills. Set IGNORE=photographer to exercise the wide pass. Use the regular game build for the release replay. The evidence exporter strips per-tick positions. Keep generated frames outside the runtime.

```sh
VITE_STORY_QA=1 npm run build:game
END_AT=3600 KPH=51 WATCH_OPENING=1 REEL=1 OUT=artifacts/v6/p5cut node tests/story-v6-browser.cjs --road
END_AT=1201 KPH=51 WATCH_OPENING=1 OUT=artifacts/v6/p5final node tests/story-v6-browser.cjs --road
TEST_FRAMES=16 node tests/phone-motion.cjs phase5 --reference
node tools/narrative/v6-evidence.mjs p5cut p5final phase5
```

## Prior V6 verification

- **Live input.** Chromium 156 on Linux, touch viewport 844 × 390. Opened the installed game menu, enabled audio, watched the 45 s opening and tested skipping separately. All [15 opening files](evidence/opening.json) returned HTTP 200. Key off at the handoff. Pressing the ignition button started the existing engine. Applying throttle moved the physical sedan. A successful request alone cannot establish audible performance.
- **First 20 minutes.** [Accepted](evidence/accepted.json) and [ignored](evidence/ignored.json), both with a skipped opening. 17.38 and 17.55 km respectively. The first window and familiarity played on both. On the accepted run the camera fired at 768.34 s. The photographer left at 823.14 s. The same shutter returned alone at 943.14 s. No shutter or echo after refusal.
- **Middle.** [Both riders passed](evidence/miss-middle.json) in 40 active minutes. The house and engine scenes ran. The car passed the cinema early. Its lines expired. [Focused repeat](evidence/third.json) began at 1,285 s and 17.65 km. The house triggered at 22:02 and the cinema at 23:31. The Stranger boarded at the upland pull-in, spoke all 19 lines, turned the page at 2,154.20 s and left at 38:26. His first requested drop-off in an earlier run was near a junction and was vetoed. A different stop worked. A separate rig test checks kept-in-view occupants through the fade.
- **Through the ending, solo.** [Skipped film, 53 km/h target, both riders declined](evidence/full-solo.json). Accelerated Jolt run without rasterization. It crossed the new road at 40:03, triggered Meridian near km 37.7, reached the destination conversation at 47:00 and played the reveal and loss. Black at 56:49, engine off. An early E press did nothing. After a silent eight seconds and dashboard fade, the button was visible at hold age 9.6 s. Tapping it started the motor. Pane open at 57:15. Credits over driving, continuing from 58:06 until the test ended at 58:25, without any browser exception. The timeline caps the black wait at twelve active seconds so a driver can remain at the key without advancing the plot. The solo build preceded the final bay and fast-coast revisions.
- **Through the ending, both accepted.** [Full opening and both rides, 51 km/h target](evidence/driven.json). This run uses the revised pickup sites. The first window opened at 4:43. The photographer appeared at 12:20, left at 15:17 and the isolated shutter sounded at 17:18. The Stranger appeared at 33:54 and left at 37:59. The red house, voluntary stop and facility conversation expired on this drive. The return window opened at 57:16, credits appeared at 57:45, and control continued from 58:08 through 58:27. All 108 requested line responses succeeded. These times are simulation time. The pass preceded the last prop adjustments, title parking fix and brief vocal and breath edits. The two laugh timings borrow from existing pauses.
- **Regression suites.** [22/22 narrative, 12/12 exploration and 32/32 phone checks](evidence/checks.json). The older storyline tests use their original fixtures. V6 is tested against the new brief. See [driving and clearance](DRIVING.md) for handling and all 513 swept door paths at the 57 retained stops. The release build contains all 122 voice files. The QA driver, rehearsal module and documentation are excluded.
- **Scope of the drive.** After live ignition and throttle, a QA-only controller holds the lane by applying steering, accelerator and brakes to the game's Touring Jolt simulation at 60 Hz. It follows the 83 real sections with no position writes between stations. The host, camera, actor, map and climate advance in 0.1 s increments. Explicit section jumps are identified in the evidence. The full blackout uses the same return as the player. Checkpoint renders load local scenery. Between checkpoints the renderer and normal background streaming are not exercised continuously. Touch meters can retain the last live value. Tests with `NO_SHOTS` suppress rasterization entirely. These traces measure game-time progression and placement. They cannot establish hour-long frame pacing, voice timing by ear or player comprehension.
- **Map.** Tested at 1440 × 900 and 844 × 390 using Chromium and the existing chart. Known roads remain. Undriven previews recede. Destination browsing and the planner remain available in Free Roam. The test runs the map outside the 3D renderer. See [route and mode tests](ROUTE.md#reproduction-and-limits).

## Visual review

| Opening | Motor off at handoff | Coast |
| --- | --- | --- |
| [![Off-white sedan in rain](evidence/car.jpg)](evidence/car.jpg) | [![Press to turn the key](evidence/key.jpg)](evidence/key.jpg) | [![Looking across the empty passenger seat](evidence/window.jpg)](evidence/window.jpg) |
| [![Driver sees the photographer](evidence/photographer-glass.jpg)](evidence/photographer-glass.jpg) | [![Stranger at the side glass](evidence/stranger-glass.jpg)](evidence/stranger-glass.jpg) | [![Stranger in the seat](evidence/stranger-cabin.jpg)](evidence/stranger-cabin.jpg) |

| Full silence | Driver ignition | The same pane |
| --- | --- | --- |
| [![Black](evidence/black.jpg)](evidence/black.jpg) | [![Key](evidence/second-key.jpg)](evidence/second-key.jpg) | [![Window](evidence/return.jpg)](evidence/return.jpg) |
| [![Roadside board](evidence/remember.jpg)](evidence/remember.jpg) | [![Title over driving](evidence/credits.jpg)](evidence/credits.jpg) | [![Continuing](evidence/continued.jpg)](evidence/continued.jpg) |

The boards guide framing, subdued colour, interior scale and pacing. The stills are actual game frames. The older man and the Stranger use distinct faces, clothing, gestures and props. The shots favour glass, hands and the interior. Limited facial movement, repetitive settlement fronts and the synthetic performance remain visible or audible risks. The close-ups do not establish that the animation or acting convinces a fresh viewer.

**Corrections from review**

- [Ebb during a failed drive](evidence/discarded-ebb.jpg) shows a real row of buildings over the surveyed pickup position. An unloaded atlas check could not see the collision. Removed Ebb, Tideline and Long Shore from V6. Moved Greyhaven Bluff and Harbour Outlook into parcel gaps. Retained clearance, speed, line-of-sight and stationary checks. The legacy road network and Free Roam are unchanged.
- The original board was behind the returning car. The same physical [tourism board](evidence/visit.jpg) now stands at station 25. [Camera](evidence/fenwick.jpg), [road picture](evidence/photograph.jpg), [cinema](evidence/cinema.jpg), [empty frontage](evidence/empty.jpg) and [red cottage](evidence/cottage.jpg) are posed detail studies from the game. The two frontage studies use the same camera.
- The first two hidden approaches were insufficient for skipped openings above 85 km/h. Extended the surveyed cover across two consecutive Greywater sections. A separate atlas sweep checks both window events, validated save and reload, ignition, credits and continued driving across 140 combinations of first speed, full or skipped opening and return speed. These are position samples. Slow drives can reach the first hidden stretch after minute five. No speech claims a seascape inland.
- Opening replay from the title screen could strand the ignition before a prior engine state existed. The return to the title also exposed a downhill roll during suspension warm-up, which disabled the button. The car is now held stationary and the replay hands back to a manual start. The [shipping build input check](evidence/replay-ok.json) passed with touch replay, skip, ignition and keyboard throttle up to 3.61 km/h in Chromium. This test suppresses rasterization and needs no diagnostic game API. A stale saved coastal address is discarded independently of the rest of the journey.

## Matched rendering sample

[Previous](evidence/pre.json) · [V6 integration build](evidence/post.json) · [Harness](../../tests/phone-motion.cjs)

Same Linux host with four CPU cores, ANGLE/Mesa llvmpipe, WebGL 2, 1080 × 499 internal buffer, 16 serialized throttle frames, once per build, run consecutively. The QA switch `referenceStart` holds the old station 776 and legacy sky to isolate changes. This short comparison predates the final placement corrections. It does not measure the performance cost of streamed rural buildings, a loaded passenger or the final sky.

| Measure | Previous | V6 |
| --- | ---: | ---: |
| Navigation to drive API ready, s | 60.988 | 60.985 |
| Bytes transferred at capture | 62,524,776 | 62,526,359 |
| Resource entries / riders at startup | 130 / 0 | 131 / 0 |
| Tracked graphics allocations, bytes | 135,765,380 | 135,782,020 |
| Median calls / triangles | 189 / 412,047 | 188 / 412,047 |
| Median CPU submission, ms | 50.85 | 53.80 |
| Worst CPU submission, ms | 180.5 | 114.5 |
| Median synchronous readback, ms | 833.00 | 858.35 |
| Slowest readback, ms | 1,060.4 | 1,221.7 |

The last position and speed match. The median CPU sample increased 2.95 ms. Worst readback increased 161.3 ms despite fewer calls. Forced pixel readback waits on software rasterization. The sample is too small for a reliable stutter rate or a hardware FPS conclusion. The 16,640 byte allocation difference is a rendering estimate, excluding driver allocations and process memory. The [place adapter](../../tests/story-v6-geography.mjs) measured 4.82 vs 5.63 microseconds p95 in a separate warm sample of 168,036 positions per configuration, excluding geometry, rendering and physics. Browser tests were also active during that CPU microbenchmark.

## Reproduce locally

Install the repository dependencies. The browser harness needs Playwright and Chromium, with `CHROMIUM_PATH` available for a different installation. All outputs go to the ignored artifacts directory. Use a fresh browser profile. Do not serve the instrumented bundle as the public preview.

```sh
npm run test:narrative
npm run test:exploration
npm run test:phone
node tests/story-v6-sequence.mjs --coasts
node tests/story-v6-geography.mjs --bench
node tests/story-v6-map.mjs
VITE_STORY_QA=1 npm run build:game
node tests/story-v6-browser.cjs
node tests/story-v6-browser.cjs --road
node tests/story-v6-browser.cjs --road --pass
SECTION=1285,17.65 END_AT=2400 KPH=51 NO_SHOTS=1 OUT=artifacts/v6/third node tests/story-v6-browser.cjs --road
END_AT=3650 KPH=53 NO_SHOTS=1 OUT=artifacts/v6/full-solo node tests/story-v6-browser.cjs --road --pass
END_AT=3650 KPH=51 WATCH_OPENING=1 OUT=artifacts/v6/driven node tests/story-v6-browser.cjs --road
node tests/story-v6-props.cjs
TEST_FRAMES=16 node tests/phone-motion.cjs post --reference
npm run build:game
NO_SHOTS=1 OUT=artifacts/v6/replay-ok node tests/story-v6-browser.cjs --replay
```

## Outstanding acceptance

Chrome on the target MacBook Pro, physical iPhone Safari, memory pressure, Bluetooth audio and a real-time, continuously rendered hour remain unverified. Run first-time players without briefing. Ask what they thought the driver's reply and second window meant, whether they could find the next road using only signs, whether they noticed the shutter, and whether either passenger felt compulsory. No such human feedback is claimed here.
