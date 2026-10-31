# Fog-bound town direction

Planner study, 30 October 2026. This is an art/spatial direction for Everwild, not a claim that Silent Hill's map, assets or gameplay have been reproduced.

## Reference evidence

The [official PlayStation game page](https://www.playstation.com/en-us/games/silent-hill-2/) supplies three useful public screenshots. Downloaded reference copies are under `artifacts/silent-hill-reference/` for local study only; they are not game assets.

- **street.jpg**: tall brick frontage, overhead wires and layered grey fog; near objects retain contrast while distant buildings disappear.
- **fog.jpg**: ordinary upper-storey windows above closed shopfronts, a worn awning, pole notices, bin, hydrant, and gutter litter. Decay is concentrated around joints, ground contact and human use.
- **overlook.jpg**: a modest service building, empty parking, utility poles and retaining edge explain why this clearing exists. Woodland and water remain visible beyond it.

Direct image sources: [street](https://gmedia.playstation.com/is/image/SIEPDC/silent-hill-2-screen-05-en-06oct22?wid=1280), [shopfront](https://gmedia.playstation.com/is/image/SIEPDC/silent-hill-2-screenshot-fog-en-29may24?wid=1280), [overlook](https://gmedia.playstation.com/is/image/SIEPDC/silent-hill-2-screenshot-classic-ps5-en-29may24?wid=1280).

The [PlayStation hands-on report](https://blog.playstation.com/2024/08/19/silent-hill-2-hands-on-report/) describes increasing fog along the approach and the role of familiar buildings and everyday remnants in establishing the deserted town. Our interpretation is to make civic use legible before adding uncanny details.

The user's supplied map shows neighborhoods grouped around a large lake, joined by arterial roads, with local street grids and separated landmarks. It is treated as a spatial reference. Its precise publication provenance was not independently verified.

## Implementation direction for this pass

Use a deterministic subset of settlement centers as **faded service towns**. Leave pastoral villages and other biomes available. The route remains the existing continuous drivable road.

| Layer | Rule | Purpose |
| --- | --- | --- |
| Street enclosure | Two- to three-storey flat/parapet facades, occasional stepped roof heights; front setback consistent within each district | Form a recognizable street rather than isolated cottages on lawns |
| Ground floor | Pharmacy, laundry, hardware and provisions storefronts with varied closed shutters, glazing and faded signs | Imply former daily life without relying on horror labels |
| Civic anchor | One larger municipal frontage or former community building, with a public forecourt | Establish a center and orientation cue |
| Upper floors | Repeat a plausible bay rhythm within one building; vary bay count, proportions and boarded-window fraction between lots | Avoid both identical facades and chaotic random windows |
| Material wear | Brick, dirty cream render, faded sage paint and oxidized metal; grime at bases, parapets and openings | Keep wear physically motivated |
| Public edge | Continuous pavement, clear entrance paths, sparse bins/utility posts; litter collects at curb and wall bases | Make the ground-to-building transition credible |
| Atmosphere | Seeded grey daytime fog that thickens smoothly through the district; cool night fog remains available | Foggy daylight is a key reference, not only neon darkness |
| Lighting | Most businesses dark; rare warm lamps and subdued signs; retain readable headlights | Create emphasis without turning the district into a neon strip |

Density changes should come from coherent placement and street-facing proportions, not extra props on every square metre. Do not use houses as opaque cuboids: retain visible opening recesses, sills, lintels, cornices and roof edges. Use shared materials and merged geometry; cache plans by district seed, generate outside the view, and recycle with existing chunks. Reuse the fixed two-light pool. Do not add full-screen AO, new shadow maps, or shadowed lights per storefront.

All frontage and prop placements must retain carriageway clearance and collision correspondence. Keep the road center free of debris. Any access strip must continue to its destination rather than terminate in grass or a blocking wall.

## Screenshot audit rubric

Capture the same district from an approach, side frontage, and cockpit in grey daylight, then one night view. Compare against another seed and an unchanged pastoral village.

1. Does the town read from silhouette alone: varied parapets, grouped frontage, a civic center?
2. Can the viewer infer why this building and its props are here?
3. Do sidewalk, entrance and building base meet the terrain without floating or intersecting?
4. Does fog preserve near-road visibility and progressively obscure the far district, without a flat opaque wall?
5. Are signs, windows and lamps varied but consistent with the district's palette and age?
6. Do repeated visits retain the same plan? Does moving through chunk boundaries avoid visible asset replacement?
7. Are added geometry/material batches and real lights bounded? A software-WebGL capture is not evidence of physical-phone frame rate.

## Future map-scale work — not implemented by this pass

The lake-map cue calls for a persistent regional graph: multiple named districts linked by arterial roads around a seeded water body; dry shoreline setbacks; contextual overlooks, bridges, service yards and municipal landmarks. Local streets would require drivable collision surfaces, intersection priorities, parcel subdivision, route continuity and streaming beyond the current one-road corridor. This should be a separate terrain/road-graph project. A foggy storefront district does not imply that navigable lake city already exists.

## First implementation review

Reviewed `fog-town-approach.jpg` and `fog-town-frontage.jpg` during implementation. The stepped parapets, upper-floor rhythm, closed shopfronts and grey fog establish a distinct town silhouette. The strongest remaining mismatch is domestic ground treatment: lawns and rural stone barriers still separate storefronts from the street. Prioritize continuous ground-following paved frontage and open public edges. Then soften bright window trims, diversify muted wall tones, and raise sign-panel contrast enough to communicate ordinary businesses. Additional prop density is less valuable than correcting those relationships. This is an interim critique; a later capture is required after fixes.

## Revised capture review

Reviewed refreshed approach, frontage and night captures after the grounding revision. Rural roadside walls have been removed from the town core. Paved frontage reaches entrances, muted facade variation breaks the dark-brick sequence, and lamps, wires and parking posts make the public street legible. Near-road visibility remains clear while distant buildings fade into the grey fog. Night lamps are sparse and the car/headlights remain readable. No visual blocker was identified in these three views for the bounded district pass.

Remaining limits are explicit: grassy voids between lots still prevent the impression of complete urban blocks; facade/window components and material aging remain simplified; localized gutter litter, drainage and wet-asphalt variation are lighter than in the reference. Those require further parcel-depth and surface-detail work. The captures support a distinct fog-town aesthetic, not equivalent fidelity to the reference or a completed lake-city network.
