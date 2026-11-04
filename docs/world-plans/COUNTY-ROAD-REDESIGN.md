# Mere County road masterplan

Keep the existing 76.8 × 80 km county envelope, as requested. Redesign its road
hierarchy before baking geometry. The map must express places and journeys, not
one straight centreline with an attached rectangular ladder.

## Geographic structure

| Area | Urban / landscape character | Road character and access |
| --- | --- | --- |
| Greywater / Greyhaven | Western sea, headlands, old port and warehouses | Coastal two-lane scenic road, irregular old streets, harbour bypass, inland port connector |
| Mere City | Main inland city at the meeting of regional routes | Connected grids with avenues, taller central buildings, bypass and an elevated expressway with actual ramps |
| North Fell / Bracken | Farms, villages, lake and inlet | Broad county roads giving way to narrow lanes; inlet bridge and lakeshore alternative |
| Blackwater | Broad forest between coast and inland city | Curving valley road, slower gravel/dirt loops, secluded destination approaches |
| Pine Reach / Mere Reservoir | Eastern wooded uplands and reservoir | Mountain road, lake circuit and ridge viaduct; limited connections across difficult terrain |
| Dunwich | Separate southern city, reached after a landscape journey | Distinct rotated street fabric, urban bypass, regional highway and lower-speed village approaches |
| Ash Basin / Mere Downs | Wet badland rock, scrub and southern rural land | Open highway sweeps, weathered secondary roads and gravel detours |

## Road hierarchy

1. Re-align the old centre highway into a broad, continuous valley alignment with
   kilometre-scale lateral changes. Rebuild its destination approaches and
   interchange geometry against the actual new alignment.
2. Give the regional highway routes distinct purposes: western port access,
   inland city connection and eastern forest/reservoir access. Show all highway
   routes with the same map hierarchy; do not visually promote one straight spine.
3. Place city bypasses and elevated links before laying out local streets.
   Crossings under elevated roads remain separate graph levels. Provide real
   connected entry and exit ramps with safe grade and approach tangents.
4. Keep slow urban intersections distinct from rural forks and motorway merges.
   Rural branches need long tangent-continuous approaches; junctions must not
   offer sharp paved U-turns. Curves and raised edges need physical barriers.
5. Retain coastal, lakeshore, valley, ridge and unpaved route identities in both
   rendered surfaces and driving contacts. Side roads provide loops and detours.
6. Bake everything offline. Preserve local scenery, physics and lighting budgets;
   no runtime network generation or increase in whole-world resident meshes.

## Migration and review

A new geography revision may move existing destinations while preserving their
unique IDs, discoveries and photo storage. Bake their actual entrances, road
heights, clues, terrain and supports together. Never move only map polylines.

Review the actual baked map before accepting the road network, then check graph
connectivity, route curvature, grades, crossings, road/terrain contact, rail
openings, city frontage and destination reachability. Drive representative forks,
urban flyovers, highway exits and landscape transitions with Jolt. Inspect actual
map and driving captures; concept art is only a reference.

## Navigation without a world-edge finish

The paved graph must remain connected with no unexplained degree-one nodes.
The north and south ends of the valley alignment split into the coastal and
inland circuits. Coastal feeders, city bypasses and rural alternatives give
return journeys different scenery; there is no finish line or road continuing
into unloaded space. The sea and broad mountain belts enclose the county.
Emergency recovery remains for water or escaping the terrain, not for reaching
a road endpoint. Secluded destination tracks keep a usable return approach.

Revision 2 adds a reservoir outlet river with a tidal estuary, a deeply indented
western coast, multiple connected neighbourhoods in all three cities, and actual
crosstown flyovers above lower streets. The paused map uses the game's baked
heightfield for relief, so displayed terrain and roads correspond to the world.
