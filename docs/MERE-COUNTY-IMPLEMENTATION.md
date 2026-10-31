# Mere County encounter implementation

The planner and art director inventoried the existing signs and independent prop rolls before choosing a shared regional print archive. Art direction is in MERE-COUNTY-ART-DIRECTION.md. The implemented content is deliberately small: three physical compositions, 24 prints, and stable relationships between those prints and ordinary destinations.

## Generation

Alea derives independent streams from the world seed, district, host and selection channel. A 4.8 km district selects a print family and edition. A 2.4 km candidate cell has a 58% opportunity to nominate one suitable host; this is a ceiling, not a guaranteed spawn. Adjacent nominations compete deterministically to preserve a 900 m minimum separation. Queries in different orders and cache eviction cannot change a result. Planner cache: 64 cells; billboard cache: 96 cells.

Hospitality requires a real cafe, service stop or lodge with a clear window-side apron. The table avoids the central doorway and access aisle. A return box requires an existing village shelter or civic noticeboard. Survey markers require an actual viewpoint and pull-off, clearance from its existing furniture, and three outward terrain rays sampled at 8, 20, 45 and 90 m. All three must clear eye height and descend at least 3 m by the last sample. A viewpoint can carry a survey sub-edition while preserving its district identity. Sparse samples are a useful rejection test, not a proof that every possible camera ray is clear.

All encounter footprints must be dry and gently graded, clear of the main road, buildings and pedestrian/vehicle approaches. Deliberately empty grassland biomes are excluded. Trees, garden fillers and utility poles respect encounter clearances. Ordinary commercial approach billboards use the host district's print family and avoid branch roads, water, steep ground and open grassland. The old forced opening billboard and random chair/lamp/clock injections are retired. Standalone fountains, monumental billboards and lonely towers are no longer selected by the place planner; legacy rendering fixtures remain supported.

## Rendering and lifecycle

The generated atlas is one shared sRGB texture and one non-emissive standard material. UVs address all 24 cells with inset edges. Geometry is merged by material, with at most 938 triangles and eight material batches in one encounter. No extra lights, shadows maps or postprocessing passes are introduced. Existing scene lighting and weather illuminate the objects; exposed solid materials use the existing snow uniform.

A descriptor owns its visible composition and matching solid colliders. Only the descriptor's spatial chunk creates it. Chunk retirement disposes owned geometry; the shared atlas and materials live until world disposal. No runtime image generation or network asset service is required.

## Screenshot critique loop

The first captures revealed survey stakes hidden by a noticeboard and a cliff-facing site, a garden tree obscuring a return box, a table against a blank rear facade, an overly formal framed table print, and a utility pole crossing a billboard. The corrective pass adds actual vista qualification and fixture clearance, reserves room around garden/filler trees, moves the table beside front windows, replaces its frame with a loose postcard, and keeps utility poles outside billboard footprints. The final survey pass removes metal shoes and samples the ground under each stake separately, burying its foot by 6 cm with matching collider placement.

The review page distinguishes the generated production sheet from actual game screenshots. Captures use software WebGL; they are visual evidence, not a desktop hardware performance benchmark. Overall foliage and building fidelity remain separate work from this encounter pass.
