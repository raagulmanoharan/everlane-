# Reality audit — 30 October 2026

## Method
A separate reality auditor captured the running game, reviewed each location, and checked the revised build. The context planner reviewed placement dependencies and wrote the future industrial district specification. Captures use seed `evergreen`, landscape 1200 × 600, touch/mobile rendering, and Chromium software WebGL. These are gameplay renders, not concept images. Software rendering is unsuitable for phone FPS claims.

Baseline: village at -1420, diner at 122, woodland playground at -57480, cliff at -2900. Candidate: same village/cliff/old playground locations, qualified playground near -17824 and diner near -82464. New sites are explicitly different locations; they are not same-location visual comparisons. Full camera, weather, build, and renderer state is recorded in artifacts/reality-audit-{before,after}.json.

## Findings and changes

| Finding | Change | Remaining limitation |
|---|---|---|
| Isolated playground chosen in woods | Require a real settlement within 500 m of its developed edge, a clear separation from existing lots, open biome, and qualified ground. Rejected slots become undeveloped landscapes. | Settlement association is not a complete pedestrian-network simulation. |
| Places selected independently of terrain | Sample nine points over a road-oriented footprint on both sides using the actual terrain before building/landmark grading. Reject water, >7 m relief, >8 m cut/fill, road grade ≥4%, or high curvature. Prefer the suitable, less disruptive side. | Sparse samples are not a continuous footprint guarantee. Village lots themselves still use their existing generator. |
| Café could become isolated mall/tower | Restrict rural-highway cafés to café, diner or fast-food styles; retain broader repertoire near settlements. | Existing architectural assets still repeat visibly. |
| Playground looked like equipment on a slab | Ground-following surface, access path, opening, low fence, bench and bin. Fence and furniture have colliders; plants clear the path. | The playground needs more regional identity and wear variation. |
| Cliff showed a regular texture grid | World-anchored low-frequency UV warping, rotated secondary scales and broad tint variation, shared by near/far ground. | This reduces periodicity; it is not photogrammetry or a guarantee of no visible repetition. |
| Loose rock appeared detached on a slope | Traced its projected position and found a 30° supporting slope. Restrict loose stones to ground normals above .96 (about 16° maximum slope). | Large embedded cliff formations need separate placement rules. |
| Forecourt edge exposed by coarse terrain | Extend the flat graded core 4 m beyond the lot and feather to natural ground over the next 12 m. | Compounds still have simple rectangular footprints. |
| Parking paint became a dotted grid | Two wider-painted parking rows with a central access aisle. | Distant subpixel paint still depends on antialiasing and resolution. |

## Validation
- Deterministic place plans retain all 14 module categories across the sampled 200 km route; eviction and query order do not change plans.
- Context tests cover 206 qualified sites over three seeds, flooded/steep rejection and 33 opposite-side choices.
- Landmark geometry, collider clearance and resource disposal checks pass.
- Level landmark pads, shared terrain seams and plant-to-visible-triangle grounding checks pass.
- Car drives from road into a compound in the physics test; weather-sensitive fixture halos remain functional.
- Six flyovers, a tunnel and an overpass remain physically traversable in regression tests.
- Streaming test over 12.98 km remains bounded (97 peak resident chunks versus 121 allowed).
- AO remains disabled. Ground de-tiling adds two rock-texture samples per ground fragment but no new textures. Geometry uses existing material batching; no per-frame place generation was added.
- Production Vite build passes, with the existing large-bundle warning. No actual handset benchmark was performed.

## Outstanding art-direction work
The village remains a sparse ribbon of repeated buildings, rather than a convincing civic center. Commercial grounds need more varied paving, drainage, planted edges and service areas. The audit does not certify the world as photorealistic. Those observations remain visible in the gallery rather than being hidden by selective framing.

## Industrial districts
See CONTEXTUAL-INDUSTRIAL-DISTRICTS.md. Large factories and nuclear facilities are **planned, not built**. They need district-scale footprints, service roads, utility connections, cooling-water context, terrain qualification and distant LODs. A permanent cold biome may support the proposed remote snowy mood; a passing snowstorm must not cause a reactor to appear.
