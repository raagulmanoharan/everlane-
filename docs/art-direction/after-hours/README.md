# Mere County after hours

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
