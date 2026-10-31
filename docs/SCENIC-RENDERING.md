# Scenic rendering direction

The target is a grounded, quiet countryside drive: charcoal leather and satin metal in the cabin, weathered stone and subdued moss/olive greens outside, a warm daylight source, and cooler atmospheric distance. The cabin and landscape share the same outdoor image-based lighting. Surface detail should come from believable material response and scale, with geometry concentrated around the driver and road.

## What Slow Roads documents

These are implementation references, not permission to reuse the game's assets or code.

- In the [author's Slow Roads 2.0 announcement](https://www.reddit.com/r/threejs/comments/1iekc71/slow_roads_20_endless_procedurallygenerated/), Anslo describes tone mapping, a ground shader with subtle Fresnel, multicolor and altitude-dependent haze, separate sky/cloud treatment, three-dimensional nearby trees with distant impostors, and density-driven occlusion beneath vegetation. His grass explanation describes instanced crossed planes with several texture variants, selecting the vegetation variant using the same field as the ground material and using the local terrain normal for orientation/lighting.
- The [author's 2022 technical overview](https://anslo.medium.com/slow-roads-tl-dr-a664ac6bce40) documents a detailed corridor along a road, coarse distant terrain, world-space terrain UVs, blended grass/rock/heather/forest-floor textures, and foliage placement derived from a deterministic density field. It also explains following the terrain's slope when choosing the road route. This article describes version 1, so its rendering details should not be presented as the current engine.
- The [author's web.dev case study](https://web.dev/case-studies/slow-roads) explains scheduling generation ahead along the road, pooling geometry and memory, and concentrating detail near the route. It notes that much of the apparent detail comes from shaders and textures over simple geometry, and discusses compressed assets and performance profiling across hardware.

The visual conclusion drawn for Everwild is that consistency of lighting, scale, contact shading and texture frequency matters more than adding unrelated high-resolution assets. That is our interpretation, not a quotation or claim that Everwild implements the complete Slow Roads renderer.

## Implemented landscape changes

- Ground material now samples grass in world coordinates at two scales. Coherent low-frequency variation separates meadow greens from drier growth, rather than independently tinting every small vertex patch.
- A shared road-distance calculation blends a narrow earth shoulder into the meadow. Steep terrain blends toward a restrained stony material.
- Deterministic tree placement is cached and reused when generating terrain vertex colors. Soft canopy occlusion is baked under the actual tree positions, including neighboring chunks, so tree bases sit in the field rather than floating above it.
- Grass retains short THREE.Terrain blade geometry with a coordinated meadow tint. A crossed-card atlas was tested and rejected after its silhouette looked too coarse in the capture; that experiment is not shipped.
- Asphalt combines two different texture samples to reduce the regularity of visible cracks.
- Stone wall cap lengths, heights and tints are less uniform. The wall collision envelope remains unchanged.
- Sky colors have a clearer cool horizon-to-zenith gradient and broken cloud cover. Hemisphere illumination and sunlight are tuned for restrained warm highlights; the cabin should use the same sky environment, not an unrelated indoor reflection map.

## Bounds and validation

Terrain height, road center, road width and physics interfaces were preserved during this material pass. Local terrain remains bounded to 49 chunks and distant terrain uses a coarse mesh. Tree-location cache entries are pruned outside the local neighborhood. Grass is hidden outside the near corridor.

An isolated landscape screenshot was inspected after shader changes. The first capture exposed a reserved GLSL identifier; it was corrected and the capture repeated without shader errors. The existing 1.2 km procedural-road physics regression passed. Desktop/phone captures of the integrated cockpit are the responsibility of the parent integration pass.

Two seeded 3D oak trees are generated offline with the MIT-licensed [EZ-Tree library](https://github.com/dgreenheck/ez-tree). Each is 10 m high and contains 21,628 triangles (5,212 bark/branch and 16,416 canopy triangles). Only the nearest 6 trees on touch devices or 10 on desktop, within 52 m, use that geometry. Farther trees use a transparent render of the same tree. The 3.9 MB generator bundle is not shipped to the browser. Attribution and embedded texture provenance are in `public/assets/SCENIC-TREES-LICENSE.txt`.

The transparent tree image is baked against the same initial procedural sky environment and lighting as the game, without tone mapping, so the final game output applies its display transform once. The rendered view must still be checked for LOD mismatch and repeated silhouettes. A texture normal map does not compensate for incorrect silhouette or object scale. Final visual claims should be based on screenshots, not solely on the presence of PBR materials.
