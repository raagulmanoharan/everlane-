# Arriving in Mere County

[Phone guide](Visitor-Drives.pdf) · [The twelve campuses](arrival-campus.md) · [Approach boards](arrival-signs.md) · [Driving data](drives/checks.json)

The visitor guide and stills below show the first pass. The [current approaches](discovery.md) move High Pass and Crescent Water uphill. The access table uses the new lane survey.

## Design brief

A visitor used to leave the fast road, slow down among trees, recognise a place from the side, stop clear of traffic and find a way out. Reconstruct that sequence. Some destinations grew around a public court, others around a piece of equipment, a passing place or an ordinary street. The county is still deserted.

The [Pattern Language review](../../plans/pattern-language-audit/PLAN.md) sets out how this applies to Mere County. Use a small cluster of related functions (30), distinguish public and working space (36), let the eye find the next bend or door (120–122), put parking off the moving lane (124) and let land and planting interrupt the long view (134, 171–173). The historic review covered a selection of the book. These are design decisions for a driving game.

## Site plan

Local stations follow the active road atlas. Keep the long entrance and return journeys at all twelve campuses. Preserve the two ordinary town frontages, the closed residential garden, the ferry landing and research gates. The headland prints and bus shelter remain things seen in passing. No new objectives.

| Address | Entry, pause and return |
| --- | --- |
| Greyhaven, coast-feeder-68 | Split to the right before the old viewing bay. Climb through a cut on the high side, leaving an island of rough ground. Round the bank above the road, widen into a court facing the empty screen and drop back into the existing overflow strip. Keep both the pedestrian entrance and the option of stopping by the road. |
| The Narrows, peninsula-sound | Leave on the seaward side near station 14. Follow the lower ground behind the tripod, 30–40 m from the road. Keep its concrete shoes in the island. Leave a short gravel standing area on the outer edge, then rise back through a second mouth. |
| High Pass, regional-148/part-1-1 | Separate a slower uphill lane on the inside of the approach bend. Bring it back against the main line at the snow fence. Allow a driver to stop outside the bothy and emerge below the next curve. |
| Crescent Water, peninsula-crescent | A short curved recess follows the sheltered bank. Protect the nearby parallel road and the hillside under the gazebo. Keep the stop low enough to see through the open timber frame. |
| West Reach, east portal | Leave a single maintenance pull-in outside the fan house. No drive through the plant yard. A car entering the tunnel itself has already found the destination. |
| Dunwich and Crosstown | Keep the street as the public approach to the market and the fire station. Pavements and the appliance apron are not general traffic lanes. |

## Visual study

The [prompt](arrivals.prompt.txt) follows the brief and plan above. The study sets the relationship between the road, bank, stopping place and building. The [photographic survey](photos.md) informed the cinema, stone bothy, canopy, quay and shelter. The gameplay uses the [existing Blender project](Mere-County.blend) and the county's surveyed road builder. No concept image is a game backdrop.

![Design study of an uphill field lane, a bothy on a bend, the daymark and a bank shelter](arrivals.webp)

## Surveyed access

| Site | Lane length | Furthest edge beyond the through pavement | Stop |
| --- | ---: | ---: | --- |
| Greyhaven Picture Field | 159 m | 29.1 m | Three parallel spaces on the upper terrace, plus the old viewing bay |
| The Narrows | 191 m | 37.6 m | Gravel on the water side of the daymark |
| High Pass | 364 m | 50.4 m | Woodland climb to the snow fence |
| Crescent Water | 252 m | 43.2 m | Raised bend beyond the gravel fork |
| West Reach | 48 m | 6.1 m | Fan house pull-in |
| Return Crossing | 40 m | Measured from the booth lane centre | Three nose-in spaces on the original paved apron |

Lengths follow each visitor lane centre between its first and last pavement seams. The figures exclude the main road and the run-in used for steering. [Campus measurements](arrival-campus.md) cover a different distance, from the junction to the first campus street. The observatory has almost three kilometres of approach. There is no reason to put an identical access loop in front of a town shop.

## First look and changes

The following views are desktop WebGPU captures in the game with inspection cameras. The car on the through road is parked for the comparison. The physics drives were separate.

![First build from above, showing the unmarked cinema fork](drives/first-cut.jpg)

![First build looking forward through the unmarked upper court](drives/first-court.jpg)

An unbriefed reader would have continued along the road and missed the turn. They could see the screen but had no reason to stop in the empty lane. They also pointed out the steep, repetitive cutting and unbroken retaining wall. We laid the bank back, kept a grassy dip in the projection line, marked the spaces, fitted short coping stones, put small reflectors on the timberwork and placed faded direction boards before the two turns. The existing headlights pick out the hardware. No new light source is needed.

The next reader saw the fork from above but would have driven straight on at road level. They read the building beyond the marked spaces as a garage. The projection room covered the middle of the cinema screen, despite all four terrain checks passing.

![The middle pass at the fork](drives/early-fork.jpg)

![The first parking marks, with the booth obscuring the view](drives/blocked-court.jpg)

### The revised cinema

The screen and the lower viewing strip have stayed put. The projection booth moved from the middle of the sightline to the far end of the cross-aisle in Blender. Both ports face the screen from an angle. Its concrete piers go into the bank, and the first step sits 146 mm above the terrain. The advance boards say Cinema. At the split, a cream enamel board on the grass island gives drivers a second chance to recognise the turn. A small parking board stands outside the three bays.

![The fork from above in the revised game](drives/cinema-drive.jpg)

![The actual entrance from the road](drives/cinema-fork.jpg)

![The terrace at seated eye height](drives/cinema-court.jpg)

![The original lower parking strip after moving the projection room](drives/cinema-bay.jpg)

A fresh reader of the last three approach views chose to park in a bay on the right. From about 64 metres short of the island board, they could see a possible turn but could not yet read the sign. The screen might have been a billboard. The lower-bay view shows the old film board more clearly. A continuous first drive is still needed to judge how early a driver with no route selected recognises the place.

### Working roads

![The lane on the far side of the daymark at the Narrows](drives/sound-drive.jpg)

![The snow fence and high road cut](drives/high-pass-drive.jpg)

![Looking past the trees at Crescent Water](drives/crescent-drive.jpg)

![The service turnout at the fan house](drives/west-reach-drive.jpg)

![The sign for parking on the left side of the booths at Return Crossing](drives/echo_underpass.jpg)

## Where a memory starts

A glimpse from the through road can identify a place. On the new scenic drives the actual stopping area records a visit. The old cinema bay still counts and the West Reach tunnel is a destination in itself. The map can show the first 18 metres of an entrance. Driving in reveals more of the lane. Only the travelled portion survives reversal. A visit saved before this update remains valid.

The routing graph uses both entrances and permits a trip to or from the parking area. A longer route cannot cut across it. In Free Roam the three new scenic destination pins take the driver to the stopping area. The old tunnel, cinema strip, scenic starts and Story Mode's map rules remain available. No additional condition is imposed on the story.

## Reproduce

The asset study and field notes stay outside the game bundle. Run from the repository root with a desktop Chromium supporting WebGPU. The capture harness needs the QA build.

```sh
node tests/arrival-geometry.mjs
node tests/arrival-driving.mjs
node tests/arrival-navigation.mjs
node tests/arrival-signs.mjs
node tests/arrival-campus.mjs
node tests/arrival-campus.mjs --stops
node tests/story-v6-reach.mjs
node tests/story-v6-cinema.mjs
VITE_STORY_QA=1 npm run build:game
OUT=artifacts/arrival/review PLATE_WIDTH=960 node tests/story-v6-props.cjs --desktop cinema-drive cinema-fork cinema-court cinema-bay sound-drive high-pass-drive crescent-drive west-reach-drive echo_underpass
python3 tools/site_design/visits.py
```

Inspect the new frames before updating the archived JPEGs. The offline guide reads those stills and derives its overhead plans from the same survey stations as the tyre surfaces. [Limitations and detailed results](../../story/QA_REPORT.md#visitor-drives).
