# Greywater · Windward

[Chapter 15 · ART12](../../../elsewhere-narrative/progress/remaining.md#art12--ground-the-roadside-and-sedan-in-the-same-weather) · [Review notes](blind.md) · [Matched frames and counters](comparison.json) · [Checks](checks.json)

The visual target is an old county sedan under a wet sky. The seal around the boot lid should sit in shadow, its pressed steel should catch a broad highlight, and the rear window should pick up a much sharper reflection from the same sky and trees. Open stretches of the coast should show the effect of years of weather on the exposed trees. The [generated art study](study.png) set that target before implementation. All the comparison images below are from the running game.

## What changed

* The existing EZ Tree worker grows five pine forms. The leader leans in a common wind direction with a separate bend and twist for each tree. Its rings turn with the trunk before the secondary branches grow. The exposed sides develop shorter limbs and the lowest suppressed branches become broken stubs. Sheltered groups keep overlapping, downward-growing sprays. The native meshes keep their original roots, heights, species and streaming IDs.
* The two native detail levels share a skeleton, bark repeat length and bark offset. A broader pattern of fissures and lichen breaks up the fine bark scan at driving distances. The planted street trees and the authored grove keep their original growth settings.
* The reserve keeps the existing four views for each of two examples per species and age. Each instance varies in inclination, crown width and the height of the lower crown. Both seasonal masks and colour use the same coordinates. The signed lean travels in the unused fraction of the existing distance tier. This saves a vertex attribute and avoids another texture.
* The original car body, glass and lenses keep their meshes. Panel normals follow the boot shoulder, centre pressing, rolled edge and return. The wet top of the bumper picks up sky light. The rear window has its own curvature near the pillars, heater tracks and a darker seal. The lamp lens pattern has separated reflector cups. The single ground shadow concentrates more of the darkening near the simulated tyre contacts.
* The rendering changes use the existing car-height cubemap, atlas, materials and shadow pass. The sampling and extra material arithmetic still have a cost. Vehicle physics, camera trajectory, weather, roads, narrative logic and saves are unchanged.

## Clearance and detail

The [new survey](../../../../tests/windward-trees.mjs) includes 232 Greywater roadside trees and another 218 trees in the same occupied tiles. Of these 450 trees, 228 have native geometry. The other 222 use the forest atlas. Both native detail levels contributed to the 838,940 vertex checks within 3.6 m of root height. The minimum clearance estimate was 0.683 m at `near-grove:-953:-1347:7`. The test uses a conservative distance bound and samples road clearance directly for vertices within a metre of the limit. This is a static geometry test. It does not simulate every wind displacement, projected card or possible camera angle.

The 182 pines with native geometry used 126 bark offsets and 29 different signed leans rounded to one percent of tree height. Suppressed branches reduced the count of needle sprays from 368,019 to 330,882 for the full meshes and from 122,673 to 110,294 at distance. These totals compare against the unpruned EZ Tree counts for the same roots. They are separate from the visible scene measurements.

The Touring Jolt simulations each travelled 1,002 m. The forward run finished in 74.03 simulated seconds and the reverse run in 74.15. Both finished with all four wheels touching the road, zero recoveries and zero emergency collision builds. The maximum path error in either direction was 0.128 m.

## Matched views and workload

Both runs used the same survey code, evergreen seed, camera controls, 960 × 540 viewport, rain, quality tier and Chromium 156 software WebGPU adapter. The earlier source is ee9e00e and the new game is 27f3e2f. Each row is a sampled frame, with all rendering passes included. Memory is the renderer’s recorded allocation at that view. Streaming can change residency between runs.

| View | Earlier | New | Triangles | Draws | Memory (MiB) |
|---|---|---|---:|---:|---:|
| Rock cut | [Before](before-89-1-2.jpg) | [After](after-89-1-2.jpg) | 762,965 → 742,648 | 339 → 338 | 405.83 → 402.76 |
| Upper bend | [Before](before-89-1-35.jpg) | [After](after-89-1-35.jpg) | 1,529,253 → 1,481,950 | 601 → 601 | 560.43 → 548.65 |
| Approach | [Before](before-88-2-1.jpg) | [After](after-88-2-1.jpg) | 2,192,083 → 2,131,663 | 604 → 605 | 645.13 → 646.24 |
| Exterior total | | | **4,484,301 → 4,356,261** | **1,544 → 1,544** | |

The three exterior frames submitted 2.86% fewer triangles. The main scene fell from 2,802,834 to 2,716,994 triangles (3.06%). Its EZ Tree multi-draw submissions fell from 1,153,910 to 1,102,756 (4.43%). The difference includes visibility and streaming. It does not predict an FPS improvement. Hardware frame times and sustained driving still need measurement on the target devices.

The fourth pair, the cockpit [before](before-89-1-3.jpg) and [after](after-89-1-3.jpg), is for visual review only. The [angle difference](cockpit-pose.json) was 0.01127° against a 0.01° limit. The default four-view comparison correctly rejected it. Only the exterior subset passed the original tolerances.

The [normal build](checks.json) added 984 bytes of gzipped desktop code, from 1,076,302 to 1,077,286 bytes. Across all JavaScript chunks the difference was 1,582 bytes. The instrumented browser saw 99,544,724 → 99,546,277 cold bytes and 164.0 → 175.3 s to the first paused snapshot. These single samples ran under software emulation with concurrent work, so a startup change on hardware is unresolved. The test harness and all of these images remain outside the game.

## Preview verification

A clean Chromium session opened the West Reach branch alias with the Greywater rain parameters and received HTTP 200. It entered Free Drive, loaded all eight packed county files and reached 3.95 km/h after pressing W. The six reflection faces completed. There were no HTTP error responses or uncaught page errors during this short check. The [spawn](spawn.jpg) and [moving](driving.jpg) images show normal startup without relocation or QA switches. The [preview log](preview.json) has the actual deployment ID. The two kilometre-scale drives above were separate physics simulations.

## How to reproduce

Run `node tests/windward-trees.mjs` and `node tests/greywater-driving.mjs`. For the two browser surveys, use the same revision of [the capture tool](../../../../tools/greywater-review.mjs) in both checkouts. Run `node tools/greywater-review.mjs artifacts/greywater --workload` in each checkout. Then run `node tools/greywater-compare.mjs BEFORE AFTER OUTPUT BASE_REV NEW_REV` with the two capture directories, an output directory and the two revisions. Pass `--exteriors-only` to compare only the three chase views as reported here. The original four-view check remains the default. Run `node docs/performance/greywater/windward/contact.mjs` to reproduce the sightline check.

The comparison checks the camera, car, weather, quality tier, resolution, loader errors, all-pass counter sums and the presence of a freshly rendered bloom pass. The test reads the brightness of the reflection camera’s six faces in the instrumented build only. The extra frame wait and six face readbacks never execute in the shipped game.

## Why leave the chase camera alone?

All three final reviewers preferred the new sedan, but the contact with the road remained hard to see. The [sightline check](contact.mjs) loads the original GLB, uses the existing Touring Jolt simulation with the brakes held for three seconds, then runs the real camera on a level test surface. It casts five rays across the bottom of each rear wheel towards the body. The distance column projects the roof silhouette onto the road ahead, measured from the car origin. It estimates how much road the roof hides directly ahead.

| Camera pitch input | Height above road | Contact samples hidden by body | Road hidden by roof |
|---|---:|---:|---:|
| 0 | 2.04 m | 10/10 | 13.8 m |
| 0.025, normal chase | 1.94 m | 10/10 | 16.1 m |
| 0.045 | 1.86 m | 10/10 | 18.5 m |
| 0.0825 | 1.71 m | 10/10 | 26.3 m |
| 0.12 | 1.56 m | 10/10 | 45.9 m |

A lower viewpoint costs forward visibility even before considering a crest. The production camera settings remain intact. The next trial should check the rear valance profile, visible tread, local shading below the bumper and contact reflections from an oblique view. The physical wheel centres must remain aligned with the suspension. The ray test covers contact points only, with a stationary suspension on level ground. It says nothing about the visibility of the rest of the tyre while cornering.
