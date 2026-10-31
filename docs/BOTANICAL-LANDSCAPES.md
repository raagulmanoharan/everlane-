# Botanical landscapes

The new scenery uses EZ-Tree branch structures and smaller folded, photo-textured leaf/needle sprays. Those sprays are individual surfaces on a three-dimensional branch framework; they are not whole-tree billboards. EZ-Tree is MIT licensed, and bark is Poly Haven CC0. The precise source, license and reproducible export recipe are in public/assets/BOTANICAL-TREES-LICENSE.txt and tools/botanical-trees/generate.mjs.

Grass, ferns, shrubs and trees have terrain-conforming roots on the actual 4 m rendered mesh. Grounded rocks have matching physical colliders; puddles use a weather-dependent reflective material. A smooth seeded woodland field creates stretches of taller grass and forest, with variation in shape, colour and scale. The existing spatial culling, streamed reserve and adaptive resolution are retained.

The countryside has rising and falling sides rather than a level plain. The boundary planner samples terrain across each sector: guardrails follow substantial drops, retaining stone walls can follow uphill mountain banks, village walls are intermittent, and driveway openings remain clear. Visual and physical barriers use the same cells.

Slow Roads references: the creator describes coarse terrain with refined road corridors, slope-dependent materials, noise-driven vegetation, instancing, forward preparation and recycling in https://anslo.medium.com/slow-roads-tl-dr-a664ac6bce40 and https://web.dev/case-studies/slow-roads. These public descriptions inform the approach; they do not establish the current proprietary implementation. Actual screenshots and limitations are recorded in docs/SLOW-ROADS-VISUAL-AUDIT.md.

Validation: botanical-grounding.mjs compares 360 placements with the rendered triangles; scenery-streaming.mjs drives 12.98 km at a conservative update rate; terrain-boundaries.mjs checks hill/drop selection and driveway openings. Captures use software WebGL and are not a physical phone performance measurement.
