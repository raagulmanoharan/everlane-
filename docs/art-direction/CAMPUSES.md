# Destination campuses

Reference: `public/review/campus-reference.jpg`, generated before the new site assets. It establishes an open gated entrance, tree-lined approach, a recessed institutional building, offset parking, lawns and foundation beds. The concept is not a game render. Existing Building Tools building meshes remain unchanged.

## Site grammar

Landmarks have two seeded layouts: `frontage` and `campus`. Records/observatory destinations require a campus. A seeded subset of churches, apartment complexes and malls also receive campuses; other sites retain roadside frontage. Ordinary residential lots and row-house layouts keep their existing street relationships.

Campus buildings stand 108–130 m from the route centre. The entry gate sits closer to the main road, followed by a 7.2 m asphalt drive and a distinct arrival court. Parking lies to one side. The grounds include open lawns, a boundary wall/fence, an open pair of gate leaves, a metal entrance arch, an entrance sign and a modest service corner. Tree placement is related to the approach road and perimeter, not unrestricted scattering. Each campus has a small bounded set of additional trees, using the existing seeded EZ Tree pipeline.

The site planner samples terrain throughout the larger footprint and rejects water, bridges, branches, excessive cut/fill, steep highway grades and tight bends. Oriented footprint tests avoid established settlement lots and nearby commercial compounds. One shared plan drives site geometry, plants, ground grading, driveway/barrier openings and collisions.

## Landscape transitions

Foundation planting follows exposed edges of the actual landmark collision volumes, excluding internal wing intersections and the central door approach. It mixes the existing six shrub forms and three low ground-cover forms at varied scales. Soil patches connect planting to the ground. Non-residential custom buildings also gain exposed-foundation planting; housing already has its own property landscaping system.

Campus lawns receive irregular grass and shrub clusters while preserving empty spaces. Tree bases have low plants. Muck concentrates around parking margins; rubble, old boards and a collapsed service fence stay in a rear corner, away from entrances and vehicle circulation. These are small maintenance traces, not randomly placed monuments.

## Streaming, physics and lighting

Terrain influence covers the larger parcel instead of stopping at the old 105 m roadside limit. Landmark query reach accounts for the rotated footprint. Chunk ownership remains deterministic. Nearby physics evaluates transformed collider locations, allowing the gate to load while the building itself is still farther than 96 m away. The car can enter the compound and drive to the building.

Site lamps join the existing four-source street-light pool. The pair of frontage lights remains unchanged. No new light or shadow-map pool is created. Static site geometry merges by existing material, bush/grass geometry stays instanced, and the existing shared GLBs and near/far detail levels remain in use. Campus dressing adds no new model or texture packages. Visual review found holes in the old distant building meshes; the distance export now preserves wall outlines, removes small trim and balcony-rail details, and closes frame recesses with inset wall envelopes. Near models retain their detail. All eight GLBs together are 3,702,956 bytes (local gzip: 694,480 bytes). This deliberately spends more far-model triangles than the old destructive reduction to preserve recognizable buildings. The shared model geometry count falls from 54 to 48 material batches.

## Validation

- `tests/landmarks.mjs`: shared asset budgets, context, terrain grading and road clearance.
- `tests/landmark-campuses.mjs`: 65 km sample containing 9 campuses and 4 frontage sites; gate/driveway clearance, planting exclusion, bounded detail, deterministic revisits, and a real Rapier drive through the gate. The test car travels 91.89 m, reaches the court and is stopped by the building. Sampled visible-ground error along the drive is approximately 1 mm.
- Existing housing and compound-access tests pass. Residential lamps remain bounded at four light sources.
- Streaming test covers 12.98 km, 21,098 retained tree identities and a maximum of 97 resident chunks against the 121 limit.
- `tools/capture-campuses.cjs` captures the actual gate, overhead site view, foundation garden, church campus, roadside frontage and night entrance. Results: `artifacts/campus-game-review.json`.

Review also softened soil-patch contrast and connected the pedestrian paving to each actual recessed vestibule, rather than ending it at the lot bounding box.

The browser here uses software WebGL. Actual desktop GPU frame time is not established by these captures. The ImageGen concept has more photographic material and lighting fidelity than the current game; the gallery labels them separately.
