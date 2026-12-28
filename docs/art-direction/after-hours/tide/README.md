# The harbour at dusk

Open Drive · Mere County · game bundle `game-CWJbHXOB.js` · baseline `a09ac61`

[ImageGen reference](reference.png) · [Measured captures and tests](checks.json)

The study came first. The targets were a broken shore below the bend, a wet rock ledge below the lighthouse and a narrow sun path that breaks up on the water. All photographs below are frames from the game before the teaser grade. The pairs use matched cameras, with 1440 × 608 baseline captures and 1280 × 540 revised captures. Waves, the ferry and the wipers move independently.

| Before | After |
| --- | --- |
| ![Before, in game. Round edge of the bay](tide-then.jpg) | ![After, in game. Irregular bank below the road](tide-now.jpg) |
| ![Before, in game. Lantern Wharf in the mist](tide-bank-then.jpg) | ![After, in game. The tower breaks across the surface](tide-bank-now.jpg) |

[The signal · Teasers and editable Blender scenes](film/README.md)

## At water level

The first correction changed the bed but left a circular piece of water over the descending highway. An elevated camera exposed it. The harbour and reservoir meshes now end on the same radial survey used by the terrain and recovery queries. A second check found the western bank too close to the ferry at the end of its turn. The revised profile leaves a channel behind the lantern. The full hull route passed again. The rock shelf shares the existing instanced quay batch.

Three differently oriented scales of wind waves follow a five-wave base. The packed map carries slopes, crest height and gust strength. Distance filtering transfers missing ripple energy into broader highlights. Depth changes the scatter and response to wind. All water uses the existing sky cache and a single 128-square RGBA ripple map, 87,380 bytes with mips. The material adds no camera pass. Each of the two site water meshes uses 2,480 triangles. An analytic reflection of the nearest tower breaks up with the wave normals. This approximation omits other local scenery, boats and moving cars. Water height for the vehicle remains fixed.

## From the car

| In game · loose surface | In game · wet glass |
| --- | --- |
| ![Car climbing out of the cut](clay.jpg) | ![Wipers in the pass](rain.jpg) |
| ![Orchard Picture Field](cinema.jpg) | ![Departure Court](court.jpg) |

The two phases of the stochastic texture sampler share gradients between colour, surface relief and roughness. The road sampler rotates cracks and brings the normals back into the road frame. Rock projections match the distant hills. Local coordinates keep runoff streaks on the moving observatory shutter. Deliberate courses of bricks and road paint keep their alignment.

The real-time grade preserves deep blacks and cloud detail while separating foreground from haze. The fringes are subpixel and fall away at the centre. Fine grain changes at 24 Hz. The sun, lamps and rotating beacon share a depth and brightness check before the lens draws a glint. Dust on the lens uses the existing highlight buffer. Airborne motes stay in the local light pool. The driving UI is composed separately.

## Evidence and limits

35 Node checks passed, including the driving cameras, 36 site and seed combinations, 22 approach mouths, the harbour Jolt drive, road surfaces, terrain seams, material ownership and post-processing. A legacy relief test now exercises the current scene-local height fog API. A separate Chromium pixel test ran each light unobstructed, behind a bright panel, dimmed, switched off and out of frame. Blocked and dim contributions measured zero in WebGL2 and WebGPU.

The [capture record](checks.json) includes draw calls, frame counts and elapsed sampling costs. The 55-frame cabin take and 47-frame exterior take used the running simulation. The mud take used a rising camera and 70 frames. These are staged camera moves sampled with a fixed clock. Linux software rendering, GPU readback, JPEG encoding and other jobs share the capture host. Hardware frame pacing, MacBook Pro and physical phone review remain open.

### Packaged preview

The personal preview served the checked bundle from `tide.html`. Automated Chromium input started Drive from the home screen, reached the [third-person view](launch.jpg), opened the map with 19 public places, selected Blue Hour, loaded the local relief and returned to driving. No page exception was recorded. The run shared a four-core host with film rendering. Elapsed time to the home screen was 319 seconds and starting Drive took another 22 seconds. These times include software shader compilation and concurrent capture.
