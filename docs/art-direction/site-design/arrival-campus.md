# Driving the twelve campuses

The [Pattern Language review](../../plans/pattern-language-audit/PLAN.md) asks whether the approach, public arrival, working buildings and stopping places make sense together. The released campuses already have substantial approaches. Eleven leave regional roads and Return Crossing leaves the trunk. Keep their individual routes. Concentrate new work where stopping would otherwise put the car in traffic or on inaccessible ground.

## Survey

Distances in metres use the live journey edges after site engineering. Entry runs from the first junction to the campus street, and exit follows the separate return to the road. Rise is from the entry junction to the site datum. The spur column measures the branch centreline to the named stopping point. The [parking drives](parking.md) measure the room left for traffic when a driver pulls in.

| Location | Entry | Campus | Exit | Rise | Spur | Route and stopping place |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Mere Lantern Wharf | 1,147 | 166 | 355 | +17 | 11 | The harbour road follows the headland to Lantern Quay. The pier remains on foot. |
| North Meridian Observatory | 2,969 | 612 | 2,916 | +163 | 13 | The longest climb reaches the instrument court. This release takes drivers through the instrument hall. There is no optional bypass in the live plan. |
| Last Mile Survey Terrace | 473 | 303 | 476 | −11 | 13 | The cliff road reaches the sanctuary valley court. Turn into the extended bay on the existing slab. |
| Stillwater Gauge House | 709 | 456 | 700 | +9 | 20 | The waterworks embankment leads to the inspection terrace and a drivable hall. |
| Orchard Picture Field | 1,003 | 590 | 1,542 | −7 | 24 | The circuit enters from behind the audience cross-aisle. |
| Mere Departure Court | 589 | 153 | 581 | +7 | 26 | An old bus loop reaches an empty departure bay in the shortest campus street. |
| Hollow Relay Station | 1,045 | 601 | 1,036 | +10 | 20 | Utility switchbacks lead to the experiment yard and drive-through hall. |
| Blue Hour Baths | 554 | 595 | 1,169 | −9 | 25 | The municipal descent has a stopping branch on the upper service street. |
| Return Crossing | 680 | — | 1,524 | +11 | 40 | The main road continues through the booths. Pull aside before the canopy, then continue to the underpass. |
| Morrow Winter Garden | 870 | 618 | 1,489 | −9 | 15 | The estate perimeter leads around to the specimen court. |
| The Old-Growth Grove | 651 | 442 | 662 | +7 | 22 | A narrow dirt track feeds the forest drive and canopy clearing. |
| Sad Hill Cemetery | 841 | 806 | 2,156 | +23 | 10 | The valley track reaches the stone circle. The longer spur leaves the unpaved centre intact. |

The wharf and gauge house also have separate view branches of 64 and 62 m. The released county supplies the sites, receiving roads and junctions. The runtime reshapes the headland and observatory routes, so the packed file alone cannot describe those drives.

## Return Crossing

The marked lot at local (78, 64) was 38.74 m from the closest exit centreline, outside both the driving surface and its recovery shoulder. A previous continuous-driving pilot and the existing story stop agree on the flat apron at (40, −50). Place the three stalls, bench and lamp there, beside the through route. The centre stall faces along local +X, between existing lamp rows at Z −64 and −36. The 24 m wide manoeuvring area fits within the original paved footprint. This applies the review’s distinction between the public approach and a small place to pause beside it (36, 120–124).

The new branch terminates on the apron. Both signed trunk connections, the main and exit samples and the crossing below the trunk remain unchanged. The map can route to the bay from either direction. A route through the booths stays on the main road. The journal recognises the three stalls within their 5.1 × 8.4 m markings and still recognises the original booth area. The earlier [apron support check](../../../tests/return-apron-support.mjs) still passes at 513 samples, with no measured terrain gap and a 9 m separation below the highway.

The [parking check](../../../tests/arrival-campus-return.mjs) uses the existing continuous-driving pilot. Heading in from the main entrance, it stopped at (39.236, −50.086). Coming from the other direction it stopped at (39.230, −49.894). Both stops registered zero speed and all four tyres grounded. Each time it backed out, continued through the site and rejoined the trunk. After adding collision for the bench and lamp behind the stalls, both shorter local repeats passed over 349 m each. The renderer audit counted 39 solids against a limit of 64.

## Last Mile Survey Terrace

The original 4 m spur stopped at local (53, 64), exactly at the edge of the 8 m street. The parked sedan overlapped the lane by 3.94 m. The new endpoint at (53, 55) gives 13 m from the same street junction. The straight-line check now measures 5.06 m of clearance. In the [two driving tests](parking.json) the nearest chassis corner cleared the lane by 5.025 and 5.019 m. Both cars backed out and continued beyond the junction.

## Sad Hill Cemetery

The original 8 m spur left 0.46 m clear with a perfectly aligned car and as little as 0.388 m in the driven test. The 10 m spur ends at local (10, 0), still inside the stone circle. The repeat measured 2.433 m and 2.428 m clear of the lane.

## Driving evidence

**24 of 24 routes passed** across the twelve locations on release `ce803dcb`. The [current measurements](arrival-campus.json) repeat the full route set with tapered entrances and replace six results following local ground cuts at the wharf, terrace and baths. Courses totalled 66.280 km, with 66.210 km of measured progress before the end tolerances. All six hall traversals passed. The runs recorded no impacts, scrapes, recoveries or frames with every wheel airborne. Each car built its first collision patch synchronously, counted as one emergency build. None needed another during the drive.

Run `node tests/arrival-campus.mjs` at the repository root. Add site IDs for a smaller run, or `--record` for the complete [evidence file](arrival-campus.json). This test loads the release in `COUNTY.assetRoot` and checks every site against its saved coordinates. It uses the Touring sedan, Jolt at 60 Hz, 0.8 wetness, zero snow and analogue controls after initial placement. Each drive starts and ends on a receiving lane. Positive direction takes the main entrance first. Negative direction enters by the exit and follows the roads in reverse order, driving forward.

The first pass completed 20 of 24 drives. Four late merges hit the first resumed guardrail after leaving the campus. The new test driver slows to 4 m/s and starts moving into the lane 14 m earlier at short coastal and track openings. The original rails and their collision geometry remain in place. A driver who follows the shoulder too long can still strike them.

| First pass only | Direction | Receiving road | First resumed panel | Car X, Z at rest |
| --- | --- | --- | ---: | --- |
| Mere Lantern Wharf | Reverse | `belt--24-5` | 415 | −24175.93, −58387.41 |
| Blue Hour Baths | Reverse | `belt--24-2` | 87 | −23341.03, −6123.23 |
| The Old-Growth Grove | Forward | `regional-92` | 183 | −22210.48, −28891.71 |
| The Old-Growth Grove | Reverse | `regional-92` | 86 | −22211.19, −28161.68 |

This is a physical route check. The scanned prop fixture uses the production placement and collision code with placeholder model geometry. Return Crossing includes a stop and reverse manoeuvre. The remaining routes check through movement, including the three instrument and utility halls. Their [local parking drives](parking.md) run separately. The test does not exercise native photography, high speeds or manual wayfinding.

## Can a car stand clear of the campus lane?

Run `node tests/arrival-campus.mjs --stops` for a separate [bounded check](../../../tests/arrival-campus-stops.mjs) of the eleven other stops. It checks the graph, samples the spur centre and tyre tracks at intervals up to 0.5 m, and checks a 2.5 m wide corridor through the built campus mesh between 0.2 and 2.1 m above the site datum. Jolt then settles a handbraked Touring sedan for two seconds on the wet surface, pointing down the spur with its centre 1.8 m short of the end. Both axles fit on the road. Clearance is the smallest plan distance from a chassis corner to the through-lane boundary at that pose. The Last Mile and Sad Hill rows use the longer 13 m and 10 m spurs.

| Site | Clearance (m) | Standing room |
| --- | ---: | --- |
| Mere Lantern Wharf | 3.06 | Off the lane |
| North Meridian Observatory | 5.06 | Off the lane |
| Last Mile Survey Terrace | 5.06 | Off the lane after extending the spur |
| Stillwater Gauge House | 12.41 | Off the lane |
| Orchard Picture Field | 15.84 | Off the lane |
| Mere Departure Court | 18.06 | Off the lane |
| Hollow Relay Station | 11.85 | Off the lane after moving the bench |
| Blue Hour Baths | 17.26 | Off the lane |
| Morrow Winter Garden | 7.35 | Off the lane |
| The Old-Growth Grove | 14.46 | Off the lane |
| Sad Hill Cemetery | 2.46 | Off the lane after extending the spur |

All eleven branches connect to the through network. At all eleven stopping points the road finish resolves to dirt. The checks found no missing surface, standing water or measurable terrain gap at millimetre precision. Every car settled on four wheels with at most 3 mm of horizontal movement and no recorded impact or scrape.

The first mesh check found 92 triangles in the driving corridor at Hollow Relay. A bench leg crossed the diagonal 12.66 m from the junction. Moving the bench from (88, 85.8) to (88, 76.2) on the same pad put its centre 7.66 m from the spur centreline. The repeat found no campus geometry in any of the eleven tested corridors. For the turn, stop, reverse and departure in each direction, run `node tests/arrival-campus.mjs --parking`. See the [measured driving clearances](parking.md).
