# Small abandoned settlements

`createSettlementLots(villageDescriptor, seed, roadCenter, roadHeight)` in `src/settlements.js` creates 8–10 stable lots for a regional village. The descriptor comes from `createRegions(seed).villageCentersNear(...)`; its identity and seed make revisits independent of chunk generation order.

The cluster occupies roughly 240–285 metres. Spacing grows toward the outskirts, and seeded setback differences break a rigid street grid. A single closed general store sits near the centre, with one- and two-storey stone/plaster cottages and an occasional outer barn. Structures face the road's local normal; their front setbacks range roughly 11–19 metres from its centreline. There is no pedestrian or interior gameplay.

The village uses the existing landscape material family: weathered stone, plaster, slate roofs, dull metal and timber. Pitched roofs, gables, capped chimneys, gutters, downpipes, window reveals and doorsteps establish human scale. Some openings have weathered boards; most windows remain dark. Only an occasional shop retains a small entrance light. Domestic stone yards and narrow paths replace the large commercial parking pads used by the older café/service-station grammar.

Each lot supplies the existing `buildingLotAt` fields plus:

- `id` and `index`: the same unique string, such as `village:-1:lot:4`.
- `villageId`, `settlement: true`, `floors`, `roofRise`, `decay`, `litWindows`.
- `accessHalfWidth`: 2.8–3.8 metres for the roadside opening.
- `near`, `far`, `offset`, `lotHalfWidth`: the actual developed footprint used by terrain grading and vegetation exclusion.
- `colliders`: local boxes for the building body, doorstep, and any attached lean-to.

`BuildingKit.create(lot)` routes settlement lots to `createVillageBuilding`. Each building is merged by its small shared material palette, and its generated buffers are registered in `group.userData.ownedGeometries` for streamed disposal. Ground textures are borrowed rather than owned by the kit.

`node tests/settlements.mjs` checks 140 lots across 16 villages over 100 km, deterministic regeneration, seed variation, a single shop per cluster, road clearance and same-side lot separation. Minimum observed structural clearance from the road centre is 11.29 m; minimum same-side lot interval gap is 30.15 m. A geometry pass covers 472 generated buffers, at most 14 material batches per lot, finite bounds and correct borrowed-texture ownership. Browser screenshots validate the combined terrain and settlement placement separately.
