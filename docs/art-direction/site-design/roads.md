# Six roads in Mere County

## Briefs

- **High Pass**. A weather observer’s stone bothy hugs the inside of the climb. The three cups of an anemometer rise clear of the gable and the last two panels of a timber snow fence step into the slope.
- **West Reach Tunnel**. Two great circular fan grilles peer over the cutting wall on the approach to the east portal. A service ladder and two downturned vent hoods explain the building’s purpose before the driver enters the dark.
- **Dunwich**. A double-sided ivory clock hangs above a market canopy on a street of tall masonry blocks. The hands and hour batons read against the deep shop shadows from either end of the street.
- **The Narrows**. A scarlet triangular daymark stands high on a bleached, braced timber tripod. A short line of old concrete shoes disappears down the turf towards the sound.
- **Crescent Water**. An octagonal shelter frames a small clearing through cream timber arches. The low, flared copper roof catches a patch of grey sky. From the drive, one sees straight through to an empty curved seat.
- **Crosstown Hill**. A narrow fire station fills a break in the terrace. A square hose-drying tower rises over two faded red folding doors. The doors are closed and the high drying vents stand open.

These are optional places on the [existing map](../../../src/map-destinations.js). Keep both game modes deserted, preserve the [V6 memories](../../../src/narrative/reach-memory.js) and leave navigation, story timing and lighting pools alone. No people, new clues, traffic or animated machinery.

## Construction notes from the references

The [six-frame concept](roads.webp) establishes the silhouettes. The bothy photograph (`bothy-0`) shows the rough gable continuing into a single broad chimney. Align the stack with that end wall, run the slate courses past it to a slight overhang, and use a small divided window. The promenade shelter (`tower-1`) has light-coloured pierced brackets, a broad eave, raised roof seams and a dark seat below. Open the fretwork to the sky and leave the seating visible. Retain the octagon and green copper from the concept. Keep the long setbacks and closed market footway clear in the actual county.

The hose tower photograph (`fire-0`) puts the vented brick tower tight against the lower appliance hall. Recess the dark openings in the shaft, carry its vertical corner piers to the eaves and place the small aerial over the tower. Retain the concept’s paired folding doors.

The real navigation marker (`marker-1`) shows a wide triangulated base and uninterrupted sky between the spars. Use crossed lower stays, a continuous tie at the balcony, and open gaps between the red dayboards from the concept. Preserve the concept’s point-up profile.

The street clock photograph (`clock-1`) has a reassuringly heavy bracket with one principal scroll, gilt leaf details and an overhanging cap. Give the pale dial a double rim and a dark pointer. The tunnel ventilation photograph (`vents-1`) shows the vanes set well behind a deep housing. Keep those curved blades a dull oxide colour, barely visible through the iron grid.

## Survey and setting out

The [county atlas](../../../tools/world/read-atlas.mjs) supplies centreline stations. Offsets in metres use [roadStation](../../../src/narrative/turnouts.js) with positive to the left of increasing index. Crosstown uses [avenueAt](../../../src/crosstown.js) and the same left convention. The point on the map stays where it is. Set the scenery a little along the road so it appears through the windscreen.

The transforms below are world X, Y, Z and yaw in radians. Local Y is up, local −X faces the road and +Z runs with increasing station except at West Reach, where it runs west towards the arch. The coordinates use the centre of each footprint, except Dunwich which uses the front plane of the masonry podium. Use level thresholds and sink the side walls or separate footings to meet the slope.

| Site | Map address → scenery address | Signed offset | X | Y | Z | Yaw |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| high-pass | regional-148/part-1-1 #111 → #119, 953.76 m | +58.74 | 11495.384 | 144.507 | −6175.672 | 2.675357 |
| west-reach | cross-4-5/part-1-2 #148 → #150, 1221.35 m | −17.00 | 16531.617 | 155.459 | −53038.277 | −1.717928 |
| dunwich | dunwich:east:8/part-8-2 #13 → lot 25638, 72.65 m | +7.16 | 7947.724 | 57.267 | −54782.198 | 1.370044 |
| sound | peninsula-sound #20 → #33, 164.97 m | +17.00 | −31548.745 | 20.313 | −8161.076 | 2.972200 |
| crescent | peninsula-crescent #20 → #42, 209.96 m | +53.50 | 5700.619 | 129.983 | −41142.620 | −2.370973 |
| crosstown | avenue 505 → 530 m, mere-city:east:8/part-11-2 | +20.00 | −7758.219 | 43.809 | −21424.459 | 1.605465 |

The ground ranges below come from [World.groundHeightAt](../../../src/world.js) across the indicated rectangular envelopes, sampled every 0.5 m along and 0.25 m across. The gaps to pavement use the nearest centreline less half its actual width. All five freestanding envelopes sampled dry. See the checks below for dimensions and clearances after export.

The bothy origin sits 936 mm above the regraded ground. Its lower doorstep is 876 mm below that origin. The Crescent shelter uses the new bank surface datum.

The transforms above include the new shoulders at High Pass and Crescent Water. For both, the original foundation survey and briefs below predate the [woodland approach study](discovery.md). Use the new road benches for setting out.

## Original site plans

### High Pass

From #111 the weather station lies 73 m ahead, almost straight through the bend. Keep the downhill valley open. Behind the uphill rail reserve 14 m along by 7.4 m deep for a 7 × 4.8 m bothy, an open lattice mast about 10 m high and two short raked fence panels. Present the steep slate gable to the approach. Return the eaves over an oxblood boarded door, recessed stone jambs, shuttered casement and galvanized gutter. Use wet grey rubble, pale coping, a dark chimney and iron ties.

Ground ranges from 131.88 to 135.69 m at the samples. Carry the front foundation down below 131.88 m and return it into the slope. Let the uphill wall retain the earth. Keep the mast feet on that wall or deep piers. Even the outer envelope stays 8.2 m beyond the edge of the 8.2 m road.

### West Reach Tunnel

Approach west from #160. The fan house sits on the driver’s left, 32 m before the [east portal at #146](../../../src/west-reach-scenery.js). Keep the original stone ring and the bright arch opening in full view. Fit a 10 × 5 m plant room into a 12 × 7 m envelope. Turn the paired circular intake grilles towards the road, with heavy radial ribs, dark recessed vanes, an end ladder with hoops and two weathered steel elbow vents breaking the roofline. Use board-marked damp concrete, dark galvanized mesh and rust at the fixings.

Ground rises from 153.14 to 158.36 m across the envelope. Step the retaining base into the cut and set the main roof above the high bank. Leave at least 8.9 m beyond the 9 m road. The plant room stands clear of the arch, portal wing walls, lamp run and existing stop at #288.

### Dunwich

Use the north-side market frontage on [masonry lot dunwich:lot:25638](../../../src/county-building-massing.js), 34 m up the street from #13. Place the clock at local lot X +10 m, Z −11.925 m, the existing face of the two-storey podium. Hang the 1.65 m dial perpendicular to the street above an 11 m run of shallow pitched glazing. Give the dial two faces, raised hour batons, dark hands and a fine brass bezel. The iron scroll bracket and canopy ribs share a weathered bottle-green finish.

Anchor into the wall and upper setback with tie rods and plates. Keep the existing shop doors, signs and shutters below. Limit projection to 2 m and keep all parts above 4.1 m over the footway. The face begins 3.55 m outside the 7.2 m road, leaving over 1.5 m horizontally at maximum projection. No ground supports on the pavement.

### The Narrows

Look from #20 to the falling coastal side, 65 m ahead and 14° left. Set the roughly 11 m tripod in a 12 × 8 m envelope. Offset one leg towards the road to expose the cross-bracing. A triangular lattice of faded red boards faces seaward. Its open back, white uprights, tar-dark diagonals, climbing rungs and narrow inspection balcony remain visible from the car. Leave space between the legs for a glimpse of the slope beyond.

Ground varies from 19.42 to 20.79 m. Extend each battered concrete shoe independently into the turf, with a few short abandoned stubs towards the lower edge. Preserve the coastal rail and horizon. The envelope clears the 7.6 m road by 9.1 m and stays well ahead of the first [V6 bay at #215](../../../src/narrative/turnouts.js).

### Crescent Water

The destination marks a wooded mountain bend. The lake is out of view here. From #20 the shelter sits 48 m ahead, about 9° left. Keep a 10 × 6 m envelope, with the open octagon slightly towards the approach where the ground is level. Set a 5.6 m flared roof above slender cream timber posts, fretwork arches, a dark slatted bench and a central finial. Use oxidised copper seams, damp limestone treads and muted green trim.

The ground runs from 117.53 to 119.80 m and climbs sharply at the far corner. Let the terrace steps face the low end and bury the rear stone skirt in the rise. Keep the open sightline through the shelter and leave the neighbouring regional-64 corridor untouched. The minimum sampled gap to the 7.6 m road is 8.2 m.

### Crosstown Hill

Look east from avenue 465 m towards the crest. Between [flats 10259 and shops 10261](../../../src/crosstown-history.js), centre a 10 × 10 m envelope on the north side of the avenue. The gap between the two 32 m frontages is about 28 m. Recess the hall slightly behind the established frontage. Turn two folding appliance doors towards the avenue. Offset a 15 m square-section tower to one side, with a louvred lantern, slate hips, thin aerial, warm cream string courses, soot-dark brick and red oxide metalwork.

Ground varies from 42.65 to 44.75 m. Step the plinth downhill and make the lower door thresholds meet their own sills. Keep the forecourt empty. The front edge clears the 15.4 m avenue by 7.3 m. Preserve the existing [tree line, wires, stop and poles](../../../src/crosstown-street.js), especially the pole near 524 m on the opposite verge. Keep the roof and drying vents readable above the trees on the climb.

## Implementation checks

The [Blender source](../../../tools/site_design/roads.py) and [placement data](../../../src/road-site-anchors.js) use the same local axes. The [export test](../../../tests/road-site-anchors.mjs) loads the six compressed meshes and samples 187 points per bounding rectangle against the road survey. The smallest measured gaps are below. The clock also clears the footway by over 4.1 m vertically.

| Location | Triangles | Paved edge gap | Existing protection |
| --- | ---: | ---: | --- |
| High Pass | 5,012 | 51.22 m | Guardrail |
| West Reach Tunnel | 7,012 | 9.20 m | Stone verge wall |
| Dunwich | 6,224 | 1.57 m | Overhead mounting |
| The Narrows | 3,176 | 10.82 m | Guardrail |
| Crescent Water | 5,084 | 46.74 m | Guardrail |
| Crosstown Hill | 5,156 | 7.28 m | Separate hall and tower collision boxes |

The first survey put tree trunks inside the bothy and fan house. The [surface cache](../../../src/county-surface-context.js) now reserves footprints only in nearby buckets and still allows grass underneath the open daymark. Repeating the check found no tree roots inside any exported rectangle. Ordinary terrain materials retain their original road distances.

All [twelve local Jolt runs](checks.json) passed the six sites in both directions over roughly 120 m each at a target of 45 km/h. No run registered an impact, scrape or recovery. The [longer Crosstown test](../../../tests/crosstown.mjs) passed six avenue drives and 32 corner drives. The [road-only test](../../../tests/road-only.mjs) and [surface checks](../../../tests/county-surface-context.mjs) passed. These tests measure vehicle motion and geometry. Visual comparison with the concept uses separate running-game captures.
