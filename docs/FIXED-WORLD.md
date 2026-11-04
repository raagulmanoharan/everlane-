# Mere County: finite-world conversion

Everwild now loads one persistent 76.8 × 80 km county (6,144 km², including the western sea). Geography and
landmark placement are release assets, rather than an unbounded route selected
by a new seed at startup. The twelve existing destinations keep their identities,
approaches and addresses. A second district never creates another copy of them.

## What is fixed

- A 71.52 km trunk highway and 10,034 baked road pieces: approximately 2,777 km in
  total, including turn lanes but excluding existing destination approach roads.
- Four diamond interchanges with sixteen slip roads, regional loops, ten detours,
  six cross-county routes, grade-separated crossings and connected trunk ends.
- Terrain elevations, lakes and an inlet, mountain perimeter, regional character, junction
  positions, bridge clearances, pavement ownership and roadside reservations.
- Twelve unique destination plans and thirty-six fixed clues. Twelve of those
  clues sit on remote routes and refer back to the original destinations.
- A county map in the pause menu's Places section. Roads are visible; landmark
  pins appear only for places the player has already discovered.

The original twelve destinations remain concentrated along the first roughly
30 km of the historic highway. Outer roads now connect two city districts,
Greyhaven port, three villages, forest, countryside, lakeside and desert regions. Buildings use
shared architecture kits; the county is not uniformly filled with bespoke sites.

## Coastal expansion

Greywater Sea occupies the western side. A 74 km coastal drive follows a shared
irregular shoreline through headlands and bays, with multiple inland connections.
Water rendering, seabed terrain and car recovery use the same coastal function.
Mere and Dunwich now have interconnected local street grids; Greyhaven has four
curved street rings and radial connections. Regional roads form irregular,
winding circuits designed offline with Delaunator. Existing bridges and the
four diamond interchanges remain; this pass does not add new urban flyovers.

The map can be zoomed, panned and recentered on the player. Its roads come from
the drivable atlas. Thirty-two clear off-road parcels are reserved in the release
data for future landmarks. They are not built attractions and have no player
map pins. The twelve existing secret locations are not duplicated or relocated.

Road stations are stored in `roads.bin.gz`. Dense junction paving is stored in `pavement.bin.gz`, with coordinates relative
to local origins. Only resident cells are decoded, inside the existing 4,096-cell
cache. The browser does not run Delaunay or OpenDRIVE generation. The larger
county does increase initial map download and indexing; hardware frame-rate
parity has not been established by the software-rendered review.

## Districts and diversions

`county-districts.js` defines thirteen named land-use areas with soft ecological
borders. Mere City and Dunwich have 2,299 and 1,195 varied-height buildings;
Greyhaven has 316. Bracken, Alder and Millstead have 120, 210 and 37 village
parcels. All 4,177 plots are baked
against oriented road segments, with road clearance and graded foundations.
Resident buildings reuse the existing weathered materials and merged geometry.
Street lamps share the bounded practical-light pool; settlement gateways face
incoming traffic. No inhabitants are added.

Blackwater and Pine Reach are forest regions. North Fell and Mere Downs provide
countryside, and Bracken Lakes and Mere Reservoir retain their shore roads and
bridges. Ash Basin is a rocky, scrub-covered desert under the same gloomy, wet
weather. Terraced relief is baked before junction grading so it cannot raise
earth through an intersection. Desert terrain and grass share an interpolated
aridity attribute; tree density fades across district borders.

Blackwater Forest Track and Ash Basin Scrub Track are connected dirt/gravel
routes, including their curved junction approaches. Their materials, wheel
contact sounds and collision surfaces use the same surface designation.

Three 420 m roadworks sections shift a two-way, 6.4 m corridor through 100 m
tapers. Concrete dividers have matching collision shapes, yellow temporary
markings replace ordinary paint, and warning signs stand on both approaches.
They appear on the map, alongside named districts and dashed off-road routes.

## Offline road authoring

[pyoscx/scenariogeneration](https://github.com/pyoscx/scenariogeneration), pinned
at 0.16.3 under MPL-2.0, creates the OpenDRIVE plan-view curves. The baker reads
those actual paramPoly3 curves back and samples them into the runtime atlas.
The project's code then resolves elevations, topology, junction pavement,
rail openings and terrain grading. The `.xodr` file is a geometry interchange,
not a complete traffic-simulation map with ASAM junction lane-link semantics.
No Python service or road-generation library runs in the browser.

From the repository root:

```sh
python3 -m venv /tmp/everwild-roads-venv
/tmp/everwild-roads-venv/bin/pip install -r tools/world/requirements.txt
source /tmp/everwild-roads-venv/bin/activate
npm run world:bake
npm run test:county
npm test
npm run build
```

`bake-base.mjs` freezes the original evergreen trunk, region samples and site
plans, then `refine-roads.mjs` splits the authoring curves at junction approaches
and inserts tangent-continuous turn paths. Three-arm junctions have two sweeping
branches; four-arm crossings retain straight movements and add curved turns.
Both trunk ends feed Y forks. The baker writes these controls into
`county-layout.json`. It can use
`--reuse-sites` while iterating on roads to retain the frozen sites and clues.
`generate-opendrive.py` writes `mere-county.xodr` and the ignored intermediate
`plan-view.json`. `bake-atlas.mjs` produces the seven assets in
`public/world/mere-v1/`. Commit the source controls, OpenDRIVE file and final
atlas together. Changing map addresses requires a versioned migration; do not
silently change `COUNTY.seed` to regenerate a different county.

Bracken Lakeside Drive follows a lake shore and crosses an inlet. Mere Reservoir
Shore Road traces the south shore, while Black Fell Ridge Road crosses a carved
gully on a viaduct. Cross-county roads bow between junctions, and countryside
detours meet them through curved forks. These are fixed alignments, not new
random route choices each session. The existing twelve sites and region samples
are unchanged byte for byte.

Junction elevation groups are relaxed together before individual road grades
are baked. Ramp heights use distance from the original highway entrance even
after a road has been split. Overpass heights are pinned above the crossing
station, preventing their centres or connecting turns from dipping toward the
road below. Terminal junctions share a smoothly blended grading platform.

## Runtime contract

`main.js` loads the atlas before constructing `World`. Old `seed` URL values
cannot select another geography. Existing destination IDs still work.
Discovery records from previous seeds are merged for recognized site IDs;
photograph storage is unchanged.

Road stations are Float32 records at at most 8 m intervals, with position,
station distance, tangent and rail/deck flags. The historic trunk is sampled at
4 m. Terrain uses a 128 m base grid, with the existing local terrain detail and
road grading retained. A 128 m spatial index queries road segments. Rendering,
Jolt collision, road audio, terrain grading and vegetation exclusions use the
same road surface cells. Junction clipping is baked rather than recomputed
while driving. Bridges have separate deck and ground heights.

The atlas is approximately 11.04 MB raw / 4.40 MB gzip. The browser loads geography
once, then reconstructs nearby decoration from a fixed art seed. It does not
build the whole county's mesh or all its trees. Existing resident tile limits
remain 121 chunks; the new road-cell LRU is capped at 4,096 entries. Streaming
prioritizes the road ahead and nearby junction choices within those same limits.
Junction grading pads use a separate 1,024 m spatial index. The more detailed
turn geometry and pavement clipping are baked offline; they add no runtime
road-design solver or additional resident chunk budget.
District candidates use a 4,096 m grid; parcel foundations and roadwork barriers
use 128 m grids. Grass reads aridity from existing terrain vertices rather than
querying every region for every blade. Desert rocks reuse four shared rock
geometries and the existing surface-detail cache. All building meshes remain
resident-tile work; the full parcel list is data, not a world-sized scene graph.

The original route/region/site-siting algorithms remain for the offline baker
and legacy regression fixtures. They no longer choose production geography.
Deterministic decoration generation remains intentional: a finite world does
not require storing millions of identical foliage instances on disk.

## Verification and art review

`tests/county-atlas.mjs` checks connectivity, accidental road ends, all sixteen
merges, height/grade bounds, shared collision/render triangles, overlapping
junction pavement, vegetation reservations, water/perimeter recovery and cache
bounds. `tests/county-driving.mjs` drives a real Jolt car through an interchange
in both directions at 40 km/h, through both trunk-end forks, over the new bridge
and viaduct, around the reservoir and through a countryside fork using steering
and pedals. A regional bend test targets 72 km/h.

`tools/capture-county.cjs` captures the actual game renderer. The separate
`docs/art-direction/references/county-roads-reference.png` is the ImageGen
reference created before implementation, not gameplay evidence. See
`docs/qa/FIXED-COUNTY.md` for the initial release and
`docs/qa/SCENIC-ROUTES.md` for the subsequent junction and scenery correction.
`docs/qa/COUNTY-DISTRICTS.md` covers the settlement, ecology and diversion pass.
