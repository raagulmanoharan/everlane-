# Procedural residential properties

Residential lots now choose a complete property recipe instead of routing every rural home to one pitched-roof builder and every urban home to a shopfront. The four archetypes are detached homes, joined row houses, apartments and courtyard condos. Urban areas favor rows and apartments; village areas also include detached homes. Some urban plots retain mixed-use frontage.

Each recipe defines building masses, roof form, entry count, rear parcel extent, fences, paths and amenities. Flat, hipped, gabled and shed roofs share existing roof materials. Rows have separate front doors and divided rear gardens. Apartments share a lobby, rear balconies and a play area or seating court. Courtyard condos add a rear wing and connecting path. Detached homes can have a separate garage, garden, patio, play area or occasional raised garden pool. Pools use a simple shared material and solid coping, not a new reflection/render pass; exposed water picks up the shared snow treatment.

The same structural parts generate visible geometry and collision boxes. Rear parcel extents feed the existing terrain preparation and vegetation exclusion, and shrub placements avoid building masses. Properties preserve seeded identity when caches recycle.

## Cleanup

- Removed the obsolete residential branch, lean-to and garden-rail code from the old civic/shop/barn renderer.
- Removed invisible lean-to and porch-post colliders from urban lots where those structures were not drawn.
- Moved settlement-style selection into a small Three.js-independent module, so planning no longer imports a geometry renderer.
- Consolidated district and neighborhood entry selection into one settlement-start method.
- Reused the cached settlement plan in the place planner, eliminating duplicate property generation. Batched garden planting once per terrain chunk.
- Reused existing building materials, textures, planting geometry and geometry-disposal ownership. No new downloaded models, texture atlas or runtime dependency.

## Validation and budget

Thirty seeds produce 273 tested residential properties spanning all four archetypes, four roofs and six amenity types. Tests check deterministic plans, property bounds, non-overlapping building masses, planting exclusion, row entrances, apartment lobbies, exact correspondence of planned solids/colliders and finite geometry. The sampled maximum is 25 structural descriptors, 11 material batches and 4,752 triangles per property, before the shared planted shrubs. General settlement, place and vehicle-physics regression checks also pass.

The build adds approximately 3 kB of gzipped JavaScript relative to the previous deployed build. This is not a phone frame-rate measurement. Six browser captures include five elevated property inspections and a normal street view; all use real scene geometry. Buildings remain procedural exterior shells; pools and playground equipment are environmental features rather than swimming or play interactions.
