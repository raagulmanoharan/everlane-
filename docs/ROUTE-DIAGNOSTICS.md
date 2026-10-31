# Road routing and diagnostics

The route remains a deterministic spline expressed as `x(z)` and `height(z)`. The monotonic forward coordinate makes the main centerline non-self-intersecting and keeps chunk streaming and physics bounded. It also means the road cannot make arbitrary turns or use the full backtracking planner described by Slow Roads' creator.

A seeded world-coordinate landscape supplies height and sparse lakes independently of the road. Each bend knot samples nine reproducible alternatives, scoring terrain slope and water; rejected alternatives exert a local repulsive penalty on later trials. This is a local candidate repulsor, not a persistent record of abandoned routes. Road elevation follows smoothed terrain samples within its grade and curvature bounds. Terrain near the road is still graded to the driving surface and mountain, village and landmark rules.

If the selected spline crosses a lake, the bridge planner samples the actual road, searches up to 64 metres beyond each shore for dry landings, and checks grade, curvature, water clearance and a maximum 360 metre span. Lake basins, bridge road surfaces, rails and their Rapier colliders are generated from the same world coordinates. Bridge plans and terrain cells use bounded caches. The road's fixed forward corridor can force crossings; it cannot detour arbitrarily around a lake. The planner samples candidate positions and crossings at finite intervals and is not a proof that all seeds satisfy every possible clearance constraint.

`node tests/terrain-aware-routing.mjs` checks seeded landscape reproducibility, candidate rejection, water crossings and bounded caches. `node tests/lake-bridge-driving.mjs` drives a car across a generated lake and checks the deck, water clearance and guardrails. `npm run audit:routes` samples grade, curvature and heading change for long routes and checks non-adjacent sampled line segments for intersections. The offline audit retains the full route and is not part of the real-time planner.

## Elevation correction

The road now shares a broad 1,800 metre cubic B-spline elevation field with the independent landscape. Its 0–80 metre uplift is added to the road, terrain and lake levels; small hills and rolls are separate bounded terms. The combined analytic longitudinal grade bound is 7.56%. The broad field is evaluated by world coordinate and remains stable when chunks are revisited. `tests/route-elevation.mjs` checks meaningful opening-route relief, derivative continuity and grade limits. Horizontal routing remains constrained to the existing forward corridor.

## Bend variety

Seeded road districts now choose straight, sweeping or winding turn rhythms. Their control points blend through a common cubic spline, keeping position, heading and curvature continuous. Terrain-aware candidate searches perturb each intended path locally instead of replacing its character with unrelated random points. Districts independently vary sweep phase, amplitude and period; adjacent districts of the same kind can create longer stretches. The horizontal corridor remains bounded at ±52 metres, so this does not introduce hairpins or arbitrary loops. The conservative minimum radius is 87.9 metres; the tested 100 km sample has a minimum observed radius of 164 metres. Flyover inner rails begin only after the branch separates from the main road.
