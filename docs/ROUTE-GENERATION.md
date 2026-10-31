# Seeded road generation

The road now uses **Alea 1.0.1** with cubic B-splines instead of repeating sine waves. Every control point is generated from the world seed, a separate component name, and its integer index. Asking for a distant segment, revisiting a segment, or changing chunk generation order returns the same road. No random state needs to be replayed from the starting position.

## What the Slow Roads sources establish

The creator's [2022 technical overview](https://anslo.medium.com/slow-roads-tl-dr-a664ac6bce40) describes Alea for repeatable worlds, a heightmap-guided road search, smoothing at different resolutions, and terrain meshes that blend into the road. His [original discussion](https://www.reddit.com/r/proceduralgeneration/comments/yauf3q/slowroadsio_my_javascript_project_to_generate/) identifies gradient, water, intersections and natural route character as the important routing constraints. These are primary sources, read on 2026-10-29.

Our implementation adopts reproducible randomness, smooth route constraints and a shared route definition for terrain, physics and roadside placement. It does **not** reproduce Slow Roads' terrain-search algorithm or use its code/assets. The [Alea package page](https://www.npmjs.com/package/alea) returned HTTP 403 to the research browser; the installed package and its source were inspected locally.

## Current implementation and guarantees

`createRoute(seed)` returns `center(z)` and `height(z)` in metres. Travel advances toward decreasing z; positive coordinates work too. Analytic first/second derivatives, longitudinal `grade(z)`, plan-view `curvature(z)` and `sample(z)` are available for diagnostics and road annotations.

Two independent horizontal fields use 180 m and 720 m knot intervals. Their amplitudes are 34 m and 18 m. This gives varied local bends within a broader, slower wander. Elevation uses independent 480 m and 180 m fields, with amplitudes of 10 m and 2 m around a 16 m datum.

Uniform cubic B-splines are C2 continuous, including across negative-coordinate knot joins. Their nonnegative basis weights sum to one, so their values remain inside the knot range. Their first derivative is a weighted combination of adjacent differences, and their second derivative interpolates second differences. Consequently the following are conservative mathematical bounds for every seed:

| Constraint | Bound |
| --- | --- |
| Road centre x | −52 m to +52 m |
| Road elevation | 4 m to 28 m |
| Absolute elevation derivative | 6.389% maximum |
| Actual longitudinal grade | No greater than the elevation derivative |
| Plan curvature | 0.004337 per metre maximum |
| Plan turn radius | At least 230.6 m |
| Cached control points | At most 192 |

Since z is strictly monotonic along the route, the centreline cannot cross itself in plan view. The curvature bound also prevents local cusps in normal offsets up to the existing 7.5 m roadside verge. The ±52 m corridor preserves the current chunk-ownership assumption. Terrain, collision surfaces and buildings must call the same route functions rather than maintain their own formulas.

Control-point caching is bounded FIFO; eviction only affects cost. Route generation has no authored end, but this does **not** solve floating-point precision over arbitrarily long drives. Floating-origin rebasing remains future work.

## What remains outside this planner

There are no mapped water bodies or water-aware detours. The minimum elevation merely clears the nominal sea-level datum of zero; it is not evidence of water avoidance. The road currently constrains terrain around its corridor, rather than searching the underlying terrain for a route. It cannot form hairpins, loops or freely turning mountain passes. A future terrain-aware planner will need route history, exclusion zones, a search/turnback strategy and a persistent representation for revisits.

## Verification

Run `node tests/route-generation.mjs`. The test samples 100 km at 5 m intervals, checks analytical corridor/elevation/grade/curvature bounds, tests C2 joins and analytical derivatives, verifies seed variation and order-independent regeneration after cache eviction, and checks the cache limit. These tests validate the route representation; the separate physics and browser regressions validate how the game consumes it.
