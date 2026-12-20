# Greywater · After the squall

West Reach · [Chapter 15](../../../elsewhere-narrative/progress/remaining.md#art12--ground-the-roadside-and-sedan-in-the-same-weather) · [Blind review log](blind.md) · [Draw breakdown](comparison.json) · [Checks](checks.json)

The grey weather, old ivory car and quiet road stay. The comparison target was the way [Strada](https://stradagame.com/) ties a vehicle, foliage, broken sunlight and wet road to the same place. The [earlier source review](../passage/README.md) covers the public renderer, light rig, vegetation and reflection code at 49c6e86. This revision uses Elsewhere’s forest atlas, fern texture, road data, weather, sky and car. The [art study](art-study.png) was generated before this work. The table contains only captures of the running game.

| Station | Previous renderer | ee9e00e |
|---|---|---|
| Rock cut | [Before](before-89-1-2.jpg) | [After](after-89-1-2.jpg) |
| Upper bend | [Before](before-89-1-35.jpg) | [After](after-89-1-35.jpg) |
| Approach | [Before](before-88-2-1.jpg) | [After](after-88-2-1.jpg) |
| Cockpit | [Before](before-89-1-3.jpg) | [After](after-89-1-3.jpg) |

Thirteen independent AI reviewers examined game stills in fresh sessions. In the final round all three exterior views beat the previous renderer. The cockpit tied. Readers liked broken red reflections, the fading mountain silhouettes and the way clouds reflect in the glass on the bend. Vegetation bases, changing glass response on open roads and broad puddle shapes still need work. The reference frame scored higher in every final comparison.

## West Reach preview

[Prior launch](previous-spawn.jpg) · [Third revision](third-launch.jpg) · [Release launch](spawn.jpg) · [Browser check](preview.json)

The test opened the same West Reach alias in a fresh browser with the Greywater route, rain, Free Drive and the chase camera. The deployment at ee9e00e returned HTTP 200 and loaded eight packed county resources. There were no recorded request or page errors. Pressing W moved the car from rest with no relocation or test controls. The live test establishes startup and input. The kilometre-long runs below used the simulation driver separately. [The previous preview check](third-preview.json) covers 9a4c651.

## Measured work at ee9e00e

| View | Draw calls | Triangles | Triangle change |
|---|---:|---:|---:|
| Rock cut | 308 → 294 | 717,966 → 637,294 | -11.2% |
| Upper bend | 633 → 601 | 1,730,629 → 1,520,112 | -12.2% |
| Approach | 410 → 403 | 1,119,123 → 1,039,055 | -7.2% |
| Cockpit | 391 → 387 | 1,087,746 → 1,035,016 | -4.8% |
| Four frames | 1,742 → 1,685 | 4,655,464 → 4,231,477 | -9.1% |

The main camera accounted for 3,809,579 → 3,495,248 triangles (-8.3%). The highest Three.js memory estimate among the four samples was 678,708,818 → 677,980,420 bytes. This is a snapshot of tracked rendering resources. It excludes browser overhead and does not measure the device’s total VRAM use. None of the four views added a render target.

The four captures use the same balanced tier and 1.0 render scale. The largest camera displacement was 0.0 mm, and the largest rotation difference was 0.0000°. The scan-line test for the sea found a peak optical residual of 0.000748 against a 0.003 threshold at the cut.

Compressed desktop JavaScript grew from 1,073,673 to 1,076,302 bytes (+2,629). The two cold browser runs transferred 109,896,554 and 99,544,586 bytes. Elapsed time on the shared software renderer was 97.03 s and 109.86 s. Concurrent tests varied between runs. These timings do not establish a change in startup speed.

The amount of grass detail resident at capture time varied. For example, the two last trials at the rock cut differed by 12,189 individual blade triangles. The same two builds had identical draw counts there. No geometry reduction is attributed to the lamp, paint filter or collision upload. The fourth trial submitted 4,257,022 triangles across all four views.

## Test coverage

- The fourth iteration passed 73 focused checks. The release candidate passed 21 focused checks, 17 narrative checks and 12 exploration checks. [The test manifest](checks.json) includes both Touring Jolt runs, the verge surveys and the intermediate draw counts.
- Both directions of the 1,002.19 m route completed without recovery. The car finished both runs on all four tyres. The simulated driver targeted 14 m/s. This checks steering, clearance and vehicle contact independently of the renderer.
- The targeted story survey covered 14 tiles and 19,463 plants. No plant crossed a road in the wind test. The test also checked 2,288 taller accents, with no conflicts remaining after fitting.
- The wider Free Drive corridor covered 201 tiles and 291,084 plants. No plant crossed a road in the wind test. The test also checked 32,980 taller accents, with no conflicts remaining after fitting.
- The county road-class sample covered 439 tiles and 534,720 plants. No plant crossed a road in the wind test. The test also checked 58,205 taller accents, with no conflicts remaining after fitting.
- In an isolated 760-frame test of 630 tree roots, 45,072 of 510,838 possible representations were skipped without hiding a still-visible one. Time to evaluate the edge set was 0.0056 ms median and 0.0181 ms at p95. This measures one CPU loop only.


## Changes and constraints

- The Greywater planting pass added 71 lower canopies on sheltered benches. They join the four-view reserve and yield to existing tree sites. A separate seed preserves the old stone and tree placement sequence. Around 431 fern sites, the renderer now places 1,228 smaller bracken crowns and 572 pieces of loose shale. The new crowns reuse the understory texture and cost 40 triangles each. Two low shrub forms reuse the existing EZ Tree views and run in shared instanced batches. All decoration stays out of the physics cache.
- The county grass lattice has more irregular spacing. Narrow verges grow lower so the pavement fit can spread the clump without widening its exclusion envelope. Damp bark and the foot of each native trunk now pick up more fill, taper into sloping terrain and shade the ground around the coastal bank. Slope and scanned rock height influence the mix of exposed rock and soil.
- The road shader reuses the existing drainage and wear fields to vary roughness, including at distances where the fine scan has averaged away. It softens the boundary between asphalt and standing water. The sky, water and car use the same cloud opening. The exterior lacquer and rear glass curve the local reflection independently. Deposits streak down the back of the car. Rear reflector cups and the underbody contact shadow changed. The camera, controls, Jolt integration, audio, navigation and story triggers are unchanged.
- Grass patch detail now follows a conservative horizontal bound of the actual roots. The wind-expanded sphere still protects view culling. Native tree requests and atlas handoff retain the five-metre margin. Only roots near its edges need a new draw decision between staggered updates. Existing meshes remain resident. No new scene pass or runtime texture download was introduced.

## How to reproduce

Run `node tools/greywater-review.mjs artifacts/greywater --workload` from the repository root using the same Chromium, adapter and viewport on each revision. It runs an in-memory production build with test-only controls and records camera, weather, memory, draw counts and captured images. File names encode road part and sample index. The fixed poses use the centre line. Launching normally puts the player in a lane.

The previous reference was captured at renderer f142659. Release 393f664 then changed transport only, with byte-for-byte decoding checks. [County delivery](../passage/README.md#county-delivery) accounts for the prior transfer savings. Comparing their cold byte totals with these frames would count that earlier improvement twice.

The four frames come from Chromium WebGPU on SwiftShader at 960 × 540. They include the passes scheduled in each settled frame. Shadow, mirror and other periodic work varies with timing. A frame’s triangle and draw counts show submitted workload. They cannot establish GPU time, FPS or 1% lows. The blind review used stills only. Check repeated routes at full speed, reversing, turning, orbiting and driving in both modes on a physical GPU before closing ART12.

## The light behind the car

Readers saw two red marks disconnected from the rear bumper. At a low angle the reflected lens really does appear well behind the car, but the wet ground near it should also pick up direct light. The old light pool only simulated that second effect at night. The new version reuses two vacant positions in the twelve-light pool and responds to wetness, snow, rear bulb damage, driving light level and braking. Local signs still have priority. The bulbs sit just outside their lens faces. No new shadow or reflection pass runs. Two active lights can cost more shading time than idle slots even at the same draw count.

The four-sample filter follows the reflected direction in the existing 96-pixel cube faces. It reads across edges and gives the paint a broader highlight than the glass. It adds three texture samples on the body material. The glass still uses one lookup. The [third trial](third-bend.jpg) and [fourth trial](fourth-bend.jpg) show where the feedback came from.

## Collision streaming

The previous mesh upload created or retrieved a JavaScript wrapper for each vertex and triangle and called the WASM setters for each field. The [replacement](../../../../src/jolt-mesh-upload.js) checks the loaded Jolt memory layout through the public bindings, copies contiguous XYZ points and writes triples and contact tags in slices. It falls back to the field setters on another layout. The change preserves the shape builder, mesh sanitisation, staged publication, contact materials, suspension and handling rules. Tests read every coordinate, index, Jolt material and contact tag back through the bindings. They cover an unsupported layout, absent tags, staging and cancellation.

Run `node tools/benchmark-jolt-upload.mjs` on the same Node version to compare the two paths in alternating order over 31 warmed pairs. For 2,048 triangles the median per upload went from 0.272 ms to 0.013 ms. For 8,192 triangles it went from 1.410 ms to 0.055 ms. The comparison reuses sized lists and averages several uploads per timing sample. Mesh sanitisation, Jolt shape creation, driving, draw submission and rendering are excluded. The figures describe this part of the work only.

A braking regression failed during the first run. With the original fixture, full throttle for 50 s with no steering occasionally carried the car beyond the asphalt before braking. Two of five trials with the prior uploader and one of five with the new uploader still had forward speed after 6 s. In all three the car began braking more than 11 m from the centre of a road with an 8.1 m half-width. The fixture now uses the same wide paved pad as the steering test, asserts four asphalt contacts at brake application and retains the exact 6 s stop check. Both uploaders passed. There is still lateral drift in those extended hands-off runs. Separately the lamp-position assertion was updated to the revised location and rerun. The original mixed-surface observations remain in [the test log](checks.json).

The shared four-core machine was also drawing WebGPU frames in software during the simulated drives. The longest collision updates in the two final runs took 24.84 ms and 25.89 ms, exceeding a 16.67 ms frame budget even without an emergency build. Check publication, scheduling and end-to-end frame time on hardware. The faster copy alone does not settle the frame drop question.
