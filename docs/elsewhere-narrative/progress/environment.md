# The road, the turnouts and the remembered places

The geography owner covers 05, the roadside part of 07, the environment in 09 and the local changes during 10. The host owns driving and timing. The director owns persistence and eligibility. These checks describe the integrated preview. The ride capture shows the revised planting and softer mud. The revised cottage and pool need fresh captures.

| Task | Depends on | Implementation | Acceptance | Evidence |
|---|---|---|---|---|
| 05 | 03, moving left glass | `src/narrative/places.js` | The headland hides the water through the lowering motion. The return can use the same bend or another natural approach. | Terrain rays and three continuous county chart samples pass |
| 07 | 03, 05, 06 | `src/narrative/turnouts.js`, `places.js` and the five integration files below | A voluntary left stop permits boarding. Road, barrier, ground and door swing agree. | Geometry and 22 low-speed Jolt drives pass. The third and fourth ride captures confirm a clear verge and soft mud |
| 09 | 07, state variants, sound | `src/narrative/variants.js`, `restorations.js`, `recollections.js`, `meridian.js` | Local changes appear in the existing passes. Restore the two buildings off the road. Move only the dome. Retire the route image. | CPU lifecycle, sightline, footprint and actual GLB checks pass. Bakery confirmed in renderer |
| 10 | 03, 09, host restart | `variants.js`, `meridian.js` | Preserve the road and collision layout. Restore the names and the row of flats. Keep the summit dark and silent. | CPU checks cover decline, reversal and teardown. The host verifies the full sequence |

## Where things happen

The starting pose belongs to the host at station 776 of `coast-feeder-88`, travelling towards decreasing stations. The window can open on the final approach over segments 42 through 1. The station chart has ten approach intervals including three sheltered stretches of Greywater Coast Road with eligibility in both directions. Each update samples the current road at most every 0.2 seconds during ordinary travel, with an earlier refresh after 14 m of displacement. Scenery responses use the actual stopped camera direction, sampled terrain horizon and water levels. A clear view produces the water or mountain response. Ambiguous views remain unspecified.

The 22 addresses live in a fixed table, indexed by road and nearby 512 m bins. The director decides when a person can be offered. A 430 m search limit prepares the actor while the player is still up the road. A few of the shorter bends afford less lead. The shortest measured initial candidate distance from its own road was 207.64 m. The passenger adapter rejects a late load at speed. At launch the two directions through the first fork pass Greywater and Soundings. The quiet interval often defers the first actual offer to West Point.

| Rider | Places |
|---|---|
| Photographer | Thirteen western coast bays and the Lantern Wharf and Morrow approaches |
| Fisherman | Stillwater, station 74 of `detour-4-1/part-4-1`. The house is 13 m left of station 164. The approach signal spans 455 to 36 m before the house and the passed signal spans 14 to 300 m beyond it |
| Teacher | Mere Departure Court near the flats. The new site is station 245 of `belt-8-5/part-2-2`, increasing stations |
| Reluctant passenger | Hollow and Old Growth on the two approaches through the grove |
| Hitchhiker | The photographic turnouts, Downs, Pine and the inland-bound side of Headland Approach |

Each waiting point is 3.52 m outside the original edge paint. An additional 0.58 m is reserved for stepping back. The nominal test stop places the car centre 0.46 m past the paint. The driver can also stop in the left lane. The passenger walks only after a swept door and footpath check against nearby fixtures, loaded trees and buildings, terrain, live walls, beam geometry, the carriageway and water. A change in streaming revision refreshes the live obstacle set. The contact check rejects bridge decks, junction panels, excessive slope steps and unsupported shoulder ground. It never positions the car.

## Physical integration and rollback

The only shared files changed by this owner are `src/authored-road-surfaces.js`, `src/road-corridor.js`, `src/authored-approaches.js`, `src/grass-cover.js` and `src/overgrowth.js`. The narrative and passenger switches must both be on to install `world.narrativeBays` before collision and terrain construction. The road cache is keyed by this adapter while active. Disposing it restores the ordinary lookup. Changing a launch flag requires a fresh world to rebuild already-published tiles.

Nine sites have rails, ten have stone walls and three already have an open verge. On the protected stretches the near barrier moves out progressively over 19 m, stays 5.25 m beyond the paint for 12 m either side of the centre, then closes symmetrically. Barriers retain shared endpoints. A narrow worn apron tapers from the actual asphalt endpoints into the graded shelf. This resolved a wheel catching the raised road edge on a shallow return from Salt Marsh. The visual finish and Jolt use the same apron triangles. The existing terrain grid, road graph, painted lanes, tyre code, suspension, steering, recovery limit and fixed step remain in place. The planting reservation follows the station curve using the existing grass fit and a filter after seeded understory planning.

The first diagnostic teacher drive touched an existing apartment corner near station 231 of the same four-lane link, heading towards decreasing stations. Fixture `departure_court:journey:27` projects into part of that lane. The final stop approaches from the opposite direction, beyond this fixture. The separate existing apartment and its collision shape were left unchanged.

## Changes and assets

The visual references are the supplied opening and photographer frames, the lower architectural panels of [later-concepts.jpg](later-concepts.jpg) and the existing North Meridian, baths and drive-in studies in [the site board](../../art-direction/night-patrol/concept.webp). These are concept images. None is sampled by a runtime material. All new forms, procedural paint, lettering and projection drawing use original source in this checkout. Existing county slate, limewash, stone, glass, ripples, the road finish and the North Meridian Blender asset retain their project provenance. No outside model, footage, audio, licence, purchase, new dependency or new public asset is required by these modules.

- B12 records a site ID. After leaving and returning, a patch of sunlight catches the local wavelets offshore and fades again. The two inland approaches have no sea surface in range, so the same light picks out the damp shoulder instead. Headlands and camera direction can obscure it. No narration or UI announces the event.
- The red cottage faces the reservoir road. The bakery faces the opposite side of Orchard Picture Field. The director commits them outside their story radius. In ordinary play, an orbiting camera still watching the site delays the first restoration. Their surveyed footprints are beyond both road and recovery shoulder. Neither adds a collision obstacle.
- A single row at Mere Departure Court uses fitted door leaves and curtains matching its existing windows. The tones thin gradually after inconsistent memories. Only incidental commercial names, these panels and the restored outbuildings fade during decline. Road signs and safety-critical geometry stay intact. The host handles the more distant weather, ambience and cabin.
- At the baths a local wet apron reflects moving view rays towards a sunny pool, tiled edge and yellow parasols for 4.65 seconds. The empty pool itself is unchanged. At Orchard an earlier revisit can crackle. The later projection paints one 384 × 192 canvas from measured stations on a recent remembered road, projected from the left seat. The still lasts under six seconds. Its texture and geometry are released. If a usable county road memory is absent, no fake route is substituted.
- North Meridian retains the closed entrance and disconnected electrical equipment. The moving zinc shell reuses the existing GLB vertex and index buffers in three draw ranges. The mast, lower catwalk and wing remain fixed. Maximum speed is approximately 0.52 degrees per second. A missing or incompatible GLB leaves the existing static fallback. Nearby receiver clarity rises. Only a wet, stationary approach facing the service apron can admit the reflected amber pane. The existing single-plane reflection shader breaks it with a drop. After disconnection the dome stops, its slit goes dark and the rare reflection is disabled.

## Repeatable checks

Run in the game root with the existing dependencies and baked county.

```sh
node tests/narrative-places.mjs
node tests/narrative-driving.mjs
node tests/narrative-variants.mjs
node tests/narrative-environment-cost.mjs
node tests/narrative-approach.mjs
```

- The geography test checks every bay and materializes the production tile batches at Greywater, Salt Marsh and Old Growth. The visible steel, masonry or timber coincides with the collision setback. The primary approach blocks 21 westward terrain rays out to 490 m at each of five sampled stations. The late Greywater saddle accepts both directions.
- The director's continuous chart fixture still passes at 12, 18 and 23 m/s. The window begins lowering 18.30, 8.83 and 4.69 seconds before leaving the primary interval. The first ordinary offer occurred at West Point with 428.6, 426.4 and 426.4 m of lead respectively. These are chart and timing samples. They exclude rendering, braking and human recognition time.
- All 22 final Jolt trajectories passed with a 70 kg load and 5 m/s requested speed. Combined distance was 2,780.46 m. Maximum cross-track error was 0.372 m. No recovery, complete loss of wheel contact or emergency collision build occurred. Every finish had four wheel contacts. The drive harness also rewrites its usual local `artifacts/county/drive-trace.json`. These slow approaches test access. They do not certify a safe stopping speed or provide a comparable performance benchmark.
- In the early gameplay captures `artifacts/narrative/take2/{waiting,wave,door}.jpg`, the verge concealed the lower legs and the dark coat was hard to pick out at 40 m. Static chest rays at Greywater cleared the terrain and rails by 1.29 m at 40 m, 0.75 m at 56 m and 0.99 m at 72 m. Soundings and South Bluff can obscure the lower chest farther up the road. The third ride capture at `artifacts/narrative/take3/{waiting,wave,request,door}.jpg` confirms that the grass no longer covers the legs. The wave and window request are readable. The coat has low contrast in the 40 m chase view. The entry shot also exposed a dark stripe from the waiting-point mud. Its existing 97 visual vertices now carry less mud coverage towards the grass and away from the door. No support, geometry or shader changed. The tile test checks that the apron stays opaque and that the scuffed area remains below 70% coverage. `node tests/road-material-junctions.mjs` also passed its geometry and chart checks. The softer finish in `artifacts/narrative/take4/door.jpg` removes the stripe.
- The variant fixture uses production observatory loading, cloning and material conversion with local transport and image decoding stubbed. It asserts the triangle ranges, supporting structure, view conditions, wet versus dry reflection, projection disposal, independent controls and exact sign restoration. Both building footprints are dry and outside road and recovery shoulder. In the cottage fixture, the foundation touches the bank at all sampled corners. Rays from three earlier stations reach both front windows at least 1.08 m above the terrain. This test does not exercise browser canvas rasterization or shader compilation.
- In `artifacts/narrative/take3/{house,bakery,pool,meridian}.jpg` the bakery is readable. The old cottage lot sat 4.3 m below the road. The new sill sits about 0.22 m below it, with masonry supporting the back wall. The pool reflection washed out the apron, so the revised wet hollow is 13.6 × 10.4 m with a broken edge, blue-grey sky and a more transparent base. The observatory jump instantiated the static fallback. Prepare the headland model before moving into a new campus for a capture. In ordinary driving, loading starts within 1,220 m of the plan centre and campus preparation within 380 m of the boundary.
- `artifacts/narrative/take4/meridian.jpg` shows the detailed model. Its JSON confirms the rotor is attached and the wet and amber effects are active. Story time was zero in this reset sample. The CPU fixture verifies rotation at different times. Guardrail and vegetation obscure the reflected pane at this station.

## Diagnostic cost

One Node sample on CPU 2 with other processes active, using the already prepared county plans. Times are milliseconds per invocation of places and variants together, or the separately named clearance check. They exclude the rest of the host frame and GPU. The run is reproducible with the environment cost script. See [performance.md](performance.md) for whole-build comparisons.

| Work | Calls | Mean | P95 | P99 |
|---|---:|---:|---:|---:|
| Initial road pass | 19,864 | 0.0024 | 0.0027 | 0.0073 |
| Second road pass | 19,864 | 0.0015 | 0.0020 | 0.0031 |
| Third road pass | 19,864 | 0.0012 | 0.0018 | 0.0024 |
| Stationary view towards sea | 3,600 | 0.0093 | 0.0173 | 0.0892 |
| Boarding path after collision preparation | 240 | 0.106 | 0.183 | 2.991 |

Adapter setup took 7.1 ms in that sample. Peak CPU times over the first 30 updates at each restored address were 16.6 ms for the cottage, 15.0 ms for the bakery and 10.1 ms for Departure Court. The fixture substitutes distinct materials to preserve batch counts. The cottage has 698 triangles across four meshes, the bakery 664 across six and the curtains 612 in one. A visible wet reflection uses one two-triangle mesh. The bounded wavelet patch uses 56 triangles. The apron adds approximately two triangles per section plus one 168-triangle worn fan per bay. The six narrative environment JS files together measured about 17 KB gzip before bundling. The only new image allocations are the local bakery sign and temporary route still. No extra render target, simulation loop or permanent render pass was added.

An isolated cold door check before loading the existing collision plans took about 58 ms in one diagnostic. The normal run above prepares those fixtures through the driving world first. Some standalone Jolt test slices also exceeded 50 ms during concurrent workloads. These are unresolved diagnostics, and the separate repeated route benchmark is the appropriate regression comparison. Further review should include real-time recognition and stopping in poor weather, the two inland sheen substitutions, the static observatory fallback and the new scene materials on target GPUs.
