# Greywater circuit

[V6 brief](../elsewhere-narrative/STORY_MODE_V6.md) · [Scene register](PROGRESS.md) · [Gameplay evidence](DRIVING.md)

These are test directions. The player chooses every turn. In Story Mode a safe pass in the near lane briefly hands steering and braking to the pickup shot. The car never follows the full test route by itself. Both game modes use the same county and physics. The [survey](../../src/narrative/v6-route.js) orders 83 directed sections for reproduction. Only the QA driver asks for that list.

## Following the places

The [story map](ROAD_MEMORY.md) grows around the driver. Getting to every existing address from the first ignition requires at least 217.35 km even with straight connections. The main drive keeps its 46.22 km loop. The [associations](../../src/narrative/reach-memory.js) use the county's original twelve sites and six scenic addresses as independent detours. A visit grants the place. Hearing the relevant conversation supplies the thought. Either can happen first.

The house can leave two faint fragments on its stretch of hill. At each difficult sign, the approach gives a little ink to the turn and to the beginning of the outgoing road. These fragments fade with the source. A player can leave the circuit or use neither lift. Where there was a real pickup, the map remembers the actual bay. The original passenger-window address becomes “Her window” after ignition.

| Place or choice | Local opportunity in story time | Evidence required |
| --- | --- | --- |
| Missed photographer | 13:00–16:15 | Only after a genuine miss, moving with the engine on along Greywater. Bring forward the existing engine exchange once. |
| Red house | 16:30–26:00 | Uphill, looking towards the plot. Never play it after the cinema. |
| Picture field | 18:00–29:30 | The front of the screen is in view from the approach or parking strip. Passing identifies it. Entering the central bay gives a lasting visit. |
| Chosen detour | 20:00–27:00 or 36:00–40:00 | The driver has visited one of the 18 destinations and braked to a voluntary stop there for at least four seconds. The first interval allows the engine conversation. The second allows the stop observation, with a departure line only if the car moves again. |
| North Meridian | 34:20–47:00 | Actual facility approach, no passenger in the car and room for a conversation. At ordinary speeds the interview still arrives in the original 44:00–47:00 window. A driver already in the revelation can pass silently. |

Local opportunities respect ongoing lines and the quiet interval. They reuse the same dialogue IDs as the original fallbacks. The location can still be found when the conversation is missed.

## Road survey

| Distance from ignition | Location and direction | Purpose |
| --- | --- | --- |
| 0 | Headland Approach, `coast-feeder-88` station 430, decreasing | The existing road supplies a repeatable start 105 m above sea level. V6 starts closer to the crest than the old station 776. |
| 3.016 km | Headland 62, decreasing | First hidden stretch. The dialogue needs 18.5 seconds of road in hand. Check again for at least 3.25 seconds when lowering the glass. Store the lane and direction at the actual lowering. |
| 3.317 km | Headland 25, right | The faded county campaign borrows the game's Keeper Pier photograph. A driver returning to the original window approach can pass the same physical board twice. |
| 3.517 km | `coast:88/turn-0-2`, decreasing | Left to Greywater. The opposite fork is still open. Both sides have turn evidence and photographer bays. |
| 4.586–5.500 km | Greywater sections 86, 85 and 84, decreasing | Fenwick on the left, a second screened approach for quicker drivers, then the village noticeboard. The image shows the nearby road and a small sedan. |
| 5.99–8.70 km | Greywater 83 through 79 | The last strong turn on this branch is at 5.16 km on part 85. Let the exchange expire if the player reaches town first. The player must see the same bend that prompted the question. For a faster driver who reached the earlier approaches too soon, sections 83 and 82 together give another 831 m of forward cover for the window. |
| 9.545–13.348 km | Afterglow, Greyhaven Bluff and Harbour Outlook | Three opportunities for one photographer. Approach Greywater 77 station 38, 74 station 33, or 70 station 21, decreasing. These are breaks in the Greyhaven frontage. Each retains the original door sweep and stopping test. No invite at a junction or above the braking limit. |
| 14.430–14.591 km | `coast:68/turn-1-2`, increasing | Leave the shore via Headland Approach 68. The road climbs past the settlement. |
| 18.336 km | Headland 68, station 463, left | Three surveyed trees then a vacant plot between two actual lots. The existing timber house can return out of sight after the conversation. |
| 19.669 km | Headland 68, station 631 | The widened strip has a driveable entrance and exit. The outside barrier follows the parking edge. In Free Roam the place name is Greyhaven Picture Field. |
| 19.716 km | Headland 68, station 637, right | The open-air theatre stands on the rising bank 301 m past the old site. Look for a blank screen above timber benches and a separate sign for The Long Afternoon. A forward view of the screen, the story window and a clear conversational gap are all required. A sign, the back of the screen or the old mill frontage cannot start the memory. |
| 21.895–24.594 km | `network-junction-420`, Regional 145, then `valley--24-3:access:63` | Continue along the upland circuit. |
| 26.877–37.367 km | Belt 24, sections 3 and 4, increasing | The Stranger has five isolated shoulder opportunities. The first is `upland-cut` at `belt--24-3/part-9-2` station 205. Stop clear of junction arms. |
| 33.127 km | `belt--24-4/part-1-2` station 28, left | An old recruitment notice in a bus shelter. Its small print is for drivers who slow down. |
| 37.754 km | `belt--24-4/part-7-2` station 138, left | A one-storey county civic building adapted for North Meridian. The local approach cue requires the car to be on this road and aligned. Look towards the frontage up to 92 m out or pass its door within 12 m. The director checks the early arrival window above. |
| 40.607–42.304 km | `valley--24-4:access:68`, Regional 106, then Headland 88 decreasing | Rejoin the approach from inland. |
| 46.217–49.735 km | Same start, county board and crest | The original bend can be reached again without moving the vehicle artificially. |

The circuit measures 46,217.47 m to the initial station and 49,734.93 m to the second coastal junction. The steepest atlas grade is 7.46%. The largest heading change at a join is 15°. At a constant 60 km/h the loop takes 46 min 13 s and the full test path 49 min 44 s. These figures exclude braking, stops, story time and any detours. A slower drive can reach an ending cue before completing the loop.

The preferred geography cannot all fit this duration. This route follows the real coast, Greyhaven and uplands. It does not pass the original Orchard screen, suspension bridge or observatory. The research building uses the county's existing masonry facade kit on a surveyed bank. No facility visit is inferred from a timer. Other roads stay open. A player leaving the surveyed approaches may miss the optional scenes. An alternate first window on another road can return there without passing the Headland board.

## Decisions on the road

The 83 sections include short pieces of a continuous road. Six of the 22 route choices require attention. At the other 16, the path continues most directly and the competing turn diverges at least 49°. These angles compare the incoming and outgoing tangents across the junction, rounded to degrees. They do not measure steering input.

| Distance | Intended exit | Other exit | County board in Story Mode |
| --- | --- | --- | --- |
| 3.517 km | 50° left | 129° right | Greyhaven via Greywater Coast Road. Both branches use the same road name. |
| 14.430 km | 45° left | 2° right | Greyhaven via Headland Approach. The coastal road continues straight. |
| 22.862 km | 59° left | 2° right | West Coast Road via Mere County Road. |
| 24.439 km | 60° left | 117° right | West Coast Road towards Mere Downs. Both branches have the same name. The generic county sign points the opposite way. |
| 40.607 km | 82° left | Straight | Mere Downs Lane towards Headland Approach. |
| 42.219 km | 15° left | 4° right | Headland Approach towards Greywater Coast Road. The last stretch is only 85 m long so the board stands on the previous section. |

The first five are replacement faces on existing signs. The sixth uses the same physical county sign. No GPS route is set. The [game survey](../../tests/story-v6-geography.mjs) checks all six offsets, their directional faces and the original Free Roam sign plan. The physical drive uses a QA driver that already knows the course. A first-time driver's ability to follow the signs without help remains untested.

## Reproduction and limits

- Run `node tests/story-v6-geography.mjs`. It checks edge joins, a graded-terrain forward water survey, turnout barriers, print lifetimes, the town plot and the actual director over constant-speed samples. At 55 km/h with the 45 s opening, the window starts at 242.25 s and lowers at 257.25 s. The photographer can be offered at 642.25 s. Skipping moves these to 197.25, 212.25 and 600.25 s. In both cases the bend passes too early. At 43 km/h after skipping, the question starts at 420.25 s and the bend comes into view at 432.25 s. These samples omit vehicle dynamics and streamed scenery. See [Jolt runs](QA_REPORT.md#west-reach-cast) for the driven timing.
- Faster first windows are tested separately at 80, 85, 88, 90, 95, 100, 110 and 120 km/h with and without the film. The added saddle was surveyed station by station up to 400 m ahead, 43° either side of the tangent, with a 2.6 m chase eye. Save data retains the actual road and heading together with remaining hidden metres so the second pane can traverse this atlas seam. Run `node tests/story-v6-sequence.mjs --coasts` for return speeds. This is terrain evidence along the road. A passenger looking out to the side could see water sooner.
- The initial unstreamed Ebb survey produced a false pass. After the frontage streamed, Greyhaven lot 6662 intersected the rider. Story Mode now excludes Ebb, Tideline and Long Shore and moves the later two bays into parcel gaps. The road metadata alone says this coastal arterial is non-urban. Check every bay against the actual building and vegetation plans with `node tests/story-v6-turnout-clearance.mjs`. The repaired survey passed nine stop poses per site across 57 sites. This check does not verify framing at every stop.
- Add `--bench` to compare the two place adapters at the same warm road samples. The measurement excludes rendering, dynamic scene creation and dialogue. See the gameplay evidence for the physical drive and review actual frame times independently.
- Run `node tests/story-v6-map.mjs` for the 1440 × 900 desktop and 844 × 390 mobile Chromium UI checks. The story chart disables the destination selector, keyboard navigation and planner. During decline the untravelled previews thin out, while the original saved intervals remain intact. Free Roam retains the directory and route browser.
- Run `node tests/story-v6-props.cjs` against a QA build with `GAME_DIST` set to its output directory. The captures use an isolated QA save and camera relocation for legibility. They cannot prove encounter timing, naturally triggered restoration, sustained FPS or mobile hardware compatibility.
