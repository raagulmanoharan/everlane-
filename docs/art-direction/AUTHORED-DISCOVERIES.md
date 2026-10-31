# Mere County Night Survey — authored destinations, second edition

The survey contains ten fixed, bespoke destinations. A seed selects their addresses and useful terrain context, not a different arrangement of architectural parts. Each site exists at most once per world. Ordinary procedural towns and countryside remain between them.

The second edition separates **a clue, a journey, and an arrival**. Advertisements and maps belong elsewhere in the county. The destination is reached on a 460–720 m winding detour and has enough land, height and architectural mass to feel like a real institution. Human-scale fixtures remain human scale: normal doors, 1.05 m rails, 2.1 m benches and ordinary lamp posts. No complete miniature scene is uniformly enlarged.

## References and existing assets

The new ImageGen reference was generated and inspected before modeling:

`/workspace/generated_images/exec-cf497609-c2cf-4c1d-8f68-9aa84d6b9d8b.png`

Its eight frames establish an offshore lighthouse seen from a land terrace, a large patinated observatory with a deep windowed masonry drum, a tall reservoir gauge with buttressed service galleries, a ribbed conservatory with long glazed wings, a huge departure canopy with visible roof trusses, large radio dishes/lattice structures, monumental cliff survey frames, and a rusted uncanny advertisement encountered away from its subject. It is a concept sheet, not a gameplay screenshot. The older ten-panel reference remains useful for bath, drive-in and toll furniture, but its small destination footprints have been superseded.

Reused assets and systems:

- The original 24-panel Mere County print archive, enamel-blue/vermillion/amber palette, survey stakes, paired cups, cafe maps and public return boxes establish continuity.
- Existing granular asphalt, concrete, gravel, masonry, wear shaders, fog, snow and practical-light pools remain shared.
- Existing native EZ understory plants populate explicitly planned beds and margins. New destination roots expose local `authoredPlants` points; the world converts these to world coordinates and adds them to the owning terrain chunk so normal LOD/release behavior applies.
- Offline Building Tools GLBs are reused at their original scale as meaningful annexes: records wings at the observatory, overlook, relay and crossing; mall wings at the terminal and bath; a chapel/estate annex behind the winter garden. These are the existing MIT-licensed `ranjian0/building_tools` exports, pinned and recorded in `landmark-catalog.js` / `LANDMARKS.md`. No new network assets, Blender runtime or dependencies are shipped.
- `landmarks.cloneAsset(kind, stage)` returns only a shared-geometry model clone plus local catalogue collider boxes. It does not add another generic campus, sign or parking pad. Shared annex geometry remains owned by the landmark kit.

The new hero forms are modeled from the new reference with fixed dimensions, ribs, galleries, structural supports and normal-sized facade details. The dome, dishes, long trusses and shore architecture are not enlarged GLB houses.

## Fiction and visual restraint

The county once maintained a **Night Survey** linking navigation, weather, water, transport and public gardens. Its practical systems still function in isolated fragments. Nothing states what happened to the inhabitants. There are no inhabitants, animal encounters, moving silhouettes, voices or crowd ambience.

A blue route plate, a displaced vermilion registration disc, paired amber lamps and an incomplete survey diagram repeat across ordinary objects. A reassurance feels a little too certain: *The level is normal.* A promise remains unresolved: *Reserved for tomorrow.* This should reward noticing rather than announce a supernatural attraction.

Use pale weathered masonry, patinated metal, dark window recesses, granular ground and irregular planted shoulders. Show how a structure stands up: pier piles, arcade piers, dish lattice, canopy braces, gutters, service cabinets and physical access. Geometry must not leave an unsupported slab, a floating facade or a road that ends at a wall. Lighting uses emissive practicals and the game's existing pools; no new realtime light or reflection camera is introduced by this renderer.

## Authored scale and composition

All dimensions below are metres. Local +Z leads away from the final entrance; the site origin is the composition centre. Catalogue `width/depth` reserves the whole campus rather than the hero building alone. `forecourt` is the actual arrival/turning area. The approach winds outside the footprint and arrives tangentially at its central gate.

| Survey | Campus / detour | Fixed architectural composition | Main photograph |
| --- | --- | --- | --- |
| NS-01 Mere Lantern Wharf | 180×240 / 620 m | A 68 m tapered lighthouse and normal-sized gabled keeper house stand on an offshore island. A 112 m pile-supported service pier links them to a broad **land** viewing terrace and parking court. Vehicle bollards prevent treating the narrow pier as a car road. | Stop on land; foreground weathered rail and soil beds, long wet pier, lighthouse lantern above dark water. The tower is distant but genuinely tall. |
| NS-02 North Meridian Observatory | 220×210 / 560 m | A 56 m diameter patinated dome sits on a 22 m masonry drum with three window bands, raised meridian slit guides, latitude rings and forty structural ribs. Normal-sized records annexes and low connecting galleries establish institutional scale. | The dome appears above an empty field; follow the curved approach into the forecourt. Frame its mass beyond ordinary bollards and windows, not a giant sign beside the entrance. |
| NS-03 Last Mile Survey Terrace | 170×160 / 680 m | Two asymmetrical 26 m / 19 m concrete survey frames stand above a wide terraced overlook, fixed sighting rings, a red emergency cabinet, railings and a modest records/weather annex. | A terrain drop beyond the rail is essential. Use one frame to hold the distant coastline or valley; the second sits off-axis. |
| NS-04 Stillwater Gauge House | 190×220 / 640 m | A 46 m gauge tower stands above the reservoir on a supported service platform. Four arched galleries, buttresses, pipes, tall gauge marks and a wide pump hall make an actual waterworks. Cars remain on the land apron. | From the land edge, water separates the tower from its reflection and the arches recede towards the shore. |
| NS-05 Orchard Picture Field | 240×220 / 480 m | An 82×42 m blank screen has rear trusses, foundation feet and a field of sixty human-scale speaker posts. A projection building, small ticket booth, clear drive aisle, grass/soil margins and old parking traces create a recognizable abandoned drive-in. | Park in a former audience row. Small speaker boxes emphasize the scale of the empty screen and missing crowd. |
| NS-06 Mere Departure Court | 220×200 / 520 m | A 150 m civic canopy uses repeated structural columns, splayed supports, roof trusses and narrow roof-light strips. A 142 m hall, normal doors/benches, clock tower and a licensed retail annex sit behind it. | A car-height photograph under the long canopy compresses the rhythm of empty bays and practical lights. The vehicle loop remains open. |
| NS-07 Hollow Relay Station | 180×180 / 720 m | An 82 m lattice mast, a smaller secondary mast, 32 m / 24 m diameter shallow parabolic dishes with real front/back faces and rear ribs, engineering offices and grouped cabinets occupy an upland service yard. | Dishes rise above normal office windows while the high mast disappears into mist. The drive climbs before revealing the installation. |
| NS-08 Blue Hour Baths | 210×190 / 460 m | An 86×54 m dark basin, stepped spectator terraces, ladders and a long changing-room arcade form an old municipal bath. A reuse of the existing retail/hall mesh reads as its annex. | From upper parking, rail and terrace tiers lead down to cyan practicals above empty cubicles. The car cannot enter the basin. |
| NS-09 Return Crossing | 200×220 / 580 m | A 146 m transport canopy spans several normal-sized booths, raised islands and clear central lanes. Deep roof trusses, splayed columns, tube-letter RETURN signs and a service archive complete the site. | The wide empty passage beyond the lit booths should invite a cautious drive-through, not appear to be another fake flyover. |
| NS-10 Morrow Winter Garden | 230×210 / 640 m | A 48 m glazed rotunda rises to approximately 44 m with forty ribs and multiple horizontal rings. Two 50 m wings, a separate entrance volume, human-scale warm rooms, large winter beds and an old estate/chapel annex make a substantial conservatory. | Cool glass and dark frames contain small warm rooms. The entire dome must not glow like an opaque orange lantern. |

The catalogue preserves each stable ID and authored building grammar. Hero heights and footprints guide siting and QA; render models determine the exact silhouette. Rotating an annex is allowed; scaling all its doors and balconies into giant objects is not.

## Shore contract

`waterLayout` is the single source for shore grading, visible water, island support, pier collision exemptions and vehicle stops. Water level and deck values are relative to `plan.y`.

For the wharf:

- Ground remains dry/level through `shoreZ=-23`; the shore descends over the following 18 m, never before the car barrier.
- Water is at -2.4 m in a broad basin centred `(0,135)` with radii `(235,205)` and 12 m bed depth.
- The island is centred `(14,76)`, radii `(25,24)`, top +0.30 m. The lighthouse and keeper house occupy its supported platform.
- Pier rectangle: centre `(0,22)`, width 7.5, length 112, top +0.12, underside -1.0. Its visible piles descend into the bed/water.
- A normal-sized barrier at `z=-29` ends car travel before the pier. The land forecourt/viewpoint is centred `(0,-65)`, 78×36.

For the gauge house:

- Dry land continues through `shoreZ=5`; the descent begins behind the vehicle barrier at `z=0`.
- Water is at -4.8 m in a basin centred `(0,145)`, radii `(250,200)`, bed depth 16 m.
- A 7×48 m service pier centred `(20,24)` joins the 22×24 m gauge platform centred `(20,48)`; both tops are +0.12 m.
- Main vehicle viewpoint is centred `(-12,-52)`, 100×44. Service galleries/tower are pedestrian infrastructure beyond the stop.

Water may extend beyond the reserved architecture footprint; its terrain/vegetation exclusions must extend with it. The parent integration owns the actual basin, land blending and water queries. A visible deck and its collider must agree, and no valid supported platform should trigger water recovery.

## Clues separate from destinations

A giant advertisement is a separate world object with its own placement, collision and streaming owner. `build(plan)` never inserts one into a destination. `buildBillboard(clue)` uses its own origin `(0,0)` and faces local -Z. The world positions it well away from the destination and its gate, typically 600–1,600 m from the junction on a suitable open road segment. It needs dry grounded posts, sightline clearance and an actual explanation for a maintenance apron; no board stands in a village garden or bridge landing.

Each subject keeps a unique print composition on a shared 1024² atlas:

- Wharf: lighthouse within displaced survey rings — **THE SHORE REMEMBERS**.
- Observatory: star chart with a blank registered patch — **ANOTHER CLEAR NIGHT**.
- Overlook: a frame held within a pale empty landscape — **A VIEW TO KEEP**.
- Reservoir: calibration scale intersected by one water line — **THE LEVEL IS NORMAL**.
- Drive-in: three mismatched empty chairs — **RESERVED FOR TOMORROW**.
- Terminal: an incomplete clock — **THE NEXT ONE IS YOURS**.
- Relay: displaced reception rings — **YOU ARE WITHIN RANGE**.
- Baths: a ladder descending into a dark rectangle — **THE WATER IS WAITING**.
- Crossing: an ordinary door without its house — **YOU ARE EXPECTED**.
- Garden: a single pressed leaf — **SOMETHING IS STILL GROWING**.

These boards have structural post bracing, rear frames, a catwalk, maintenance ladder and small practical fixtures. They share a county print history, not identical art. Printed motifs may depict ordinary objects without adding inhabitants to the world.

Small maps belong at existing cafes, notice boards, bus shelters and overlooks, using the original discovery host logic. The shared map is labelled **schematic / not to scale**; actual direction text uses resolved world anchors. A small final blue plate may confirm the turn. Do not put the complete clue chain, billboard and map kiosk together at every gate. Do not show all destinations as compulsory quest icons before discovery.

Fine story details such as dated tickets, matching inspection serials and individual lost-property notes remain additions only when their physical objects are actually implemented and photographed. A catalogue sentence is not an implemented Easter egg.

## Navigation and integration API

Identity is `(worldSeed, authoredVersion=2, siteId)`. The path and anchor must remain deterministic under unload/revisit/query-order changes. Shared directions resolve that identity rather than copying one random runtime coordinate. Return directions describe the real junction, side and detour length. The pause journal owns sharing; no menu is added to the instant-camera finder.

Renderer exports:

- `build(plan)` → shared-geometry destination instance at `plan.x/y/z/angle`.
- `collidersFor(plan)` → the same local structural boxes used by its authored model. Boxes may include `rotationY` for annexes.
- `buildBillboard(clue)` / `billboardCollidersFor(clue)` → separate remote advertisement; `clue.siteId` identifies its subject.
- `mapMaterial` → one shared printed county schematic for existing clue hosts.
- `root.userData.authoredPlants` → local native-plant positions in explicit beds/margins.
- `dispose()` → release kit-owned template buffers/materials/textures. Shared landmark GLB buffers remain owned by the landmark kit.

The world owns contextual siting, winding paths, ground/shore grading, scene streaming, clue host selection, collision transforms, journal and share links. The renderer owns architecture and ordinary local fixtures. A single plan must supply both physical access and visible ground treatment.

## Bounded cost and verification

A maximum of ten destination and ten billboard geometry templates is retained. Scene instances share the same buffers; they expose no owned geometry for chunk retirement. `collidersFor` builds a template at most once and rendering reuses it, eliminating the old generate/dispose/generate preflight cycle. Revisit does not regenerate architecture or fetch a model.

The final shader-checked isolated pass with real licensed annexes measured:

| Site | Triangles | Material draws |
| --- | ---: | ---: |
| Wharf | 11,758 | 11 |
| Observatory | 53,008 | 27 |
| Terrace | 10,786 | 16 |
| Gauge house | 11,100 | 12 |
| Picture field | 15,824 | 12 |
| Departure court | 28,962 | 19 |
| Relay | 24,406 | 20 |
| Baths | 16,796 | 20 |
| Crossing | 21,676 | 18 |
| Winter garden | 39,470 | 18 |

These counts exclude terrain, native vegetation and the car. Two shared graphic textures and twenty owned materials serve all destinations and boards; no new realtime lights, shadow maps, reflection views, postprocessing passes or runtime model generator were added. The authored template buffer audit measured approximately 11.65 MB before the separately owned, already-loaded GLB buffers. Hard per-site review limits are 85k triangles and 40 draws. This is a resource bound, not a measured desktop GPU frame-rate guarantee.

All ten isolated models and a remote billboard rendered with zero browser/shader errors. Model tests check entrance width, central crossing clearance, exact water/deck contracts, vehicle stops, separate billboard origin, shared geometry identity and bounded cache bytes. Overlapping gravel/concrete/asphalt surfaces were assigned slightly different heights after the isolated review exposed z-fighting stripes; paint sits above asphalt.

Final acceptance requires actual gameplay captures from the journey, land parking/viewpoint and close architectural detail; remote advertisements should be photographed separately. Inspect wharf water separation, support contact, long detour joins, clear turning room, annex foundations, native planted beds, absence of grass in driving surfaces, persistent return addresses and loading transitions. Keep at least one nonsnow wet-night capture so snow does not conceal surface defects. A concept image or isolated model does not prove the complete approach/landscape is finished.
