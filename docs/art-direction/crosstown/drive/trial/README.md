# A vehicle trial on Old Crosstown Hill

Keep the playable browser build while testing **Unreal Engine 5 and Epic’s City Sample** for a desktop version. The priority is a convincing view from the seat, predictable cornering, crash damage and responsive sound in the same vehicle. A switch to Unity for the free BoneCracker car would still leave us looking for an interior.

[Download the 1 km FBX](https://raw.githubusercontent.com/raagulmanoharan/everlane-/0cb26b0a40aa3bc2214bfe04c2958b121580da76/docs/art-direction/crosstown/drive/trial/SM_Crosstown.fbx) · [Blender verification](course.json) · [Browser driving tests](../crash/README.md)

## What the alternatives actually provide

| Candidate | Evidence | Decision |
| --- | --- | --- |
| [Epic City Sample Vehicles](https://www.fab.com/listings/2909157b-ddfa-4cef-a925-69dc2467021f) | Free, Unreal-only pack with 13 drivable vehicles. [Epic’s full City Sample](https://dev.epicgames.com/documentation/en-us/unreal-engine/city-sample-project-unreal-engine-demonstration) documents Chaos suspension and wheel settings, permanent deformation through Control Rig, recorded acceleration and deceleration through MotoSynth, and MetaSounds for idle, drifting and rev limits. | First desktop trial. Check the rig, audio and cockpit on the individual vehicle. The separate pack listing does not guarantee all systems from the full project or a finished first-person camera. [Pixel Streaming](https://dev.epicgames.com/documentation/en-us/unreal-engine/pixel-streaming-in-unreal-engine) requires a running Unreal host for browser play. |
| [Realistic Car Controller Free](https://assetstore.unity.com/packages/tools/physics/realistic-car-controller-free-363992) | In the [Unity Web demo](https://www.bonecrackergames.com/demos/RCCL/Web/index.html) the prototype reached 41 km/h. Cycling C showed the hood, exterior and a remote view. No dashboard or hands were visible. [The publisher](https://www.bonecrackergames.com/guides/realistic-car-controller-free/Documentation/14_LiteVsPro.html) allows shipping, lists one prototype and restricts tuning in the Inspector. | Good no-cost Unity driving test. The [camera system](https://www.bonecrackergames.com/guides/realistic-car-controller-free/Documentation/06_CameraSystem.html) supports a driver mount. The demonstrated car falls short of the interior goal. This is the earlier Pro line. |
| [RCCP 2](https://www.bonecrackergames.com/realistic-car-controller-pro-2/) | Paid Unity asset. [Chase and seated camera reference](https://www.bonecrackergames.com/demos/RCCP2/New12/Documentation/HTML/07_cameras.html). [Web builds](https://www.bonecrackergames.com/demos/RCCP2/New12/Documentation/HTML/21_performance_and_platforms.html) do deformation preparation on the main thread. | The public demo did not finish preparing the scene during the software-rendered check. No code, vehicle, audio or scene was taken from it. |
| [Godot Easy Vehicle Physics](https://godotengine.org/asset-library/asset/2558) | MIT raycast controller with four examples. [Godot Advanced Vehicle](https://github.com/Dechode/Godot-Advanced-Vehicle) also offers a drivetrain and a CC0 engine sample. | I found no verified ready-to-drive example combining this level of cockpit, recorded audio and damage. |
| [Vehicle Physics Pro Community](https://vehiclephysics.com/about/licensing/) | The publisher describes the free tier as single-vehicle and desktop only. | Poor fit for sharing a browser link. |

## The browser kit I tested

[ADA’s vehicle packages](https://github.com/Andersonfrfilho/adatechnology-game-kit/tree/main/packages/game-vehicles-three) come closest to a ready-made Three.js car. The shots below are from an isolated browser test with Three.js r187 and WebGPU. They show the kit’s geometry in a neutral studio. These are separate from the game and Epic’s vehicles.

| Stock midsize sedan | Left-front post impact at 64.8 km/h |
| --- | --- |
| ![Browser kit intact](sedan.png) | ![Browser kit damage](damage.png) |

The stock crash function took an 18 m/s contact, 1,400 kg test mass and 39 cm wide fixed obstacle. It reported six detached parts including the hood, left-front tyre and front bumper. It reduced engine health to zero. This isolated call tests the damage response. It does not simulate a loose panel falling onto the road.

| Kit build | Vehicle draws | Triangles | Driver eye | Live damage context |
| --- | ---: | ---: | --- | --- |
| Full | 362 | 214,109 | Yes | Yes |
| [Lite](lite.png) | 6 | 21,106 | No | No |

The library reported these geometry counts before shadow passes. The high detail model took 1.09 s to construct and its damage call took 139 ms on this machine. These are single measurements from a software rendering test. The recorded sample files are absent from the SDK. Its included synthesis works and the semi-simulation reached 61 km/h in a separate acceleration and turn test. The package declares Three.js ^0.160.0, so the r187 check needed a bundler alias.

Versions tested were game-vehicles 0.14.6, game-vehicles-three 0.20.1, game-vehicles-fleet 17.0.1 and game-vehicles-driving 0.4.11. [Data from the render](sedan.json) · [MIT notice](kit-LICENSE.txt)

## Testing Epic’s vehicle on our road

This FBX is a static physics course. It contains a four-lane, 15.4 m wide roadway with the surveyed camber, hill, bend and 192 roadside collider shapes. Each end extends 8 m beyond the measured kilometre. There are no vehicle assets, side streets, buildings or tree crowns. Blender 4.3 re-imported the mesh and ray-tested all four lanes every five metres against the browser atlas. All 796 probes hit, with a maximum height error of 1.38 mm. The Unreal Editor and Epic assets were unavailable here, so the following engine steps remain unverified.

1. Use an empty test level in [Epic’s free City Sample project](https://www.fab.com/listings/4898e707-7855-404b-af0e-a505ee690e68). Import `SM_Crosstown.fbx` as one static mesh. Keep the FBX units, confirm the road is 1,540 cm wide, disable automatic convex collision and set **Collision Complexity** to **Use Complex Collision As Simple** on the static road. Keep it stationary. A single convex hull would bridge the hill and close off the bend.
2. Place the mesh at the origin in a level without a competing floor. The pivot is the start of the first lane next to the centre line. Drop in a drivable vehicle Blueprint from Epic’s project, such as `BP_vehCar_vehicle02_Sandbox`. Start over the pivot facing along the long section of road. Use the supplied vehicle, camera, controls and audio. Check that the Blueprint is possessed and the tyres contact the road.
3. Compare the seated view and rear tracking on the crest, steering recovery through the downhill bend, a glancing wall scrape, and a front-corner strike at about 65 km/h. Verify that the camera clears the body, the steering wheel and dashboard are legible, and the hit changes the struck side. Measure frame times during the first impact on target hardware.
4. Only commit to a wider port once the vehicle passes those checks and there is a practical delivery path. Keep Epic content inside an appropriately licensed Unreal project.

To regenerate the test mesh from this branch, run `node tools/vehicles/crosstown.mjs` with Blender available. The exporter writes to `artifacts/vehicles`.
