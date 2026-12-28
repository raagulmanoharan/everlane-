# Mere County after hours

[Fieldbook · 28-page PDF](Elsewhere-Fieldbook.pdf) · [Blender source](After-Hours.blend) · [Measured approaches](#the-last-turn)

The fieldbook shows the hidden stops. For a first drive, skip the book, select **Drive** and take a turn without a destination. The county chart is open from the start. The edition uses game revision `537c060`. To run that revision locally, install the locked dependencies, run `npm run build:game`, then serve `dist-game` as the web root. The downloadable build includes a PLAY.txt with local server instructions.

## First drive

Starting revision c2ca111. Free drive, right-hand cockpit at the destinations, following camera on the western highway, one fixed morning sky. The first observatory placement used the atlas elevation before the mountain uplift. Discard that frame and use the resurvey at the physical surface. The second set follows particular turning and stopping places.

## Contact sheet and construction plan

[Reference only](reference.png) · [ImageGen brief](reference.txt)

| Through the windscreen | What gets in the way | Sightline to build |
| --- | --- | --- |
| Blue Hour Baths | The barrier reads as a fence hiding an empty court. | Frame a red coach shelter inside the tiles, warm ticket windows on the promenade and tall name lettering above the arches. |
| Mere Departure Court | The blocks of flats give the bus station no scale. | Suspend numbered blades below the roof. Set a working timetable over a grounded enquiry kiosk. Connect one departure to the baths. |
| Orchard Picture Field | The screen reads as a blank wall in the weeds. | Drive under an enamel gate with incandescent bulbs. Leave the screen empty and the projection aisle clear. |
| Return Crossing | The empty toll lane looks exactly the same from either end. | Draw the eye sideways at the striped apron with a lit office. Use forced perspective inside to give a view much deeper than its exterior. |
| Mere Lantern Wharf | The ferry office hides the jetty. | Turn alongside it for a working boat and rigging against the horizon. |
| Stillwater Gauge House | A blank pump hall obscures the reservoir. | Keep the water reveal until the far bend, then show a drowned settlement. |
| North Meridian | The dome lacks anything of human scale against its plinth. | A separate instrument on the forecourt rewards turning across the frontage. |
| Hollow Relay | Grey masts vanish into the cloud. | Warm oxidised metal and recognisable equipment separate the tower from the skyline. |
| Old-Growth Grove | A beautiful approach leaves the turnout easy to miss. | Look through the trees for a watch hut. Keep the canopy closed above the road. |
| Last Mile | The pylons frame a road but leave a bare stopping place. | Place a human-scale viewing instrument and timber platform on the inner side of the overlook. |
| Morrow | The glasshouse is an almost empty shell. | Put botanical silhouettes and a sheltered threshold in front of the glass. |
| Sad Hill | The graves already read clearly. Preserve the quiet approach. | Give the turn in a roofed timber gate. Preserve the central avenue. |
| Greywater coast and High Pass | Open skies and the backlit wet road already hold the composition. | Keep long drives quiet. Use existing road forks, keep the individual finds out of the public map. |

## Fabrication

Work in metres in site coordinates. Keep the original buildings, roads, water levels and survey data. Each new site group has one streamed indexed primitive and shares the county's material scans. Aim for less than 16,000 added triangles per site. Mark a light with a reserved metal channel over .95. Keep clear of the driving line, use solid volumes around accessible hard obstacles, and recheck the production sedan in both directions. The optional places should work with the radio off.

## First playable pass

The ordinary title screen has Drive or Continue and the scenic starts. Every public map stop is available immediately. Historical stories use their explicit URLs and separate storage. The small finds have no map icons, counters or conditions. Ordinary driving also allows the existing sparse local light and sound events.

[Blender source](After-Hours.blend) · [Geometry and downloads](measurements.json) · [Driving data](driving.json)

Rebuild from the repository root with Blender 4.3.2.

```
blender -b --factory-startup --python-exit-code 1 -P tools/site_design/build.py -- after-hours
node tests/after-hours.mjs
node tests/after-hours-driving.mjs
node tests/arrival-campus.mjs
node tests/arrival-campus.mjs --parking
node tests/open-road.mjs
node tests/open-road-chart.mjs
npm run build:game
```

The twelve joined meshes add 101,910 triangles and 1,203,433 compressed bytes across the county. The largest adds 13,288 triangles and the biggest file is 215,325 bytes. Each site streams one new primitive. The lifecycle test checked 24 disposals across both layers and two aborted requests. The Blender file arranges those new pieces on a survey grid. The original buildings, roads and terrain remain in the game.

The first short drives hit a guardrail at Blue Hour and triggered recovery at the cinema, station and wharf. Seven service lanes now share the surface, paving, grass exclusion and guardrail index. Additional graph checks found three imperfect attachments. All seven now connect and round-trip a normal save. A third-person frame showed a bench on the exit bend at Last Mile. It now sits beside the deck. Lamps or seats on the approaches at Blue Hour, Hollow Relay and North Meridian were moved clear.

Automated Jolt coverage comprises both directions at twelve sites (66.28 km of route length), 22 separate parking manoeuvres (2.70 km), and nine short excursions (454 m). Return Crossing includes parking within both through tests. The runs logged no collision impacts, scrapes or recoveries. The harness creates a cold collision region per run and uses size-matched proxies for scanned props. Survey photographs position the actual sedan and game cameras, independently of these simulated drives. No physical Mac or phone benchmarks or human road tests were run.

## The last turn

Follow-up to 984b3d6. The supplied contour drawing sets the visual direction. The switchbacks and water in the game chart come from the playable county. Press Escape, open Places, select a stop, then use **Approach** or **F**. Scroll, pinch or drag. **0** returns to the island. All 19 public stops are available from the beginning. A P marks parking. The seven service tracks are drawn, but their discoveries remain unlabelled.

[Approach photographs](approaches.jpg) · [Two examples from the game map](charts.jpg) · [Harbour retest](harbour-runs.json)

The main road measurements below run between its engineered endpoints. The in-game length follows the actual approach used on your route, which may enter from the far side or cut across a shorter branch. The court and parking spur can add distance beyond it. Route shows the whole planned trip.

| Destination | Main road | Elevation | Opposite road | Sightline |
| --- | ---: | ---: | ---: | --- |
| Mere Lantern Lighthouse | 1147 m | 129 → 146 m | 355 m | Rock cut opens onto the island light across the spit. |
| North Meridian Observatory | 2969 m | 91 → 254 m | 2916 m | Stone thins on the last switchbacks, exposing the dome. |
| Last Mile Survey Terrace | 473 m | 100 → 89 m | 476 m | Keep the low side of the descent open to the valley. |
| Stillwater Gauge House | 709 m | 18 → 27 m | 700 m | Riprap follows the embankment to the pump house. |
| Orchard Picture Field | 1003 m | 151 → 144 m | 1542 m | An opening between the orchard trellises frames the gate. |
| Mere Departure Court | 589 m | 84 → 91 m | 581 m | Entrances and canopies face the S-bend between the flats. |
| Hollow Relay Station | 1045 m | 106 → 116 m | 1036 m | The mast reappears between shelves of rock. |
| Blue Hour Baths | 554 m | 124 → 115 m | 1169 m | The wall leads down to the pool through a bank of ferns. |
| Return Crossing | 680 m | 47 → 58 m | 1524 m | Survey stakes lead uphill through the roadworks. |
| Morrow Winter Garden | 870 m | 124 → 115 m | 1489 m | Pier lanterns and the avenue lead downhill to the glass. |
| The Old-Growth Grove | 651 m | 117 → 124 m | 662 m | Compartment markers and mill packs precede the clearing. |
| Sad Hill Cemetery | 841 m | 121 → 144 m | 2156 m | The broken boundary wall steps up beside the gravel road. |

### Verification and tradeoffs

The road alignments and gradients were retained. The physical changes in this pass are along the verges and in the harbour. Six inland approaches add 407 pieces to shared batches and 25 trees. Six others reuse local stones and ferns. The maximum added tile cost in the shore test was two draws and 3,040 triangles. These are object counts. No hardware frame rate is inferred.

The first chart showed 63 road samples inside the harbour. A dry ridge now separates Regional 1 from the elevated basin. The ferry follows an arc and a tangent inside the revised shore. Rechecked all four hull corners at quarter-second intervals while visible. The six Jolt runs above repeat the regional cut, harbour and parking in both directions. All finished with zero impacts, scrapes or recoveries. As in the first drive test, cold collision builds are recorded. These runs do not measure streaming frame time.

In two independent agent readings of the stills, the first reader found the two distances ambiguous and a contour across the height label. The second could describe the turns and elevations after the text correction but could not see where the measurement began. The revised map marks that station and accounts for the Orchard shortcut. These are readings of captures, separate from automated driving, with no human playtest.

The overview keeps the existing rendered relief. At 5× and closer the chart uses a north-up plan. Nineteen compressed local surveys total 2,351,434 bytes with at most three resident at once. The main twelve use 5 m posts, the others 9 m. Height is quantised to 0.25 m. Woodland symbols indicate cover. Individual trees, the edge of every structure and secret props are not surveyed. Outside these sheets the county height field supplies the background. The supplied hilltop drawing is a reference for legibility, not an additional location.

Rebuild the surveys after changing terrain or roads. The generated files live in `public/assets/relief/local` and `src/local-surveys.js`. The grid test checked 7,172 sample heights and 62,440 road stations, counting each applicable sheet.

```sh
node tools/world/bake-driving-surveys.mjs
node tests/driving-surveys.mjs
node tests/approach-chart.mjs
node tests/open-road-chart.mjs
node tests/inland-approaches.mjs
node tests/shore-approaches.mjs
node tests/headlands.mjs
node tests/caretaker-coast.mjs
node tests/arrival-campus.mjs --harbour-road
node tests/arrival-campus.mjs keeper_pier
node tests/arrival-campus.mjs --parking keeper_pier
```
