# Denser residential greenery

The previous filler rule only planted narrow strips at parcel seams. This left large empty lawns between frontage homes and rear terraces, and an empty outer verge along the local lane.

The revised rule uses a bounded neighborhood envelope around actual residential lots. World-anchored, jittered 9 m cells select small broadleaf groves with occasional conifers. Overlapping shrubs, ferns and grass clusters fill space under crowns and between the gardens. The civic-space exclusion now applies only on its actual side of the road, rather than also clearing the opposite residential side.

Existing buildings, walls, paths, driveways, play surfaces, local lanes, water, steep slopes and discovery access retain their exclusions. Areas with no residential homes receive no new planting. Tree positions are deterministic and do not depend on streaming order. Additional planting uses the existing 3D tree assets, instancing, wind, seasons and distance detail; no assets, textures, dependencies or lights were added. Per chunk budgets are 22 filler trees and 280 filler plant instances.

The 25-block fixture sample increased filler trees from 94 to 387 and filler plants from 3,625 to 6,850. Geometry/access tests also check that paths and buildings remain clear. The actual evergreen neighborhood capture increased resident trees from 278 to 453. Three 1440 × 810 software WebGL captures completed without browser errors and show the change at street, block and lane viewpoints.

Denser geometry costs more to draw: street-view submission increased from approximately 1.98 million to 4.41 million triangles and 516 to 543 draw calls in these captures. The block view increased from approximately 4.09 million to 10.09 million submitted triangles. These are renderer counters, not hardware FPS measurements; no claim is made of unchanged performance. The shared materials and instanced batches limit additional draw calls, and the per-chunk budgets remain bounded.
