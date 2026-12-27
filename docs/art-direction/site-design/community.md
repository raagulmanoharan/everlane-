# West Reach community sites

## Design briefs

Read each site from a driver's eye in soft grey coastal rain. Keep the grounds deserted, the fittings unlit and the material wear local to joints, run-off and handling. The six designs have no new dialogue, instructions or story props.

**Orchard Picture Field** (`orchard_screen`). Make the first view from behind the drive-in as memorable as its blank face. A full-width steel maintenance gallery, two stepped cinema fins and a faded oxblood coping give the weather-streaked screen a distinctive silhouette. Looking back from the audience road, keep the little wired speakers lost in long grass and the pale sheet entirely clear.

**Mere Departure Court** (`departure_court`). Put a double-sided station clock in the mouth of the immense bus shed. Its deep ivory dial hangs from a girder between the first two central columns. Slim suspended bay boards and fluted green fascias lead the eye outwards. The wet boarding lanes below remain empty all the way to the red door heads.

**Blue Hour Baths** (`blue_hour_lido`). Complete the old municipal lido with two shallow, curved-end sun terraces on the changing block roof, one each side of the high dive. Recessed sea-green louvres, cream concrete brows, stepped windbreaks and tubular rails recall a seaside promenade. The diving slabs, shuttered arches and rain puddles on the stripped pool bed stay visible.

**Morrow Winter Garden** (`winter_conservatory`). Give the glass wings the construction of a working Victorian range. Two long ranks of raised ventilators, ribbed end gables and green copper gutters step down from the great dome. Open slats and edge-on ironwork leave daylight visible through the glazing.

**The Old-Growth Grove** (`hollow_grove`). Keep the wet oak, ash and pine canopy dominant. Shelter the existing bench under one low, asymmetrical timber roof with a short split-board windscreen. Exposed knee braces, uneven grey shingles and green staining at the feet suggest a county forester built it from local wood. No monumental entrance or sculpted trunk.

**Sad Hill Cemetery** (`sad_hill`). Show that the gates have been left open for years. Two battered, bowed iron leaves have folded out along the low limestone walls. One has lost pickets and sagged. Heavy strap hinges, broken lime caps and the uninterrupted gap between the stone piers frame the long gravel avenue and the rings of wooden crosses.

## Site plans

All positions are site-local **(x, y, z)** in metres, y up, with y = 0 at the site datum. Front elevations face −z. Dimensions below are design targets over the existing [buildings](../../../src/authored-discovery-scenes.js), [interiors and fittings](../../../src/patrol-landmarks.js) and [streets](../../../src/authored-campus-layouts.js). Road offsets use the nearest edge of the released journey surface, sampled with `nearestJourney` on the [county atlas](../../../tools/world/read-atlas.mjs) at revision `ce803dcb`. See the geometry checks below for measured clearances after export.

### Orchard Picture Field

* From (0, 1.4, −76) keep the face at z = 81.377 and the central 8 m aisle open. From (85, 1.4, 125) read the ironwork against the sky as the road curls behind the screen.
* Fit the folded metal cap to (0, 43, 82), running x = −41…41. Step the two narrow flank blades from y = 32 to 46.6 outside the sheet, |x| = 41…42.8. Use chipped cream enamel returns and a recessed red stripe.
* Bracket a service gallery at y = 40.3, z = 82.8…84.4 to the rear trusses at x = −38, −19, 0, 19, 38. Include a perforated toe strip, 1.1 m rails and diagonal outriggers. Keep all supports on steel, clear of the projection face and at least 5.3 m back from the z = 72 road edge.

### Mere Departure Court

* Looking from (0, 1.4, −64), align the clock centre (0, 8.9, −35.4) between the x = ±10 columns. Fit a 4.9 m outside diameter drum with raised rim, aged ivory dials, dark batons and two metal hands on each face. Expose the rear dial from the (53, 1.4, −16) parking spur.
* Anchor two hangers to a fascia spanning the canopy front at y = 12.3, z = −36.7, x = −75.5…75.5. Repeat short runs of bottle-green folded sheet between the truss ends. Hang six 5.2 × 1.35 m enamel bay boards at (±20, 8.8, −32), (±40, 8.8, −32) and (±60, 8.8, −32).
* Lowest clock rim y = 6.45 leaves more than the required 5.4 m over the main road. Keep the clock and signs clear of the canopy lights at z = −30, the central aisle and all door hardware.

### Blue Hour Baths

* From (0, 1.4, −52) frame the dive between two terraces. From (81, 1.4, −32) show the rounded end and shadows beneath the coping. Leave |x| < 12 free above the main sign, both diving slabs and the empty pool.
* Seat the two pavilions on the existing roof at y = 14.875, |x| = 12…67 and z = 56.4…65.4. Line the supports up with the 12.4 m arcade rhythm. Turn the cream brows around the outer corners in a 3 m radius. Set louvred backs at z = 63 and roof undersides at y = 18.2. Raise stepped fins at the inner ends to y = 19.8.
* Fix the low steel rails to the roof. Let rain streak from joints down the cast edge. All additions sit over the changing rooms, more than 32 m from either side street, clear of the filter tanks and pedestrian galleries. Preserve the dark, dry basin with its existing puddles.

### Morrow Winter Garden

* Approach (0, 1.4, −72) on the long axis. Keep the full outline of the 48 m rotunda and the three entry doors. Use the outer view from (106, 1.4, −35) for the vent ends.
* Set two ridges on each wing, running |x| = 26.5…71.5 at z = 19.5 and 34.5. Each lantern spans 10 m, with a 12.77 m sill intersecting the existing roof, louvred eaves at y = 14 and a ridge at y = 16.6. Fit principal frames on 5 m centres, tied into every second existing mullion.
* Expose moss-dark copper gutters at the front eave, curved iron knees and narrow broken runs of ridge cresting. Leave most of each roof light open to the sky. Keep |x| < 26 clear of the dome ribs and leave the x = 106 drive-through arcade untouched.

### The Old-Growth Grove

* Approach along the photo spur from (35, 1.4, 76). At the stop (35, 1.4, 58) see the empty [bench](../../../src/old-growth-grove.js) at (41, 0, 63) beneath a weathered timber lean-to opening towards −z.
* Set two braced posts behind it at (40.3, 0, 63.65) and (42.9, 0, 63.65). Sink feet to y = −0.09 on the measured level verge. Confine the slatted back and posts to a single proposed collision box centred at (41.6, 1, 63.65) with half extents (1.45, 1, 0.22). The inner edge sits 1.65 m beyond the 7 m spur. Keep forward braces above head height.
* Cantilever a shingled roof x = 39.9…43.5 and z = 61.9…64.6, falling from y = 2.95 at the front to 2.3 at the rear. Keep the lamp and blue plate at x = 44 clear. Do not expand the graded bay, disturb the native tree placements or encroach on the muddy track.

### Sad Hill Cemetery

* From (0, 1.4, −193) keep the existing 12.1 m [pier opening](../../../src/sad-hill.js) and the full line through to the stone circle. Leave all 5,000 markers, the named headboard and the arena untouched.
* Hang one iron leaf from the outer front arris of each pier at (±7.16, 1.15, −157.46). Fold the leaves back to (±13.1, 1.05, −157.27). Align the lower ironwork with the front of the stone wall. Bow the top rails up to y = 2.05, with one end dropping 0.21 m. Add square hinge plates, rusted diagonal straps and a few missing verticals.
* Set the cracked capstones into the pier tops at (−6.7, 1.62, −157) and (6.7, 1.89, −157). At |x| = 13.1 the ground is −0.057 on the negative side and −0.039 on the positive side. Keep the gate hardware against the existing pier and wall collision volumes, above the sloping soil. No new terrain pad, sign or barrier across the avenue.

## Adjustments before modelling

The [ImageGen study](community.webp) shows the six proposals in order, left to right. It is concept art. These adjustments to the plans follow the study and close inspection of the reference photographs.

* **Orchard.** The drive-in photo shows a plain screen and a functional stair. Use the study's four stepped, ground-bearing fins each side to |x| = 50 and lower the rear gallery to y = 9.4 with a straight flight along it. Add collision to the fins and stair. Keep all bracing on the reverse.
* **Departure.** Use the hanging clock photograph's long, dark hour marks and simple face. Give the heavy drum a bolted steel yoke. Split the station boards into recessed changeable slats and carry the green fascia over the full front.
* **Baths.** The curved glazing of the photographed lido follows its roof edge. Use two compact round pavilions with deep overhangs and louvred drums on stepped plinths. Link them to the outer parapets with cream windbreaks and open metal rails.
* **Winter garden.** The glasshouse photograph shows short raised vents separated by long runs of glazing. Break the ridge into separate louvred boxes, carry the ribs into the gutters and crown the existing drum with an ornamental iron crest.
* **Grove.** Use the waterfront shelter's open sides and the hillside bothy's close, overlapping slate courses. Fit the study's split boarding, through bolts, low mossy roof edge and knee braces around the actual bench. Keep the front open for the vehicle.
* **Sad Hill.** Keep the photograph's fine wrought verticals and small pointed heads. Use the study's warped lower plates and missing ironwork, folding both leaves along the stone walls to keep the full 12.1 m opening.

## Geometry checks

The six [Blender functions](../../../tools/site_design/community.py) export one mesh apiece, with [4,932 to 7,928 triangles](measurements.json). The [clearance test](../../../tests/community-site-clearance.mjs) checks the released county and compressed meshes. All low vertex samples cleared the road edge by at least 1.25 m. An upward ray at the bus court met the clock at 6.45 m. The gate leaves preserve a 12.1 m opening.

The grove's new collision box sits 1.65 m beyond the stopping spur. Orchard's two side walls leave 5.15 m to the cross-aisle and the service stair leaves 6.82 m. Its rectangular collision volume includes the space beneath the flight. These checks cover mesh placement and physical proxies. Game captures and driving checks are separate.
