# Parking on the eleven campus spurs

**22 of 22 drives passed** on atlas `ce803dcb` with the revised Last Mile and Sad Hill spurs and arrival checks. At every stop the sedan had four grounded tyres, the speed reading was zero and the journal’s arrival check passed. Every run included a reverse and a forward departure. No impacts, scrapes, recoveries or frames with every wheel airborne occurred. Each run required one initial collision build.

The table shows the nearest parked chassis corner’s distance from the through lane. The first drive approaches from the main entrance side (+1). The second approaches from the exit side (−1). Both drive forward into the bay. Reverse travel is the distance backed out in each run, measured from the car’s longitudinal velocity.

| Site | Clearance +1 (m) | Clearance −1 (m) | Reverse +1 (m) | Reverse −1 (m) |
| --- | ---: | ---: | ---: | ---: |
| Mere Lantern Wharf | 2.980 | 2.977 | 21.8 | 21.7 |
| North Meridian Observatory | 5.022 | 5.026 | 23.8 | 23.9 |
| Last Mile Survey Terrace | 5.025 | 5.019 | 24.0 | 24.0 |
| Stillwater Gauge House | 12.387 | 12.391 | 31.2 | 31.6 |
| Orchard Picture Field | 15.868 | 15.868 | 34.5 | 34.7 |
| Mere Departure Court | 17.985 | 17.988 | 36.6 | 36.6 |
| Hollow Relay Station | 11.844 | 11.823 | 30.8 | 30.9 |
| Blue Hour Baths | 17.283 | 17.279 | 36.1 | 36.1 |
| Morrow Winter Garden | 7.382 | 7.359 | 25.8 | 26.0 |
| The Old-Growth Grove | 14.434 | 14.431 | 33.0 | 33.1 |
| Sad Hill Cemetery | 2.433 | 2.428 | 20.7 | 20.8 |

Sad Hill Cemetery had the least room behind the parked car, with 2.428 m clear in the tighter direction. Across all runs the smallest tyre contact clearance to the side of the road was 0.631 m at Orchard Picture Field. The smallest gap from a front contact to the end of the spur was 0.086 m at Mere Departure Court.

The courses totalled 2.700 km. Measured progress reached 2.649 km because the driver brakes before the end of each phase. After backing into the lane, each car travelled a further 31.687–45.470 m along the street. Peak speed was 2.435 m/s.

## What changed

At Last Mile Survey Terrace a sedan parked at the original 4 m spur still occupied 3.94 m of the through lane. Extending the road across the existing slab to local (53, 55) left over 5 m clear in both drives. The junction remains at (53, 68).

The first drives also found a journal problem. At North Meridian Observatory the arrival check passed from only one direction. Neither approach registered at Stillwater Gauge House, Hollow Relay Station or Morrow Winter Garden. [The arrival check](../../../src/survey-wayfinding.js) now recognises the small area around the stopping point as well as the existing building entrances.

Mere Lantern Wharf and Sad Hill Cemetery need a wider swing. On the first approach down the centre of the street, the sedan stopped more than 10° off the spur heading at the wharf and nearly 22° off at the cemetery. A repeat that retraced the wider turn in reverse took a tyre over the edge at Sad Hill. For the two short spurs, the driver now steers 2 m towards the far side of the street before turning in and aims for the centre of the street when backing out. Both sites retain their original road widths.

The first successful parking drives at Sad Hill left only 0.391 m and 0.388 m clear of traffic. Its 8 m spur now extends a further 2 m within the level clearing. The unpaved centre remains intact.

See the [replay gallery instructions](replay/README.md) to inspect a recorded drive from the chase camera.

## How to repeat the drives

Run `node tests/arrival-campus.mjs --parking` from the repository root. Append site IDs for selected stops. Use `--record` on a full run to refresh [the results](parking.json). Setting `ARRIVAL_TRACES=artifacts/field-drives/parking` also saves forward approach poses at 15 Hz for review. The files contain seconds, world position in metres, rotation as an XYZW quaternion and absolute speed in m/s.

The [parking test](../../../tests/arrival-campus-parking.mjs) finds the actual junction between the campus road and the photo spur. It starts on that street 18–32 m before the turn, lets the Touring sedan settle for two seconds, then uses only the [pilot’s controls](../../../tools/webgpu/pilot-journey.js). Jolt runs at 60 Hz with 0.8 wetness and zero snow. After turning in, the driver brakes, waits at least 1.5 seconds, reverses to the street, stops again and drives forward past the junction. Each direction gets a fresh run.

Every step checks the live driving surface at the car centre and compares tyre contact points to road widths and the end of the spur. At rest the sedan must have four grounded wheels, register a visit, clear the lane, face within 10° of the spur direction and sit within 0.5 m of its centreline and 2 m of its end. The test requires more than 10 m of measured reverse travel and more than 30 m of onward progress after backing out.

The [road-to-road tests](arrival-campus.md) cover the full approaches, connecting roads and Return Crossing’s separate parking manoeuvre. These eleven local drives use production vehicle physics, road geometry and prop placement with placeholder scan meshes. They do not exercise manual navigation, saving the journal or taking a photograph.
