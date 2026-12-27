# Elsewhere · Sites of Mere County

[Phone field guide, 24 pages](Elsewhere-Site-Guide.pdf) · [Editable Blender project](Mere-County.blend) · [Photo sources](photos.md) · [Test record](../../story/QA_REPORT.md#sites-of-mere-county)

**[Getting off the main road](arrivals.md)** · [Phone guide](Visitor-Drives.pdf) · [Twelve campus drives](arrival-campus.md) · [The sign changes from the cockpit](arrival-signs.md)

**[The turn you almost miss](discovery.md)** · [Approach film](approaches/approaches.mp4) · [Parking tests](parking.md) · [Current surveys](drives/sightlines.json)

## Through the windscreen

The original 24-page guide and the photographs below document the first site build. See [the current approaches and booth position](arrivals.md#the-revised-cinema) for the latest plan. The new visitor terrace changed where a projectionist could work without obstructing the screen.

Greyhaven has two landmarks that belong together. The bright rectangle is the empty screen. The dark timber box on the slope is where the projectionist worked. The hillside explains why the little building needs concrete piers of different lengths.

**Previous approach**

![Earlier game view on the coastal approach to Greyhaven](../../story/evidence/wr4-approach.jpg)

**Revised approach**

![Revised outdoor cinema from the same approach in the desktop game](desktop/cinema-approach.jpg)

**At the bay**

![The last film on the weathered cinema sign](desktop/cinema-sign.jpg)

**The gate seen from the parking strip**

![The break in the wall leading to the walking aisle](desktop/cinema-gate.jpg)

**Looking uphill from the seats**

![Desktop game view of the raised booth and its external stair](desktop/booth.jpg)

A first reader recognised the booth from the benches but mistook the distant screen for a billboard. The [follow-up study](marquee.webp) led to a taller enamel heading on the original posts. The two surviving lines still advertise *The Long Afternoon*. We moved the seats 80 cm away from the stairs, cleared the cross aisle and moved the maintenance walkway to the back of the screen. A second reader recognised the cinema and the correct parking bay. They could not see a clear pedestrian gate. We raised the gate and replaced the bars with timber slats. The booth stair now has returned handrails and a full landing guard. Recognition at road speed remains open.

### The red house

[Earlier game frame](../../story/evidence/wr2-cottage.jpg) · The doorway sits under its own small truss. Rain pipes, a letterbox and chimney pots only appear when the house itself returns.

![The red house behind its roadside wall](desktop/cottage.jpg)

### High Pass and West Reach

The mast belongs to the weather shelter. The fan house belongs to the tunnel. Both are silent. We moved the vegetation back where trees had grown through the new buildings.

![The stone bothy and wind instrument in the passing mist](desktop/high-pass.jpg)

![West Reach air intakes in the cut above the road](desktop/west-reach.jpg)

### Mere Lantern Wharf

![Foreground and harbour in the running game](desktop/keeper_pier.jpg)

The new views above are desktop game renders from a QA save, with positioned inspection cameras, Chromium WebGPU and software graphics at 1024 × 576. The earlier screenshots have different resolutions. These frames show geometry and composition. They cannot establish hardware frame rates or motion quality.

## What each team built

The four teams started with a brief and a measured plan for each set of sites. Each reviewed an ImageGen board and built the forms in Blender after looking at [real photographs](photos.md). The revision at the cinema went through the same process. The 18 original map destinations and the seven specific story settings share the existing county. Greyhaven and Orchard remain separate outdoor cinemas.

These links open the **geometry review**. The review combines the new meshes with game components where available, under simple inspection lighting. It omits much of the terrain, neighbouring buildings, planting, weather and surface treatment. A wall-mounted piece such as the Dunwich clock appears alone.

### Public works

[Brief and plan](works.md) · [Concept board](works.webp) · [Blender source](../../../tools/site_design/works.py)

- [Mere Lantern Wharf](models/keeper_pier.jpg) has an open lattice crane with a visible cable drum and hook above the quay.
- [North Meridian Observatory](models/north_observatory.jpg) gains a curved instrument hall roof with glazed ends, a loading canopy and rain heads.
- [Last Mile Survey Terrace](models/last_mile_overlook.jpg) frames two large graduated sights against the valley.
- [Stillwater Gauge House](models/reservoir_steps.jpg) has twin sheaves, a braced winding head and a smaller gantry over the intake.
- [Hollow Relay Station](models/relay_garden.jpg) carries horn antennas, service platforms and waveguides.
- [Return Crossing](models/echo_underpass.jpg) has an empty control room above the toll islands.

### Community

[Brief and plan](community.md) · [Concept board](community.webp) · [Blender source](../../../tools/site_design/community.py)

- [Blue Hour Baths](models/blue_hour_lido.jpg) has two rounded wind shelters above the arcades.
- [Mere Departure Court](models/departure_court.jpg) has a station clock hung clear of the carriageway.
- [The Old-Growth Grove](models/hollow_grove.jpg) shelters its bench beneath a split-board roof.
- [Orchard Picture Field](models/orchard_screen.jpg) retains the open-air screen, now with stepped fins, stairs and an exposed rear gallery.
- [Sad Hill Cemetery](models/sad_hill.jpg) keeps its gate leaves folded against the stone walls.
- [Morrow Winter Garden](models/winter_conservatory.jpg) has raised roof ventilators, glazed gables and copper gutters.

### Roadside

[Brief and plan](roads.md) · [Concept board](roads.webp) · [Blender source](../../../tools/site_design/roads.py)

- [High Pass](models/high-pass.jpg) has a weather mast, snow fence and stone bothy.
- [West Reach Tunnel](models/west-reach.jpg) has a fan house above the cut.
- [Dunwich](models/dunwich.jpg) has a market canopy and double-faced clock.
- [The Narrows](models/sound.jpg) has a scarlet navigation mark on a triangulated frame.
- [Crescent Water](models/crescent.jpg) has an octagonal lookout with a copper roof.
- [Crosstown Hill](models/crosstown.jpg) has a fire station with a tall hose-drying tower.

### Story settings

[Brief and plan](reach.md) · [Concept board](reach.webp) · [Cinema revision](marquee.webp) · [Blender source](../../../tools/site_design/reach.py)

- [Greyhaven Picture Field](models/cinema.jpg) has a projection booth, screen truss, access ladder and marquee hardware. The field remains drivable in both modes.
- [Red house](models/house.jpg) gains its pitched hood, flues and rainwater fittings.
- [Photograph case](models/photograph.jpg) protects the original print behind a lock, hinges and folded metal cap.
- [Recruitment stop](models/recruitment.jpg) has a slatted windbreak, ribbed roof and narrow seat back.
- [Research annex](models/meridian.jpg) has air intakes, aerials and electrical cabinets.
- [Headland board](models/tourism.jpg) gains new support channels and an edged frame.
- [Fenwick board](models/fenwick.jpg) has a rear working platform and guarded ladder.

## Rebuild and review

Open [Mere-County.blend](Mere-County.blend) in Blender 4.3 or newer. Select a site by name in the Outliner and frame the selection. Each object contains the new work in metres. In Edit Mode, hover over a part and press L to select its connected geometry. The Blender layout separates the sites for editing. Placement, terrain, old buildings, prints and lighting remain in the game. To keep a change on the next automated rebuild, edit that site's function in the [source modules](../../../tools/site_design).

Run from the repository root with Blender 4.3.2. Rebuilding writes the library, compressed GLBs and [measurements](measurements.json). The inspection tools use Playwright, Chromium, esbuild, ReportLab, DejaVu and ImageMagick.

```sh
blender -b -t 3 --factory-startup --python-exit-code 1 -P tools/site_design/build.py
node tests/site-details.mjs
node tests/road-site-anchors.mjs
node tests/community-site-clearance.mjs
node tools/site_design/contact.mjs
VITE_STORY_QA=1 npm run build:game
OUT=artifacts/sites/desktop PLATE_WIDTH=1024 node tests/story-v6-props.cjs --desktop cinema-approach cinema-sign cinema-gate booth cottage high-pass west-reach keeper_pier
```

Check the frames in `artifacts/sites/desktop` and `artifacts/sites/contact` before replacing the approved frames in this directory. Rebuild the PDF with `python3 tools/site_design/fieldbook.py`. The source project, images, review scripts and PDF remain outside the published game.
