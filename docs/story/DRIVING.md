# V6 driving and passenger regression checks

[Story brief](../elsewhere-narrative/STORY_MODE_V6.md) · [Plan](IMPLEMENTATION_PLAN.md) · [QA report](QA_REPORT.md)

Checked on the integration working tree based on `c5b5f3e`, using Node 24.22.3 on Linux. The production Touring tune, sedan and vehicle configuration, Jolt implementation, physics host and driving cameras matched that base. Driving audio now has a separate master output multiplier for the V6 ending fade. It defaults to unity and preserves the player's volume setting. The browser tests and route runs are tracked separately.

## Phase 5 · Safe automatic arrival

The player's normal lane is the left lane. The [approach controller](../../src/narrative/pull-in.js) uses remaining distance along that road, speed and lateral position. It supplies analogue inputs through the existing Jolt integration. It never writes a vehicle transform. It checks grade separation, travel direction, contact, braking room, camera, impact and recovery. A sharp turn, too little room or a missed pass leaves the driver in control. A previously held keyboard accelerator can continue on release of the shot. Lifting during the cut cancels it.

The [browser driver](../../tests/story-v6-driver.js) no longer reads a passenger stop for pickup braking. It stays in lane or maintains a wide pass in the missed case. It still selects a voluntary drop-off. [Early integrated run](evidence/p5auto.json) measured 49.8 and 50.7 km/h at the two arrivals, both with zero driver brake. The [full-throttle rehearsal](../../tests/story-v6-pull-in.mjs) checks safe lateral position, rider projection and control return. Tests include a collision and recovery during arrival.

## Driving

| Check | Measured result |
|---|---|
| Touring acceleration | 0–50 km/h in 4.08 s. Straight run reached 33.92 m/s. |
| Service brake at 80 km/h | Dry 25.12 m in 2.48 s. Wet 34.84 m in 3.55 s. |
| Matched 72 km/h entry, positive steering input | Peak slip 4.45° on a normal turn and 26.83° with the handbrake. Both left and right recovery checks passed. |
| Suspension and contact | The ramp produced 0.83 s of flight. The car regained four contacts. Wheel centres aligned with the sedan on flat and inclined test pads. |
| Passenger load, wet level pad | After 156 parked steps at 60 Hz, body height dropped 9.05 mm for 71 kg and 9.68 mm for 76 kg. All wheels remained grounded. Both releases returned to within 1 mm of the empty height. |
| Controls and collisions | Passed reverse, braking without reversing, handbrake and clutch, analogue input, disconnect, staged collider disposal, damage, tyre contact and the existing 1.2 km procedural drive. |
| Camera and cabin | Passed follow damping, transitions, driver poses, mirror fit, display invalidation, engine vibration, ignition and wipers. Maximum key-grip error was 1.55 mm rounded up. |
| Weather and budgets | Passed glazing copy lifetime, runoff, dry glass, rain, snow representation, phone texture and county transfer checks, pixel limits and budget adaptation. |

The handling course measured 0.217–0.360 ms for the 95th percentile of Jolt input and step time across 14 cases. It omits terrain streaming, rendering and audio. This is a CPU measurement for the unchanged driving system. It cannot establish a change in FPS.

## Clearance with scenery loaded

A rendered full-route attempt stopped 1.49 m from Ebb's intended parking position and remained there for 30 seconds. Greyhaven lot 6662 appeared as the road streamed in. Its centre was 13.86 m from the pickup mark, inside the 22.37 m conservative building clearance radius. The same stop passed before the lot arrived. No nearby tree contributed to this failure. The V6 survey excludes Ebb, Tideline and Long Shore. Greyhaven Bluff and Harbour Outlook also failed all nine original approaches once their lots loaded, and were moved along the same roads.

The [regression check](../../tests/story-v6-turnout-clearance.mjs) first reproduces Ebb's failure on the older survey. It then checks every V6 pickup with the actual county tree and building placement data in the nearby chunk records. It tests 2.25 m and 3.37 m left of centre and the authored bay stop, each 1.1 m ahead, aligned and 0.8 m behind. All 513 door paths passed at 52 photographer and five Stranger stops. Peak Node RSS was 540 MiB. This checks nearby obstacle metadata and the production swept door test. Rendered visibility, extra garden planting and live driving still need separate checks.

| Pickup | Final road and station | Passed |
|---|---|---|
| Afterglow | `greywater-coast/part-77-1` 38 | 9/9 |
| Greyhaven Bluff | `greywater-coast/part-74-1` 33 | 9/9 |
| Harbour Outlook | `greywater-coast/part-70-1` 21 | 9/9 |
| Upland Cut | `belt--24-3/part-9-2` 205 | 9/9 |
| Pine Shoulder | `belt--24-3/part-11-2` 34 | 9/9 |
| High Brow | `belt--24-3/part-15-2` 34 | 9/9 |
| Ridge Wood | `belt--24-4/part-2-2` 34 | 9/9 |
| Last Cut | `belt--24-4/part-7-2` 90 | 9/9 |

## Riders and sound

The passenger checks load the actual mobile and desktop GLBs and a surveyed stop at Afterglow or Upland Cut. The photographer uses `photographer.glb` and the Stranger reuses the green-jacketed `hitchhiker.glb`. Both are existing [Blender adaptations](../elsewhere-narrative/progress/characters.md) covered by the [Microsoft MIT licence](../../public/assets/narrative/people/LICENSE.txt).

| Rider | Desktop bytes | Phone bytes | Desktop triangles, far / middle / near | Actor draws, far / middle / near |
|---|---:|---:|---|---|
| Photographer | 1,842,532 | 1,336,008 | 1,593 / 7,398 / 18,450 | 2 / 4 / 7 |
| Stranger | 1,280,128 | 911,928 | 1,585 / 6,954 / 13,972 | 2 / 3 / 3 |

- Boarding still needs two continuous stationary seconds, a stable pose and a clear passenger side. The arrival shot now holds the brakes for this interval. Driving past, creeping, an impact, a view transition and a shove during boarding were exercised. A missed invitation retains any bystander still in view.
- A phone capture at 18 m made the roadside gesture difficult to read. A rig probe showed the Stranger's wrist was already descending towards chest level. A longer hold kept the hand over 1.38 m above the verge on the 18 m sample in the 51 and 55 km/h braking tests. A rendered check of the adjusted hold is still needed.
- An accelerated 51 km/h run outran a staged actor load. The adapter now reports loading as soon as an invitation consumes a pending request. The Node fixture checks that transition, demand retry after a failed preload and disposal after 45 simulated seconds without an invitation. The existing braking-distance guard stays in place.
- A 7.4 s edit looks through the nearside pane and then at the dashboard. The existing hinge, seat weight and belt provide the contacts. A test using 0.25 s frame intervals and 0.1 s simulation steps took 7.5 s from camera takeover to return. This simulates slow delivery.
- Ray tests check the eyes and the photographer's camera against the sedan's pane and metal frame, including portrait aspect. An initial composition cropped the man in portrait, and the camera hung behind the door sill. The second fit lowered and offset the camera from the chin after review of the rendered view.
- The director and adapter together played 14 photographer cues and 19 Stranger cues. The second shutter waited at least 120 s after departure. The page followed the Stranger's request to wait. The tests cover saved occupancy, direct gaze, mirror and external view retention, uninterrupted unseen departure, and the silent parked exterior to empty seat cut.
- The ordinary rear camera can still see parts of the passenger past the headrest. A sightline check on the desktop sedan found 22 exposed passenger or belt vertex samples from a rear eye at local (0, 2.2, 6.6) metres. External views therefore keep the rider until a safe stop or a later unseen cockpit interval. Remaining in that view and never stopping can prevent a later optional pickup.
- The QA driver exposed a blocked drop-off on Greywater at 11.71 km. At 3.37 m left of centre there was no clearance next to the wall. At 2.25 m, the two fixed steps missed the narrow gravel strip, one landing on asphalt and the other against the wall. After both miss, V6 now tests one position 0.72 m beyond the road edge with the same full door, obstacle and footing checks. This runs only at a secure stop.
- The fallback passed on `greywater-coast/part-73-1` station 35 at 2.25 m left and `belt--24-3/part-12-2` station 30 at 2.32 m left. In both cases the actor remained seated at the blocked 3.37 m offset, near the centre line, at the junction and with a simulated tree in the strip. The successful stops held both brakes for the cut, removed the belt, released passenger weight to zero and restored the original input with no sound. A separate browser drive logged the Stranger's empty-seat shot at 31.2 km and the release to driving about two seconds later.
- A retained photographer in chase view did not block the destination, reveal or last memory. An accelerated director test returned to normal time for disconnection. All 40 updates of the four-second fade kept the rider and belt through the first fully black CSS frame. The next update silently cleared the seat, mass and pending shutter. Eight seconds later the key sounded once. The fixture uses the actual GLB, director and ending code with a DOM stand-in that records CSS. Browser paint timing needs a rendered check.
- The sound suite initially had four expectations tied to earlier speaker names, rider roles, panning and the old opening mix. The updated suite passed 21 checks. It preserves the archived voice hash checks, inspects all 122 V6 MP3 file headers and sizes, checks subtitle text without names and tests the exact repeated shutter and page samples after cache eviction. The audio fixture uses synthetic PCM. Perceived delivery, audibility and device decoding need listening tests.

Three mixed desktop and phone runs of the adapter, excluding the first 60 updates per rider, measured the following elapsed times. Other browser jobs shared this CPU. These samples combine waiting, cuts and riding and exclude rendering, file loading, test camera work and the separate integrated director exercise.

| Rider | Updates | Median | p95 | p99 |
|---|---:|---:|---:|---:|
| Photographer | 2,458 | 0.139–0.248 ms | 0.600–1.143 ms | 1.056–6.732 ms |
| Stranger | 1,921 | 0.024–0.037 ms | 0.191–0.302 ms | 0.459–1.151 ms |

Peak process RSS for this Node fixture reached 599 MiB, including its test atlas, sedan, GLBs and Jolt. The renderer, browser heap, real texture decode, GPU memory, touch layout and actual Mac or iPhone hardware are outside the scope of these numbers.

## Reproduction

The following groups passed serially. Run them from the repository root. The handling and synthesis scripts normally write reports and WAV files to `artifacts/`. During this check their report output was captured in process to conserve disk space. No game input or assertion was replaced.

```sh
set -e
for check in vehicle-controls physics-regression road-contact-physics handbrake-clutch \
  tyre-contact-surfaces tyre-pose-interpolation collision-heights collision-staging \
  crash-damage jolt-mesh-upload phone-controller camera-transitions driving-cameras \
  vehicle-fit wipers engine-mounts cabin-displays driver-pose-cache narrative-key \
  recorded-car-assets patrol-audio tyre-spray weather-glass-lifecycle phone-performance \
  render-budget environment-weather-input mobile-weather narrative-ride-retry \
  photographer-cut narrative-passenger story-v6-riders story-v6-turnout-clearance narrative-sound
do
  node --max-old-space-size=512 "tests/$check.mjs"
done
for check in vehicle-foley vehicle-handling combustion-drivetrain vehicle-assists \
  engine-synthesis weather-synthesis road-synthesis
do
  node --max-old-space-size=512 "tests/$check.mjs"
done
node tools/narrative/characters/check.mjs
```
