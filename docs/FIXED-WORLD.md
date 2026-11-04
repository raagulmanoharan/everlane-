# Mere County: finite-world conversion

Everwild now loads one persistent 64 × 80 km county (5,120 km²). Geography and
landmark placement are release assets, rather than an unbounded route selected
by a new seed at startup. The twelve existing destinations keep their identities,
approaches and addresses. A second district never creates another copy of them.

## What is fixed

- A 71.52 km trunk highway and 405 baked road pieces: approximately 886.6 km in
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
30 km of the historic highway. Outer routes currently contain landscape and
references, not hundreds of kilometres of bespoke buildings. This is the fixed
world foundation for further authored districts; map area is not a claim of
uniform handcrafted content density.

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
`plan-view.json`. `bake-atlas.mjs` produces the six assets in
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

The atlas is approximately 9.65 MB raw / 4.14 MB gzip. The browser loads geography
once, then reconstructs nearby decoration from a fixed art seed. It does not
build the whole county's mesh or all its trees. Existing resident tile limits
remain 121 chunks; the new road-cell LRU is capped at 4,096 entries. Streaming
prioritizes the road ahead and nearby junction choices within those same limits.
Junction grading pads use a separate 1,024 m spatial index. The more detailed
turn geometry and pavement clipping are baked offline; they add no runtime
road-design solver or additional resident chunk budget.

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
