# Driving, bridge and atmosphere repair audit

2026-10-31. Desktop, Three.js / Rapier. The existing procedural world and station catalogue remain in place; no new dependency or art asset was introduced.

## Causes and changes

- **Floating asphalt / road mounds:** the road shelf was only 25 cm wider than the asphalt while terrain triangles span 4 m. Coarse interpolation could cut through or sit several metres beneath the road. Extend the graded shelf six metres beyond the asphalt, blend the outer bank and lake excavation, and reserve terrain clearance beneath elevated ramps. Non-bridge samples now agree within 4.3 mm across three seeded 13.5 km routes (previous worst gap 3.45 m).
- **Misplaced rails:** rails previously used a 3.45 m outer offset and sampled the slope below the road. Road and bridge barriers now use the same 1.05 m shoulder offset, with supported bridge edges, continuous approach rails and matching collision cells. Ramp merge openings extend through the first three metres of elevation, preventing the new edge rails from blocking the flyover entrance.
- **Black bridge:** opposite-wound triangles shared vertices in concrete fascias, cancelling lighting normals. Normal-mapped zero normals contaminated the bloom pyramid. Use a single winding and double-sided material, and sanitize non-finite/high radiance in the existing bloom high-pass stage. No additional postprocessing pass.
- **Toppling / abrupt reset:** lower the chassis centre of mass and add bounded roll damping only while wheels contact ground. Sustained rollover, falling, water and boundary recovery share the manual reset path. Fade out for 0.48 s, render a black frame before relocation, wait at least 0.22 s and until nearby terrain/trees are prepared, then fade in for 0.78 s. Input and simulation accumulation pause during recovery; photo mode cannot interrupt it. Unsafe poses no longer evict the last safe scenery during fade-out. Under full black, skip mirror/shadow/postprocessing draws and increase cooperative terrain work from 2 to 12 ms per frame until ready.
- **Visible streaming:** preserve the 81-tile reserve and 121-tile ceiling. Prepare full trees at 155 m; retain foliage chunks until every instance is beyond its shader fade, rather than culling by a too-short centre distance. Fog extinction exceeds 99.8% by 220 m in the tested climate envelope. Chunk generation in the 13 km queue test begins at least 251.8 m away. This conceals streaming under normal travel; it is not a guarantee for arbitrary GPU stalls.
- **Flat sky / sunny seasons:** sample cloud noise on a curved three-dimensional direction domain instead of a planar projection. Keep cloud coverage above 90%, a persistent mist floor and restrained daylight. Remove clear weather and autumn/summer palette changes; retain winter, overcast daylight, rain and gloomy nights.

## Automated verification

- `road-safety.mjs`: road support, 800 continuous bridge/approach barrier cells, unit bridge normals, safe fade ordering, rollover recovery, high-speed swerve.
- `drive-structures.mjs`: drive six seeded flyovers plus underpass and overpass, including merge clearances.
- `lake-bridge-driving.mjs`: traverse a real generated bridge over water without recovery.
- `physics-regression.mjs`, `world-boundary.mjs`, `driving-cameras.mjs`: vehicle controls, water/boundary return and camera state.
- `gloomy-weather.mjs`, `climate-generation.mjs`, `night-scene.mjs`: bounded gloom, fog visibility, continuous weather and night lighting.
- `terrain-seams.mjs`, `terrain-boundaries.mjs`, `cooperative-geometry.mjs`, `roadside-planner.mjs`: terrain seams, scheduling and shared rail geometry.
- `scenery-streaming.mjs`: 12.98 km, 61,171 retained-tree identity checks, maximum 97 resident chunks against limit 121; revisit determinism and lateral exploration bounds.
- `streaming-pool.mjs`: resource reuse, retired mesh detachment, bounded pools and direction-aware preparation.

## Visual checks and limits

Browser captures use the actual production build and Chromium WebGL via SwiftShader, not concept images. The bridge fixture uses seed `evergreen`, road z = -6926. Both camera modes render with bloom enabled after previously yielding a black frame. Other fixtures cover the bridge approach, curved overcast sky, night rain and recovery transitions. See the browser JSON reports in `artifacts/` for outcomes and the public review page for selected captures.

This verifies deterministic samples, not every possible procedural seed. Software rendering is suitable for visual/error checks but does not establish desktop GPU frame rates. Radio playback and general audio were not retested in this repair pass.

## Publication

Production deployment `dpl_CcPd5D3ADrWkmjhkDseMmHaC6Wzf` is READY at https://everwild-exploration.vercel.app. The reviewed bundle, stylesheet and selected captures were compared byte-for-byte with the production alias. Gallery: https://everwild-exploration.vercel.app/review/driving-repairs.html.

The browser water and rollover rerun passed with all 81 terrain chunks retained, zero pending chunks at return, and no console/page errors. A failed earlier water test exposed eviction during fade-out and was fixed before release. The final readiness unit check additionally requires terrain to 180 m and full tree geometry to 100 m before revealing a cold return.
