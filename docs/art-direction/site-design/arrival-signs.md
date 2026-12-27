# Finding the stop from the road

The approach to Lantern Quay exposed a problem shared by several destinations. The driver could see the crane beyond the huts. The sign just before the turn pointed straight on to the county road. The name of the quay was printed partway down the side road, facing a car that had already turned.

The [roadside sign plan](../../../src/journey-wayfinding.js) now puts the name and direction of the bay on the through road. A driver who continues past it sees where that road leads. On the way back, the reverse of each plate serves the opposite approach. The plates use the existing post design, weathered print and arrow shapes. Blue Hour gained one plate and Return Crossing gained two. The county-road advance signs still distinguish the main entrance from the separate return junction.

This applies *Paths and Goals* to the time a driver has to see a turn, and *Degrees of Publicness* to the distinction between a place to stop and a lane that continues into a working yard. Sad Hill keeps its last guide outside the grave field. The circle itself stays open.

## Lantern Quay from the driver's seat

Both frames use the same cockpit pose and overcast weather, 14 m into the quay street and 27 m before the centre of the turn. They were captured with the game paused in Chromium at 1024 × 576 using WebGPU on SwiftShader.

**Before** — The first board directs the driver straight ahead to the county road.

![The board on the left verge points straight ahead past the huts and crane.](desktop/lantern-quay-before.jpg)

**After** — The first board points left to Lantern Quay. The next board confirms the route out for drivers who stay on the street.

![The board on the left verge points left into the bay. A second board stands beyond the turn.](desktop/lantern-quay-after.jpg)

The arrow is easier to distinguish than the small print at this distance and resolution. The frames show where the boards appear through the windscreen. They cannot establish reading time at speed or rendering performance.

## Reading the twelve approaches

The table follows the actual journey graph in release `ce803dcb`, including the two engineered headland roads and the new Return Crossing apron. Distances are rounded metres along the approach before the internal street or exit. The landmarks are cues to look for during play. Terrain, weather and the direction of travel affect what is visible.

| Place | Approach | Physical cues and decision on arrival |
| --- | ---: | --- |
| Mere Lantern Wharf | 1,147 m | The upper harbour lookout comes first. Follow the inlet to the quay crane, then turn left for Lantern Quay. The pier is for pedestrians. |
| North Meridian Observatory | 2,969 m | The crossing and mountain bends precede the dome. Follow the street through the hall to Instrument Court on the left. The active route has no separate reception bypass. |
| Last Mile Survey Terrace | 473 m | The tall sighting frames mark Valley Terrace on the left. Both boards describe a roadside stop. The 4 m spur ends at the edge of the perimeter road and cannot hold a parked sedan clear of the lane. |
| Stillwater Gauge House | 709 m | Distinguish the early pump apron from the gauge terrace. Keep left at the crossing near the works. The terrace is on the left before the road curves back towards the pump hall. |
| Orchard Picture Field | 1,003 m | Stay on the approach past the return-road crossing and the back of the screen. Turn left into the audience rows. The perimeter road continues around the field. |
| Mere Departure Court | 589 m | The wire run and street fronts give way to the high canopy and clock. Turn left for the drop-off bay. The road ahead circles out of the station. |
| Hollow Relay Station | 1,045 m | Follow the utility poles up the bends. Past the hall, the masts and dish yard stand inside the loop. Relay Yard is to the left. |
| Blue Hour Baths | 554 m | Follow the municipal wall around the upper street. The left turn to the upper parking area is only 18 m before the exit road starts. Keep cars above the basin. |
| Return Crossing | 680 m | The booth parking apron opens on the left before the canopy. Passing the bay leads through the booths and under the highway. |
| Morrow Winter Garden | 870 m | The estate wall, nursery and glazed wings lead into the perimeter street. The specimen court is on the right. |
| The Old-Growth Grove | 651 m | The trees enclose the approach. The canopy clearing opens to the left of the bend, with the return road continuing through the trees. |
| Sad Hill Cemetery | 841 m | Follow the gravel fork into the valley. The walls and open central avenue lead to the stone circle. The outer track leads back to the road. |

## Covered entrances

The ends of several bend rails reached under the inspection roof alongside a second barrier attached to the columns. The [entrance placement](../../../src/campus-access-details.js) now checks the whole 19.2 m length of the roof against the actual rail runs. The canopy, lights, supports and their collision boxes move together to the nearest suitable stretch. The road, its edge protection and the width of the opening stay unchanged.

On the active routes, Departure Court moved its inspection point 15 m earlier and Winter Garden 9 m earlier. Blue Hour moved it 12 m further along and Return Crossing 9 m further along. The ten covered entrances retain their inspection points. The grove and cemetery remain open. The quay sign comparison does not show these four entrance adjustments.

## Checks

- [Arrival signs](../../../tests/arrival-signs.mjs) loads the selected atlas through the runtime planner. It checks 106 boards and 26 approaches to 12 parking turnouts and one roadside stop. From 15 m before each turn board, all four corners project inside the forward cockpit view and the terrain clears the line of sight to the centre. The test checks the side of the actual stop from the driver's seat and the direction of through-road arrows. Each local post clears the pavement edge by at least 1.97 m. The boards precede the centre of the turn by at least 12 m.
- [Access wayfinding](../../../tests/site-access-wayfinding.mjs) checks the original atlas's 96 receiving-road faces and 24 exit boards. [World observations](../../../tests/v3-world.mjs) samples both directions with the cockpit camera. On the inward approach, the first eligible glimpse of the observatory comes after 1,661 m. The grove first registers at 581 m and the cemetery at 797 m. These are game recognition events. Human recognition at speed still needs a driving review.
- [Scene and road checks](../../../tests/destination-scene-roads.mjs) pass on the 12 active destinations with `--atlas` and on 36 generated layouts without that flag. The ten inspection roofs are clear of roadside rail runs. No overlapping pavement was detected in the parking and hall checks. The [bend protection check](../../../tests/site-bend-guardrails-atlas.mjs) on the original atlas still finds 801 protected samples and 11 junction openings.
- On generated seed 42 the [access detail checks](../../../tests/campus-access-details.mjs) passed 227,913 static chassis checks across 10,210 road samples. All 506 support samples met the ground. This check uses geometric clearance and does not simulate a drive.
- The projection checks omit vehicle motion, occlusion by the car interior, rain on the glass and the legibility of small print on particular displays. The [campus driving report](arrival-campus.md) covers steering, stopping and road contact separately.
