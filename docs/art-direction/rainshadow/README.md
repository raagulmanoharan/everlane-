# Elsewhere 2.0 · Roads of Mere County

[Open the two-page field map with elevation profiles](Elsewhere-Road-Atlas.pdf) · [Driving tests](timing.json) · [All 15 inter-town routes](journeys.json) · [County audit](audit.json)

![The Narrows, looking along the tidal road after rain](tidal.webp)

## Choose a road

Open **Scenic drives** on the main menu. Both new roads start about 100 m beyond the junction. The original road stays open as a bypass. Turn around and drive back, or click a road on **County map** to continue elsewhere.

| Route | What to look for | Full length between junctions | Path on this build |
| --- | --- | ---: | --- |
| The Narrows | A tidal inlet, a high point opposite the stacks, then the descent to Saw Creek | 6.21 km | `/?route=sound&view=chase` |
| Crescent Water | The west saddle at 211 m, a steep-sided lake, two tributaries and the eastern return | 17.44 km | `/?route=crescent&view=chase` |
| North Meridian | The existing forest climb to the observatory and the separate descent | 2.14 km to the summit from the scenic start | `/?route=meridian&view=chase` |
| Keeper’s Pier | The existing coastal bend around a sheltered inlet | 799 m to the quay from the scenic start | `/?route=keeper&view=chase` |

![The county road system and the two new forks, drawn from the playable geometry](county.webp)

Free drive now rotates through ten starting locations. It remembers the previous seven when browser storage is available. Shared location links and the first visit to Crosstown Hill keep their original behavior.

## Why these roads run here

The reference was the [Olympic Peninsula road map and Lake Crescent detail](https://npmaps.com/olympic/) and the [National Park Service guide to road access](https://www.nps.gov/olym/planyourvisit/gettingaround.htm). US 101 goes around the mountain interior. At Lake Crescent the available shore dictates the line of the road. The western approaches leave the water where the land becomes too steep or broken. Mere County borrows these relationships at its own scale. All the new coordinates are original.

The audit found very little steering on many long grades. The median 400 m section of rural road had just 3.23° of heading variation. Across the county, 868 road sections covering 1,416.95 km now follow revised curves and grades. The builder checks the space between roads, the cost of cutting into either side of the slope, minimum radii by road class and the grade at every sample. Terrain changes include long spurs, deep cuts, a new headland, a lake and four smaller watercourses. The four new spans have 955 m of deck between them.

The street grid, highway spine, measured desert road, existing intersections and all 12 discovery addresses were retained. In developed areas, 1,621 former lots have been opened up along district boundaries, former industrial blocks and village edges. The 31,749 retained parcels keep their IDs, occupied volumes and access. Twenty new signs use the angle at the actual fork and the names of the crossings. The two new routes connect at four existing junctions.

## What the player sees

These are WebGPU chase-camera readbacks in the game, captured at fixed stations in wet weather. The frames show the route during the visual review. The last pass added directional and bridge signs.

| Climbing to the saddle | Crossing Otter Reach |
| --- | --- |
| ![Trees framing a road cutting](switchback.webp) | ![View from the bridge approach](estuary.webp) |

| Above the sea | Coastal approach after the sign pass |
| --- | --- |
| ![High headland](bluff.webp) | ![The Narrows advisory and offshore rocks](entry.webp) |

The first pass boxed in the shore. Lowering the gravel bar on the lake side opened a view across the water. On the saddle, exposed rock and forest now alternate. The barrier remains on the outside of the bend. Water, embankments and bridge decks independently require protection.

| First pass | Revised at the same position |
| --- | --- |
| ![Closed view](first-shore.webp) | ![Open lake view](shore.webp) |
| ![Bare cut](first-switchback.webp) | ![Wooded cut](switchback.webp) |

The older roads changed too. These are early review frames of the new terrain away from either fork.

| Mere Downs | Pine Highway |
| --- | --- |
| ![A steep valley on a county road](downs.webp) | ![The open hills on a wider approach](pine.webp) |

## How often the drive changes

One interval counts once when heading varies by at least 12°, elevation varies by at least 6 m, or the route touches a bridge. The test measures road geometry. It cannot determine how different two views feel.

| Test | Earlier county | This release |
| --- | ---: | ---: |
| Median heading range on rural sections | 3.23° | 21.50° |
| Median elevation range on rural sections | 11.19 m | 11.22 m |
| Complete 400 m rural sections with a change | 79.84% of 3,855 | 92.34% of 3,941 |
| All 15 inter-town trips, estimated 25 s intervals | 76.90% of 1,632 | 81.98% of 1,637 |
| Both new roads in both directions, simulated 25 s intervals | — | 96 of 98 |

The rural audit uses complete intervals on uninterrupted nonurban roads, excluding ramps, junction turns, the separate main highway and short remainders. At 60 km/h each interval lasts 24 seconds. The [302 quieter intervals](quiet.json) are listed by road ID and distance in metres from the beginning of that road.

The [inter-town comparison](journeys.json) covers 652.56 km of shortest legal routes between the six settlements. Shared sections count on each trip. It includes the city grids and main highway. Timing is estimated at 40 km/h in town, 30 on rural junction arcs, 60 on other rural roads and 90 on the highway. Some urban approaches still go as long as 325 seconds without reaching a geometric threshold. The target of a change every 20–30 seconds is not guaranteed.

On five of those long approaches the survey identified 691 building frontages. The frontage plan places shopping streets between mills, housing, offices and shuttered premises. One side has 36 changes in treatment along those five corridors and the other has 37. The transitions are offset across the street. Near and distant walls use the same finish. Changes of storefront, vegetation and view earn no extra points in the table.

The first Morrow Road pass repeated the same shopfronts on each side. The second offsets changes of finish and vacancy on the opposite side and adds sheltered loading entrances. At that camera position the WebGPU counters went from 544 to 551 calls and 1,646,154 to 1,641,334 triangles. On [South Mere](south-mere.webp), a gap in the street wall opens onto the meadow.

| Morrow Road during review | Morrow Road after adjusting the opposite side |
| --- | --- |
| ![Morrow Road first frontage pass](morrow-first.webp) | ![Same road with opposing frontages offset](morrow.webp) |

The [wet-road test](timing.json) uses scripted steering and pedals with the game's Jolt vehicle. Each pass starts on the connecting road, drives through the junction, crosses both bridges and exits onto the connecting road at the other end. Four runs covered 48.50 km with zero recoveries and no airborne intervals. The speed limit in this test was 72 km/h, with automatic braking for bends. The coast took about 5½ minutes and the lake about 15 minutes including those approaches.

## Rendering and cost

The terrain, road and pavement changes are built offline. The selected map directory contains 56,530,624 bytes of files, about 41 kB less than its predecessor. The coast loads an additional 292 kB compressed mesh on approach. Three outcrops share its geometry, the existing rock texture and weather materials. The tree plan uses the existing stand budget and the street treatments reuse the existing building kit.

The release checks covered 14,149 connected nodes, 30,121 sampled road locations, 20 free-drive starts including reverse directions, 4,731 new road segments, and navigation from the highway to both new roads and back. Chromium used software Vulkan for the WebGPU review. These are checks on appearance and access. Hardware frame rate and frame pacing on an Intel Mac remain unmeasured. In the five route captures the WebGPU draw counters ranged from 364 to 730 calls and 1.29 to 2.64 million triangles. The wooded saddle was the costliest view. These counts include the renderer’s passes and do not predict FPS.

![Scenic drives menu](menu.webp)

## Art sources and reproduction

[Generated landscape study](landscape-study.png) · [Editable Blender scene](../../../tools/world/rainshadow/Windward.blend) · [Cycles asset render](basalt-cycles.webp). The concept and Cycles render are separate from the game screenshots. The mesh uses the existing CC0 Rock Face 03 surface credited in the project.

Use Node 24 and install the locked dependencies. To run the route checks against the selected release, use `npm run test:peninsula`. To reproduce the data from its parent, use Python with NumPy 2.3.5 and SciPy 1.17.0. Choose a fresh output directory. Validation and selection are separate operations.

```sh
work=artifacts/rainshadow-rebuild
node tools/world/candidate-atlas.mjs init --workspace "$work" --from b3d406261ae18f23895fc33fe0d1862efa112001d65976c0bdd6696fd0e0e86c
python3 tools/world/rainshadow/build.py --workspace "$work"
node tools/world/rainshadow/finish.mjs --workspace "$work"
COUNTY_ATLAS_ROOT="$work/atlas" npm run test:peninsula
node tools/world/candidate-atlas.mjs validate --workspace "$work"
node tools/world/candidate-atlas.mjs select --workspace "$work"
node tools/world/bake-hillshade.mjs
```

The Blender exporter was run with Blender 4.3.2. The capture script needs Playwright and a WebGPU-capable Chromium.

```sh
blender -b -t 3 --python-exit-code 1 -P tools/world/rainshadow/basalt.py
node tools/capture-headlands.cjs roads tidal coastSign bluff shore switchback estuary downs pine morrow southMere
```
