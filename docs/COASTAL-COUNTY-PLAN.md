# Coastal county expansion

The existing county has length but little street-level complexity. Preserve the
historic trunk, twelve unique destinations, discovery IDs and wet deserted mood.
Expand the western map boundary over a real sea, not another mountain wall.

Implementation targets:

1. Shared irregular coastline used by offline terrain, water recovery, a bounded
   ocean mesh and the map. Coastal roads follow bays and headlands on dry land.
2. Dense connected street fabrics in Mere City and Dunwich; a distinct Greyhaven
   port district, smaller village lane networks and multiple access routes.
3. An asymmetric regional network designed offline using Delaunay adjacency,
   filtered for terrain/water and simplified into drivable curving routes. Keep
   highway, arterial, local and unpaved road classes distinct.
4. Resolve actual curve intersections into graph junctions. Use speed-appropriate
   urban turns; retain broad rural forks, existing ramps, bridges and flyovers.
5. Reserve off-road landscape parcels for future unique locations without adding
   fake destination pins or repeating existing sites.
6. Zoomable/pannable map, sea/land geography and clear road hierarchy; real street
   geometry supplies the map. No decorative fake roads.
7. Validate connectivity, crossings, grades, turns, coast/water recovery, region
   access and future-site reservations; drive representative routes in Jolt.
8. Inspect real city, coast and junction screenshots against the ImageGen study,
   preserve bounded runtime streaming and light budgets, then save and deploy.

The generated `art-direction/references/coastal-county-reference.png` is an art
direction reference, not gameplay or a promise of rendered visual fidelity.
