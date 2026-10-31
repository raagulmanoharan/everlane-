# Roadside buildings

The buildings extend the existing quiet countryside into recognizable places between destinations. They use ordinary human dimensions, repeated construction details, faded materials and empty forecourts. They do not add a dense city or random towers.

## Deterministic site plan

`buildingLotAt(index, seed, roadCenter, roadHeight)` in `src/buildings.js` is a pure layout function. A site is anchored at route coordinate `96 + index * 640` metres. The first site is a café on the left, 84 metres ahead of the initial car position. Continuing forward reaches a service station and a roadside lodge. Dimensions, roadside selection and sign variants are seeded, so returning to a location restores the same building.

The descriptor includes the route coordinate, road point, world position, rotation, footprint, building dimensions and local collision boxes. Local X runs along the frontage; local +Z points away from the road. The building center sits 26 metres from the centerline. The paved site extends from 8 to 40 metres from the centerline, with sufficient side clearance for parking and planting. `getLotLocal` supplies the same transform for vegetation and terrain queries.

World integration grades the plot, blends its edges into the surrounding terrain, reserves sightlines, connects a driveway and opens the existing roadside wall. The roadway itself remains continuous. Geometry and collision placement use the same site data.

## Three related construction grammars

- **Closed café:** a low rendered-masonry shell, pitched slate-like roof, side gables, chimney, gutters, downpipes, recessed shop windows, framed entrance, small door canopy, benches and a restrained business sign.
- **Service station:** a flat-roof shop with recessed glazing, a separate column-supported canopy, two pumps with modeled hoses and protective bollards, a paved forecourt and coordinated fascia signs.
- **Roadside lodge:** four to six repeated room bays, individual closed doors and windows, a continuous covered porch, timber columns, pitched roof, drainage details and a modest sign.

Window openings are actual gaps in the facade geometry, with deep reveals, sills, frames, lowered blinds and shallow dark or softly lit backing. The windows do not simply float on an opaque wall. Doors remain closed. This release does not add walking or enterable rooms.

Walls, roofing and timber use small deterministic procedural textures generated once. Foundations and paved areas reuse the game's existing stone and asphalt assets. Tint, roughness, subdued signage and restrained window light share the game's overcast palette. Wetness darkens paving and reduces roof and paving roughness; window and fixture emission changes gently with the day cycle. These are lightweight material effects, not simulated interior lighting or puddle ray tracing.

## Streaming and collision ownership

`BuildingKit.create(lot)` returns a world-positioned group. Geometry is merged by shared material, and all generated buffers are listed in `userData.ownedGeometries`. The world assigns each building one owner chunk and disposes these buffers when it streams out. Shared material and texture pools remain finite and are released by `BuildingKit.dispose`; borrowed world textures are not disposed by the kit.

The layout's `colliders` cover the closed building body and the service canopy, columns and pumps, or the lodge porch columns. They use local centers and half extents and follow the same transform as the visible architecture. Small cosmetic details are not separate physical objects.

The site system adds no downloadable asset dependency. It reuses Three.js geometry merging and the existing world material pipeline. Final integration checks cover repeatability, road clearance, finite geometry, collision placement and the existing bounded streamed world, followed by screenshots from the enclosed Jeep.
