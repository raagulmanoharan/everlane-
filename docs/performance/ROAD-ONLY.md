# Driving the roads of Mere County

The route is the driver's choice. The connected network includes the main highway, rural lanes, town streets, gravel tracks, bridges and the access roads to the observatory and the pier. Paved service yards and turning areas remain available. Fields and hillsides are scenery.

![WebGPU chase-camera capture on Crescent Water](road-only/crescent.webp)

## Where the car can go

- The steel rails on exposed bends, bridge parapets, buildings and road cuts stay in place. The highway reuses the stone boundary system. On rural roads a low stone wall sits about 1.3 m past the edge of unprotected pavement and rises against uphill cuts. The visible wall and the Jolt collision surfaces use the same surveyed cross sections.
- Junction mouths, apron cuts, access lanes and landmark connectors have clearance. In town, existing streets and buildings form the edges. The historic River of Hills road retains its open gravel shoulders.
- Recovery is a safety net for an open verge or a car thrown over a barrier. The car's centre can pass up to 3.25 m beyond the edge wherever the verge is open. A valid adjoining road takes precedence. Leaving the network triggers the normal fade and returns the car to the last safe position, aligned with the road in the closest direction. Steering, tyre grip and damage remain active. A manual reset still repairs the car.

## What gets cheaper

The simulation still streams a 128 m square around the car. A 32-row bit mask identifies which four-metre terrain cells are needed by **any** road crossing that square. The mask expands each segment by eight metres for the shoulder, chassis and motion between steps. The road mesh retains its original elevations, banking and deck surfaces. A sparse patch reuses only valid shared height samples when the next patch moves into a bend. Complicated destination areas and civic spaces keep the complete ground mesh.

The same mask prevents distant rock queries from building whole forest tiles during a physics update. The renderer keeps distant terrain, trees and landmarks. It skips short-range grass, undergrowth and small surface details on tiles outside their viewing distance from every drivable approach. Looking across a valley still shows the other side.

### Opening workload

Node 24 and the game's Jolt vehicle, comparing `cbd8117` with the road-only build on the same county release. Each column sums one fresh car at each of the ten standard starts, in the same order. The [recorded results](road-only/workload.json) include individual starts and all four trips.

| Work across ten starts | Previous | Road-only | Reduction |
| --- | ---: | ---: | ---: |
| Triangles submitted to Jolt for the static mesh, including road and barrier faces | 28,436 | 15,372 | 45.9% |
| Terrain triangles within those meshes | 20,480 | 6,048 | 70.5% |
| World height queries during car and patch creation | 59,550 | 21,048 | 64.7% |
| Eligible ground-detail tiles in ten 9 × 9 windows | 810 | 687 | 15.2% |

The median terrain patch fell from 2,048 to 618 triangles. The median complete triangle mesh fell from 2,732 to 1,436. The tile count measures eligibility, including some tiles that would naturally have little grass. The mesh count excludes separate primitive colliders such as building boxes.

### Sustained driving

A control-driven run covers Crescent Water and The Narrows in both directions, including the approaches, junctions and bridge spans. The four trips total 48.50 km. Each finished with zero recoveries and zero airborne steps.

| Streamed collision data | Previous | Road-only |
| --- | ---: | ---: |
| Meshes submitted | 1,978 | 1,979 |
| Total triangles | 6,622,568 | 4,280,376 |
| Mean triangles per mesh | 3,348 | 2,163 |

The new drive submitted **35.4% fewer static collision triangles**. It rebuilt the mesh about as often. Slight changes in vehicle tracking and background preparation can change the mesh count between runs. The largest tracking error in the updated run was 0.65 m.

These numbers measure CPU and collision workload. Frame time also depends on shaders, foliage, weather, resolution and the GPU. The WebGPU captures used software rendering. The production coast launch reported 320 draw calls and 1.10 million triangles for the measured frame. The wooded Crescent Water capture above reported 560 draw calls and 3.28 million triangles across the frame. An Intel Mac frame rate remains unmeasured.

### Access checks

All 12 destinations passed in both directions using the selected county atlas. These 24 additional trips covered 65.68 km of approaches and internal roads. They include the highway crossing at Echo Underpass, the one location that kept its original highway address when the other eleven sites moved to regional roads. The tests also check both directions at all ten standard drive starts.

## Reproduce

Run from the project root after installing the dependencies with `npm ci`.

```sh
npm run test:road-only
npm run audit:road-only
npm run audit:road-only -- --drive
node tests/drive-starts.mjs
node tests/road-junction-safety.mjs
node tests/roadside-planner.mjs
COUNTY_ATLAS_ROOT="public$(node --input-type=module -e 'import {COUNTY_ASSET_ROOT} from "./src/county-release.js"; console.log(COUNTY_ASSET_ROOT)')" node tests/all-destination-driving.mjs
node tests/meridian-ascent.mjs
npm run build:game
```

For a baseline, copy only `tools/world/road-only-audit.mjs` into the same location in a clean checkout of `cbd8117` and run the two audit commands. The script counts triangles at the Jolt mesh constructor. The original 32 × 32 ground grid contributes 2,048 triangles per patch. The moving audit runs the existing steering and pedal tests directly.

The skid test starts on Pine Highway. The car starts sliding sideways at 13 m/s towards the wall. The car's centre crossed the asphalt edge by 0.45 m and stayed in play. A second check moves the car well beyond the wall, verifies that the game does no collision rebuild at the landing, then checks recovery on the original road. Another test compares a sparse patch transition with a fresh build at the new position.

On the open gravel verge at River of Hills the test gives the car a sideways velocity of 15 m/s and lets Jolt carry it across the shoulder. Recovery triggered at the first simulation step beyond the limit, 3.36 m from the asphalt. The car returned to the same road facing its original direction.
