# High Pass · Mere County

![The road bends through a forest, with a rock face visible beyond the right guardrail](chase.png)

**These are gameplay frames from the branch build.** The game rendered them in Chromium using Three.js WebGPU. The captures include the game's postprocessing and omit the HTML controls. The [ImageGen concept](../references/high-pass-concept.webp) is a separate art reference.

To drive this road, start the game from this revision and open `/?route=high-pass&view=chase`. Press **C** for the cockpit or add `&direction=return` to face the other way. The route selects a location. Weather continues to change.

## Same camera, same stretch of road

| Before · c8a7e36 | High Pass |
| --- | --- |
| ![Open pasture before the road cut](before-third-person.webp) | ![Groves growing in the new valley](after-third-person.webp) |
| ![Rain before the change](before-rain.webp) | ![Mist between the roadside trees and the ridge](after-rain.webp) |

The comparison frames use the same road station, chase camera, 58° field of view and 960 × 540 output. The rain pair uses the game's weather controls to set rain to 0.95 and road wetness to 1. The images were converted to WebP for this table. The stationary rain and cockpit views were captured before the last pass on the ridgeline. The opening image and the moving chase view in rain include that final detail.

## At the bend in rain

![Rain on the road from outside the car](rain.png)

![A side view of the guardrail, trees and rockfall on the inside of the bend](road-cut.webp)

![Driver's view of the pass in the rain](cockpit.webp)

## How the scene works

- **Road and terrain.** Four isolated stretches have new 208 m bends with matching entry and exit tangents. The road stations feed navigation, tyres, paint and barriers. The ground mesh and the collision heightfield share the same terrain function. Across an 800 m line through each pass, the height range is 273–317 m. The roads themselves stay below an 8.2% grade on the changed stretches. In the two automated High Pass drives, the car covered 324 m outbound and 328 m on the return with no recoveries.
- **Tree cover.** Neighbouring crowns vary together in height and spread. The placement rules reject steep slopes and exposed convex crests. On the passes the close trees must also have a stable root on the actual ground mesh. Far trees use the existing multi-view atlas. The lighting model transmits more light at the edge of a leafy crown than at its core.
- **Rock and ground cover.** The material reads normal, displacement and roughness data from one packed scan at two scales. The near bank uses three shared meshes prepared in Blender. Ferns use 395 triangles per plant. The two mossy rock shapes use 171 and 208. Instancing, distance culling and per-tile limits keep a patch of scree from becoming dozens of draw calls.
- **Water and air.** Mist gathers below the road and thins with elevation. Rain streaks respond to wind and movement. Each rear tyre can emit a short wake when the contact sample reports load on wet pavement. A single pool holds 40 spray particles. Glass impacts and tyre scrub respond to the weather and the contact state.
- **Handling.** The rear tyres have less lateral grip after breakaway. Extra steering lock is available when the driver steers to catch it. In the two directions of the handling course, peak slip went from 11.44° and 11.67° to 19.17° and 18.71°. Both runs ended within 0.11° of straight ahead.

See [asset sources and licences](../../../ASSET-CREDITS.md#high-pass). The scans are CC0. The world remains deserted.

## Rendering cost

| Same 960 × 540 chase view | Trees in loaded tiles | Draw calls | Triangles |
| --- | ---: | ---: | ---: |
| Parent release, open meadow | 0 | 224 | 1,211,855 |
| First dense forest iteration | 1,320 | 710 | 4,169,282 |
| High Pass | 564 | 570 | 2,899,724 |

The counters refer to the stationary scene in the comparison table. The opening image was captured farther along the bend at 1280 × 720. The final view costs more to draw than the original meadow. It uses about 30% fewer triangles than the first forest iteration. These are WebGPU renderer counters from individual captures. Residency, asynchronous tree preparation and render passes can change them between frames. A software GPU produced the images, so the counts cannot establish a frame rate on a gaming GPU.

The distant terrain keeps the original 16 m distant grid and subdivides steep edges at shared 8 m midpoints. This shot uses 5,970 extra samples and 11,940 extra triangles for those edges. The sliding grid reuses matching samples when the car moves. On a county grass tile, 4,624 wider tufts replace 6,400 narrow tufts. The near individual blade meshes and the grass buffer pool keep their original capacity.

The collision patch uses a separate 33 × 33 grid. A straight 32 m advance reuses 825 heights and samples 264. The grid is kept only after a complete patch is ready to publish. A cancelled task, a different county or a teleport cannot reuse the wrong terrain.

## Sustained driving

The [measurement summary](streaming.json) records the elapsed time inside `world.update` for each 600 m route in Chromium, paced at 60 updates per second with Jolt running. It excludes drawing, postprocessing and other frame work. These measurements do not establish browser FPS.

| Route | Median | 95th percentile | 99th percentile | Worst | Total time in world updates |
| --- | ---: | ---: | ---: | ---: | ---: |
| Town · parent | 4.4 ms | 8.2 ms | 13.2 ms | 69.5 ms | 18.45 s |
| Town · new | 4.3 ms | 8.1 ms | 15.2 ms | 156.7 ms | 16.86 s |
| Town · repeat | 4.2 ms | 7.9 ms | 14.3 ms | 106.8 ms | 16.04 s |
| High Pass · balanced | 7.1 ms | 9.0 ms | 13.8 ms | 59.2 ms | 13.80 s |
| High Pass · repeat | 7.1 ms | 9.6 ms | 14.1 ms | 132.3 ms | 14.08 s |

Both town runs saved total update time. The slowest 1% of updates got worse, with the longest stalls occurring during tile construction. An occasional hitch is still possible. Compare totals only within the same route. The town driver targets 8.3 m/s and the High Pass driver targets 20 m/s.

All five drives finished with zero recoveries and no missing road or near terrain samples. The town queues emptied within the 300-update observation window. High Pass still had 133 tree jobs and work on the distant forest at the end of that window. A second run allowed up to 1,800 updates after stopping. All queues cleared after 812 updates, 7.25 seconds of wall time. The game can display a lighter tree representation while individual crown meshes are prepared.

## Reproducing the checks

Run `node tests/ridge-detail.mjs` for the 81 edge cases and `node tests/collision-heights.mjs` to compare warm and cold collision meshes. Run `node tests/upland-passes.mjs` for the height, slope, placement, mesh budget and revisit checks. `node tests/drive-starts.mjs` drives each starting road in both directions with Jolt. `node tests/vehicle-handling.mjs` measures the two slide directions. `node tests/tyre-spray.mjs` checks contact, grip surface, emission cadence, lifetime and recovery.

The county release includes the four bends. They are already baked, so starting the game requires no Blender or road generation step. To rebuild them from the parent map, use a separate workspace with the release selector initially pointing to `269e4d3dd6e0f087daaca5751985195c6e099e3d076385f783816d3592b26800`.

```sh
node tools/world/candidate-atlas.mjs init --workspace /tmp/pass-rebuild
node tools/world/bake-upland-passes.mjs --workspace /tmp/pass-rebuild
node tools/world/candidate-atlas.mjs validate --workspace /tmp/pass-rebuild
```

For a streaming run, use `PROFILE_SCENARIO=town` without the tree tier and start ID to reproduce the town settings. The following command runs the extended High Pass check.

```sh
PROFILE_SCENARIO=drive-start PROFILE_START_ID=high-pass PROFILE_SCENE_TIER=1 \
PROFILE_PHYSICS=1 PROFILE_DISTANCE=600 PROFILE_DRAIN_UPDATES=1800 PROFILE_PACE_HZ=60 \
PROFILE_OUTPUT=/tmp/high-pass-profile node tools/profile-county-streaming.cjs high-pass
```
