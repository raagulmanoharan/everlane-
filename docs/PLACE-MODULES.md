# Procedural place modules

Each seed selects stable random-access descriptors for villages, roadside cafés, lodges, service stops, farmland, wild fields, barren stretches and viewpoints. Regional weights keep related places together; module centres and radii preserve empty stretches and smooth transitions. Plans contain a name, style, wear, overgrowth and individual stable element IDs. The palette changes shared roadside sign and telephone-booth materials; wear and overgrowth values are retained for later decoration.

Villages combine a community hall, a shop, cottages and sometimes a barn. Their hall parcel is shared with the planner rather than duplicated. Entry signs, a telephone booth, public notices and an optional shelter are placed with same-side lot clearance. Some placements can be omitted when there is insufficient space. Buildings and major motifs have collision, and sidewalk and barrier planners leave entrances open.

Cafés, lodges and service stops use the existing building kit according to the selected module. Farmland uses a subdued soil/furrow treatment; wild and barren fields thin trees, with barren areas showing more rocks. Viewpoints have a traversable pull-off and an opening in the barrier. These are pull-offs, not a branching road network.

A shared Poly Haven painted bench by Kirill Sannikov is loaded before scenery appears, reused in shelters and viewpoints, and disposed once with the shared scene resources. The scanned payphone candidate was not admitted: its 48,132 triangles remained too costly after simplification. Source, CC0 license and hashes are in public/assets/POLYHAVEN-PROPS-LICENSE.txt. The current phone booth is generated geometry.

Validation: tests/place-modules.mjs covers eight module types over 50 km, seed variation, cache bounds and revisit determinism. tests/settlements.mjs covers village parcel clearance and bounded geometry. tests/place-integration.mjs checks the village hall, viewpoint opening, field clearing and motif collider clearance. Browser captures in tests/place-scenes-v2.cjs use software WebGL; they are not physical-phone performance measurements.
