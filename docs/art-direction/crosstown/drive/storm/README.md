# Rain on Alder Avenue

The three screenshots below are unedited WebGPU captures from the browser game. Each shows the sedan at 66.5 km/h on Old Crosstown Hill. The [ImageGen art study](concept.webp) is a separate reference.

[Measurements](measurements.json) · [Driver source and license](../../../../../public/assets/anonymous-driver/provenance.json) · [Earlier drive and crash](../crash/README.md)

## Through the driver's window

![A side view of the belted driver through rain on the window](driver.png)

This inspection camera sits outside the right door. The driver is Microsoft Rocketbox Male Adult 07, fitted to the sedan in Blender. The 1.60 MB model has 80 bones and 7,588 triangles. The hands grip the rim, the eyes blink, and the head turns into a bend and responds to braking. The first-person camera remains independent of head animation. At full lock the game limits wrist travel to keep the arms from crossing. The driver cannot regrip hand over hand yet.

## From the driver's seat

![The view over the wheel during a wiper sweep](cockpit.png)

The wiper blades and the clearing arcs on the sloped glass share a clock. Drops gather outside the wiped area. Water running down the pane bends the view by up to three pixels per axis. Dry windows skip the screen copy used for refraction.

## Chase camera

![The sedan on a wet, deserted avenue with the rear lamps reflected in the road](chase.png)

Press **C** to change cameras, **W** to accelerate, **B** to brake and **Space** for the handbrake. The game still uses Three.js WebGPU and Jolt. Tyre load, wheel inertia, steering response and the resistance of water on asphalt affect the car's motion.

## What changed on the test course

| Jolt test | Dry asphalt | Wet asphalt |
|---|---:|---:|
| Time to 80 km/h | 9.83 s | 9.95 s |
| Braking distance from 80 km/h | 26.13 m | 34.49 m |
| Braking time | 2.70 s | 3.15 s |

The right turn at 72 km/h reached 3.46° of sideslip under normal steering. With the handbrake it reached 16.90°, slid for 1.52 seconds and settled after countersteering. These tests use the game's solver on a level course. They have no real vehicle calibration.

## Rendering and stalls

| Rain checkpoint | Draw calls | Triangles submitted |
|---|---:|---:|
| Earlier chase | 626 | 1,775,056 |
| Revised chase | 617 | 1,819,652 |
| Earlier cockpit | 964 | 3,202,752 |
| Revised cockpit, mirrors opening | 876 | 2,768,753 |
| Revised cockpit, next frame | 794 | 2,524,762 |

After the first frame the balanced tier updates one due mirror at a time. The repeat cockpit frame drew 21% fewer triangles than the earlier cockpit checkpoint. The chase frame drew 2.5% more triangles. The two revised cockpit frames had identical PNG hashes with motion frozen. This checks still-frame stability only. A separate test moved the shadow target in 600 small steps and checked for whole-texel placement and a stable solar direction.

Both captures use step 436 on the same rainy route. Speed changed from 66.15 to 66.52 km/h, the seated view changed and the revised capture advances the wipers between draws. Worker scheduling can change the number of detailed trees. The images were captured before the final road lookup optimization. Rendering used Chromium software WebGPU. These counts cannot establish hardware FPS.

A separate continuous Jolt run switched cameras along the 1,000 m route. It reached the finish tolerance at 996.2 m with zero recoveries, all 63 road probes on detailed pavement, and no missing trees across 7,459 observations of 124 roadside trees. Some observations used the matching distant canopy. The WebGPU grass fixture separately measured zero tall plant pixels above the sill inside the car in four poses for each of two shaders, and full restoration on exit.

| Time inside the scenery update | Median | 95th percentile | 99th percentile | Worst | Over 50 ms |
|---|---:|---:|---:|---:|---:|
| Before caching nearby road segments | 5.3 ms | 9.1 ms | 17.7 ms | 114.3 ms | 9 |
| Final branch | 5.1 ms | 7.8 ms | 15.5 ms | 120.1 ms | 7 |

Both runs had 3,744 updates and no concurrent screenshot rendering. The profiler measures CPU work inside `World.update` with real assets and workers. It omits GPU rendering and the time spent in physics. Rare long stalls remain. Host load affects these timings.

## Reproduce locally

Run from the repository root with Chromium and WebGPU available.

```sh
node tools/evaluate-view.cjs storm --rain --review --steady
node tools/check-plant-clearance.cjs
node tests/crosstown.mjs
node tests/vehicle-handling.mjs
node tests/occupant-posture.mjs
node tests/mobile-weather.mjs
PROFILE_SCENARIO=drive-start PROFILE_START_ID=crosstown PROFILE_DISTANCE=1000 \
PROFILE_PHYSICS=1 PROFILE_PACE_HZ=60 PROFILE_SCENE_TIER=1 \
PROFILE_DRAIN_UPDATES=4000 PROFILE_PHASE_TIMINGS=1 PROFILE_FRAME_PRESSURE_MS=0 \
node tools/profile-county-streaming.cjs storm
```
