# Mere County: fixed geography, continuous journeys

Mere County retains the requested 76.8 × 80 km envelope (6,144 km² including
Greywater Sea). Geography revision 2 replaces the straight central alignment
with a winding valley route, staggered regional highways, connected urban
neighbourhoods and coastal circuits. The road network contains roughly 4,000 km
of sampled paths, including junction turns. This is road length, not a promise
of 4,000 km of unique handcrafted scenery.

## Geography and navigation

The western coast has broad bays and headlands. A meandering river connects Mere
Reservoir to a tidal estuary; its water, bed, banks, bridge decks and recovery
queries share one set of geographic samples. Mountain belts enclose the remaining
sides. Roads remain inside those natural limits.

Mere City is the larger inland centre. Dunwich has a separate rotated street
fabric and satellite neighbourhoods. Greyhaven combines curved old harbour
streets with docks and industrial districts. Bracken, Alder and Millstead are
smaller villages. Forest, lakeside, countryside and wet badlands provide distinct
journeys between settlements. The gloomy, wet weather remains unchanged.

The valley route's northern and southern forks feed back into the regional
network. Every published paved graph node has a return connection. Coastal
feeders, bypasses and country detours make repeated travel possible without a
finish line or an asphalt road ending at a map boundary. Secluded locations
retain their own approach and return routes. Water and out-of-bounds recovery
remain emergency safeguards.

Four diamond interchanges retain sixteen slip roads. Mere and Dunwich each gain
a crosstown flyover with ground-level entrances and exits, physical decks and
supports, and independent lower streets. Grade-separated crossings must not
share graph nodes with roads underneath. Inlet bridges, the Black Fell viaduct,
reservoir shore roads, dirt/gravel circuits and three roadworks diversions remain.

## Destinations and saves

The twelve unique destinations keep their IDs, discoveries and saved photographs.
Revision 2 moves their world coordinates and rebuilds their approaches and clues
against the new valley alignment. There are no repeated copies of these sites.
Thirty-two off-road parcels remain reserved for future discoveries; they are
unbuilt and have no discovery pins.

The pause-menu county map uses the actual baked roads and terrain heightfield.
It supports zoom, pan and recentering. Landmark pins appear after discovery.
Map geometry and relief are prepared only when the paused map first opens.

## Runtime and performance

The runtime loads `public/world/mere-v2/`. A URL seed cannot change the geography,
and a failed atlas load does not silently create another world. Ordinary
buildings and vegetation retain deterministic appearance within streamed tiles.

The manifest is compressed JSON. Road and pavement buffers are compressed in
8 MiB raw parts; the loader accepts both ordinary gzip assets and HTTP-decoded
gzip responses. These parts reduce transport/package sizes but **are not regional
on-demand loading**: the atlas is still downloaded and indexed at startup.

Resident scenery, collider windows, light pools and the 4,096-cell pavement cache
remain bounded. Nearby road-prefetch and building queries use spatial indexes.
The larger atlas increases startup memory/download; software-rendered captures
and CPU checks do not establish hardware frame-rate parity.

## Offline authoring

`tools/world/county-masterplan.mjs` defines the regional alignment. The coastline,
river, city neighbourhoods and road hierarchy are authored before the bake.
Delaunator supplies supplemental rural adjacency offline.
[pyoscx/scenariogeneration](https://github.com/pyoscx/scenariogeneration), pinned to
0.16.3 under MPL-2.0, exports OpenDRIVE paramPoly3 geometry, which is sampled back
into the atlas. The game's baker resolves elevations, junction turns, pavement
ownership, barrier openings and terrain grading. The interchange file describes
geometry; it is not a complete ASAM traffic-simulation lane-link model.

```sh
python3 -m venv /tmp/everwild-roads-venv
/tmp/everwild-roads-venv/bin/pip install -r tools/world/requirements.txt
source /tmp/everwild-roads-venv/bin/activate
npm run world:prepare -- --workspace artifacts/county-candidate
npm run world:bake -- --workspace artifacts/county-candidate
COUNTY_ATLAS_ROOT=artifacts/county-candidate/atlas npm run test:county
npm test
npm run build
```

Candidate outputs stay separate from the active atlas. See [candidate selection and rollback](plans/pattern-language-audit/CANDIDATE-WORKFLOW.md). No bake command selects or deploys a release.

`bake-base.mjs` writes deterministic `county-layout.json.gz`, frozen sites and
clues. Use `--reuse-sites` while changing roads away from the destination corridor.
`generate-opendrive.py` writes `mere-county.xodr.gz` and ignored `plan-view.json`.
`bake-atlas.mjs` writes versioned runtime assets. Commit source controls and all
baked artifacts together. Review [the masterplan](world-plans/COUNTY-ROAD-REDESIGN.md)
and actual in-game captures before publishing a geography revision.

The [road engineering follow-up](qa/ROAD-ENGINEERING.md) adds parallel highway
slips, aligned flyover profiles, spaced rural turnoffs and continuous junction
pavement. The offline atlas command allows a 6 GB Node heap; this is a build-time
limit, not a browser allocation. Shared pavement cutters reduce repeated data.
