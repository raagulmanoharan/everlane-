# Ten distinct discovery journeys — design and implementation

Status: ten route networks implemented. The original design below records the intended sequences; the implementation and verification notes distinguish the delivered mechanics from finer environmental storytelling ideas. Prepared with the approach planner after inspecting the existing game.

Implemented: separate route shapes, grades and surfaces; context-sensitive siting and landscaped corridors; optional viewpoints and equipment spurs; orchard and nursery exit circuits; a town approach and second highway exit; an independently drivable highway underpass; actual-network maps, distinct instructions and stable seed/site links. Approach fixtures use shared materials and cooperative chunk construction. The distant lighthouse, observatory and relay reuse their real geometry as three fogged silhouette batches.

Not included in this implementation: unique cafe-ticket/tide-chart clue hosts, the proposed minor historical callbacks, a new culvert, harbour maintenance yard, cliff enclosure, reservoir drainage channel, terminal timetable or nursery potting sheds. Existing remote map and billboard clues remain, with maps now following the actual roads. Route-aware lookahead prioritizes the current edge within the existing chunk reserve; it does not add a second independent fork-prefetch system. See the geometry audit and final implementation review for validation.

## What was repeating

The buildings differ, but their journeys share the same implementation:

- `src/authored-path.js` creates one sine-shaped service drive, with the same smooth height interpolation.
- `src/authored-sites.js` fits that curve into a perpendicular setback. Site lengths cluster around 460–720 m; contexts mostly influence a placement score. Broad rectangular grading makes very different destinations sit on similar clearings.
- `src/authored-approaches.js` uses asphalt, nearly identical widths, paired posts every 32 m, confirmation plates at 36% and 72%, and the same drawn map shape.
- Directions and journal entries describe every place as a winding service drive, returning along the same road. The catalogue's distinct reveal descriptions do not control the road generator.

The existing audit primarily established usable access and distinct arrival architecture. It did not establish that the ten journeys feel different. This proposal addresses that gap.

## Options considered

1. **Ten scenic detours:** individually shape each road and its terrain. Most economical, but a player still turns off, follows a driveway, photographs a building and retraces it ten times.
2. **Ten clue-led mysteries:** every journey has several clues and decisions. Richer investigation, but repetitive in another way; risks making a quiet driving game feel like compulsory errands.
3. **A mixed county — recommended:** combine landscape navigation, everyday streets, service infrastructure, short hidden turns and a real alternate through-road. Some destinations are visually apparent but difficult to approach; others are easy to reach but difficult to notice. Clues support curiosity without unlocking gates.

Use a distinct route network, terrain relationship and reveal sequence for each site. Length ranges below are design targets, not rigid offsets to force into unsuitable terrain. Longer journeys should follow contours or existing streets rather than pushing the destination farther perpendicular to the highway.

## The ten journeys

### NS-01 Mere Lantern Wharf — follow the shore, briefly lose the lantern

**Target:** 700–1,100 m; descending coast road, one branch, dry turning head.

A lantern is intermittently visible across the water. An old harbour-service turn initially leads away from it, following the shore around a low headland. Water appears through gaps in the retaining wall; a small maintenance yard interrupts the view. The last bend opens onto the land terrace and reveals the entire pier and tower together.

At a natural fork, the upper public turnout offers a distant panorama; the lower harbour road reaches the main viewpoint. Both are worthwhile, and both are clearly drivable. The lighthouse stays offshore. Cars stop on land, with generous turning space before the pedestrian pier. The return reveals the shoreline from a different direction.

**Clues:** distant beam or silhouette; a tide/harbour diagram at a separate roadside stop. **Photograph:** weathered foreground rail, long pier, tower beyond dark water. **Quiet detail:** a keeper-service number on the harbour diagram matches the tower's plate.

### NS-02 North Meridian Observatory — a long, exposed meridian

**Target:** 800–1,200 m; almost straight field road, shallow crest, open turning court.

An ordinary agricultural access crosses a drainage culvert into a large empty field. The dome is visible low on the horizon, but the road follows a surveyed axis rather than pointing directly at it. A low field crest gradually exposes the masonry drum and galleries. Sparse old survey stones replace repeating roadside posts.

One modest perpendicular branch reaches a weather-instrument pull-off with a deliberately offset view. The main route is readable across open ground; emptiness and exposure are the experience. The return is an intentional long view of the highway's distant lights, rather than an extra loop added for its own sake.

**Clues:** the distant dome; a partial meridian chart at a cafe. **Photograph:** the great dome over wet grass, one small survey stone in the foreground. **Quiet detail:** an unfilled position in the chart corresponds to a physical marker, without requiring a puzzle interaction.

### NS-03 Last Mile Survey Terrace — the old cliff road

**Target:** 250–450 m; short lateral contour, protected edge, fan-shaped turning terrace.

A worn former road alignment leaves the highway tangentially. It runs along the hillside rather than climbing repeated bends. Rock and a retaining wall occupy the uphill side; a continuous barrier protects the drop. A roofless survey enclosure conceals the destination until the road rounds its end and the valley opens sideways through the frames.

A small lay-by before the final reveal provides a lower, oblique composition. The final stopping place is safe and wide; no precarious reversing or deliberate toppling hazard. Returning along the ledge changes which frame and distant ridge align.

**Clues:** an obsolete road distance marker; the remote frame advertisement. **Photograph:** one survey frame enclosing the valley, with the emergency cabinet off-axis. This is the only short cliff-edge journey.

### NS-04 Stillwater Gauge House — waterworks, not another harbour

**Target:** 450–750 m; nearly level engineered embankment, service fork.

Follow a drainage channel and utilitarian maintenance road beside a substantial earth bank. The approach is visually enclosed by the bank, not by trees. At its crest, a long level road reveals the reservoir on one side and the gauge house across it.

A working-looking junction separates the pump-house inspection apron from the reservoir viewpoint. Both routes are open and lead to different photographs; the industrial equipment explains the fork. The car stays on broad land-supported roads. Narrow galleries and gauge platforms remain pedestrian infrastructure beyond barriers.

**Clues:** a water-board drainage schematic at a separate host; repeated calibration markings near the actual works. **Photograph:** gauge tower and reflection across the reservoir. **Quiet detail:** a high-water date matches the baths' closure notice. Straight embankment geometry and utility furniture distinguish it from the irregular wharf coastline.

### NS-05 Orchard Picture Field — enter behind the image

**Target:** 350–650 m; orchard/service entry, perimeter circuit, optional audience aisles.

A former fruit-packing lane passes orchard rows and reaches the back of the immense screen. At first the structure reads as anonymous trusses. The ticket booth and faded entrance arrow lead around its side; only then does the empty audience field and screen face become apparent.

Players choose an audience row in which to park. These are optional compositions, not a maze between collision posts. Maintain a clear perimeter route and generous cross-aisle. A separate exit lane rejoins the approach before the highway, making the visit a small circuit.

**Clues:** a ticket reproduction on a cafe noticeboard; the remote empty-chair advertisement. **Photograph:** speaker posts receding towards the blank screen. **Quiet detail:** the booth's lost-property instruction names Departure Court.

### NS-06 Mere Departure Court — follow a bus route through the town

**Target:** 600–1,000 m through a small street network; separate arrival and departure streets.

An ordinary residential/local-road turn leads through two compact deserted blocks. Bus-stop signs, worn lane markings, utility wires and the backs of shops give a reason to continue. The large terminal is concealed by street frontage; an oblique junction suddenly exposes the long canopy.

One junction offers the station approach while another continues through town. The terminal drop-off is part of a legible local circulation loop, with an outbound lane returning via another block. Streets remain usable in either direction where geometry permits; no artificial one-way failure conditions.

**Clues:** an old timetable at a different bus shelter; a glimpse of the clock tower above roofs. **Photograph:** the rhythm of canopy columns from the empty vehicle bays. **Quiet detail:** the clock and baths ticket share 02:17. No grand entrance gate.

### NS-07 Hollow Relay Station — trace the utility line uphill

**Target:** 1,000–1,500 m; the only sustained ascent, two broad switchbacks, small equipment-yard loop.

A service pole line leaves the road beside a transformer enclosure. Weathered aggregate and repaired concrete carry the route uphill through trees. A mast tip appears briefly between bends, then disappears. Broad switchbacks gain real elevation; passing pockets and vehicle clearances make the route plausible for maintenance trucks.

At a fork, pole numbers distinguish the feeder route from a short transformer inspection spur. The final open chainlink entrance leads to an exposed ridge; trees drop away and the dishes become visible at their full scale. Electrical ambience can support the place, but navigation works with sound off and never interrupts the player's radio.

**Clues:** the utility line itself; the remote reception-ring advertisement. **Photograph:** dish ribs against mist and the upper mast disappearing into cloud. **Quiet detail:** its inspection number echoes Lantern Wharf. This is a climb; the survey terrace is a contour traverse.

### NS-08 Blue Hour Baths — the small turn everyone passes

**Target:** 180–320 m; short municipal rear access, descent behind a retaining wall.

An unremarkable gap beside a former municipal building leads towards what looks like a rear parking yard. An old POOL PARKING stencil and a cyan practical under an eave suggest more. A gentle side ramp drops below street level, where the upper road and boundary wall disappear from view.

The first parking area gives a partial glimpse; continuing around the changing-room wall reveals the sunken basin from a lower vehicle terrace. Both stopping places are usable. The pool, steps and seating remain separated from the car by a real curb/barrier, with an open turning space. The exit returns through the same short access.

**Clues:** the stencil or cyan practical; a distant admission notice. **Photograph:** wet rail and terrace tiers leading down to empty changing cubicles. This is a compact, easily missed urban pocket, unlike the terminal's extended public street journey.

### NS-09 Return Crossing — a road that actually goes somewhere

**Target:** 900–1,400 m; obsolete highway branch, supported underpass, two real main-road junctions.

A faded former-route exit leaves the main road. It descends towards a structurally supported crossing beneath the newer alignment, then enters the old toll road. The canopy appears beyond that threshold, with a visible continuation through its booths.

Driving through returns to the main highway at a different junction. The route works from either end; travelling it backwards produces a different reveal. A side turnout outside the traffic lane permits the long canopy photograph. This is the only destination whose main exploration route is a genuine alternative journey rather than a visit-and-return spur.

**Clues:** an old route designation on a remote map; obsolete toll markings at the actual branch. **Photograph:** repeating booth lights framing the distant exit. **Quiet detail:** the archived receipt calls the road North Meridian. Grade separation, headroom, camera clearance and both merges are mandatory acceptance tests, not decorative suggestions.

### NS-10 Morrow Winter Garden — follow the wall to the back entrance

**Target:** 450–800 m; estate perimeter, nursery/service court, enclosed garden circuit.

A high weathered estate wall follows the roadside. The formal entrance is recognizably pedestrian, with a small vehicle-access arrow continuing along the wall; the player is not baited into a locked gate. A practical open service entrance leads past potting sheds, nursery beds and old watering infrastructure.

The route initially shows only the opaque backs of the glass wings. Rounding the garden edge reveals the rotunda's ribs and small warm rooms from the side. An optional potting-yard pocket contains a close detail composition. A short garden perimeter circuit returns to the service entrance.

**Clues:** a pressed-leaf print elsewhere; the estate wall and nursery access plate. **Photograph:** dark planting and glass ribs surrounding a few warm windows. **Quiet detail:** blue seed trays echo the keeper's mug. Enclosure and peripheral glimpses make this the opposite of the exposed observatory.

## Rules that make exploration fair and cohesive

- Provide at least two independent discovery cues per site, usually a landscape/physical cue plus a remote printed clue. No ordered clue checklist or mandatory radio signal.
- Keep the existing distinct giant advertisements away from their subjects. They need not be the first cue. Vary secondary hosts: tide chart, timetable, water-board plan, ticket notice, nursery print. Maps depict the resolved route rather than a shared decorative squiggle.
- Confirm the route at actual decisions. Remove the universal two-blue-plates recipe and repeated 32 m paired posts. Retain small county motifs only where the former institution would plausibly use them.
- Every optional spur earns its existence through a real maintenance function, useful view or photo detail. Avoid meaningless false turns. Dense fog must not be the only wayfinding system; worn surfaces, light, walls and silhouettes provide near cues.
- Keep routes and clues stable for a given seed and layout version. Preserve site IDs and discovered entries. Add a layout version to new shared links; recognize legacy seed/site links and provide directions to that named site. A siting revision may change an old physical coordinate and must not silently promise otherwise.
- The world remains deserted. Unease comes from functional infrastructure, absence, scale and unresolved details, with no inhabitants, animals, voices or jump scares.

## Implementation plan and performance constraints

Replace the single `x(z)` function with bounded authored route networks: junction nodes, sampled road segments, optional branches, parking pockets and reveal locations. Share one surface/collision/terrain implementation. The same network supplies road mesh, ground grading, water exclusions, planting, navigation, journal descriptions and maps. This avoids ten incompatible custom road systems.

Use actual context requirements before placement: shoreline for the wharf, level reservoir embankment for the gauge, measurable prominence for the relay, existing/explicitly reserved town streets for the terminal, a real drop for the terrace. Search for another suitable location rather than excavating a giant rectangular campus into the first nearby ridge. Reserve corridors and individual foundations; retain intervening natural ground.

Plan a site's bounded network once and cache it. Index corridor segments spatially rather than scanning every route for each grass root. Prefetch the next section before the crest, wall, headland or underpass that reveals it. At a genuine fork, prepare a small prefix of both alternatives, then prioritize the chosen branch. Keep normal chunk retirement and the new tree-upload queue; do not preload all ten destinations or add per-site realtime shadow/reflection systems.

Preserve the present hero-building geometry budgets. Spend extra geometry on the journey where necessary—real retaining walls, underpass support and service-road connections—using shared materials and chunk ownership. Generate an ImageGen reference before producing any new modeled asset, then compare actual gameplay to that reference. Concepts do not substitute for driveability or terrain evidence.

## Proposed first implementation and audit

Prototype **Wharf, Observatory and Return Crossing** first. They test three sharply different experiences: coastal discovery, exposed straight traversal and a two-junction through-route. Crossing is the highest engineering risk and should prove the route-network system before the remaining seven are adapted.

For each prototype, capture the initial cue, meaningful junction, concealed approach, first reveal, parking photograph and return/exit. Drive both directions physically, including all optional pockets. Test at least three seeds, wet dusk and heavy night mist. Verify land/water boundaries, supported surfaces, safe radii, headroom, camera clearance, parked photo views, persistence and share directions.

The reality-check audit must judge the sequence, not just the destination screenshot: can a reviewer recognize which place they are approaching before seeing its hero building? Does the route's former use explain its geometry? Does a wrong turn remain understandable? Does an optional branch reward exploration? Are old and new signs/maps consistent with the road actually driven?

Compare identical-route CPU p95/p99, worst spikes, resident memory, draw calls and asset-publication events against the current streaming release. Test hardware frame timing where available; software-rendered screenshots cannot establish performance. Only after the three journeys pass should their shared infrastructure be used for the other seven.
