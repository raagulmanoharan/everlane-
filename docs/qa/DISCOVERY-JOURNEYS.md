# Distinct discovery journeys

The ten destinations now use connected road networks instead of one repeated sinusoidal driveway. Existing hero architecture remains shared. Each journey has its own geometry, surfaces, grades, roadside fixtures and instructions; terrain fitting selects its address for the world seed.

| Destination | Approach and exploration |
|---|---|
| Mere Lantern Wharf | Coastal contour and headland, optional lookout, dry terrace facing the offshore lighthouse |
| North Meridian Observatory | Exposed field axis, survey stones, instrument turnout and early dome silhouette |
| Last Mile Survey Terrace | Short cliff contour, protected edge, lower viewing spur |
| Stillwater Gauge House | Pipe-lined inspection road, pump-equipment branch, reservoir viewpoint |
| Orchard Picture Field | Orchard entry behind the screen, audience aisle and perimeter exit circuit |
| Mere Departure Court | Varied street frontage, lamps and utility wires, canopy court, separate county-road exit |
| Relay Garden | Two broad switchbacks, utility poles and wires, transformer spur, elevated equipment gate |
| Blue Hour Lido | Short descending access behind a municipal wall and service building |
| The Return Crossing | Former county road through the toll canopy; exit tunnels under the highway and rejoins its opposite side |
| Winter Conservatory | Estate wall, nursery service beds, side reveal and connected return circuit |

[Gameplay review and route diagrams](../../public/review/journeys.html). The ImageGen concept sheet in `art-direction/references` was made before modeling; it is not a gameplay capture.

## Validation

- Geometry: three seeds, 30 plans, 63 connected route edges and 10,109 samples. Maximum sampled grade 8.194%; maximum centreline/visible-ground discrepancy 5.05 cm. No car-envelope overlap with the actual building and approach solids. Another 675 service-building footprint samples check vegetation exclusion, and terminal facades are checked for facing the street.
- Driving: all 21 route edges plus the reverse highway-underpass exit were physically driven with the production Jolt car: 11.25 km, all endpoints reached, no recovery. Maximum cross-track error was 2.35 m, within the road widths. The changed coastal/cliff and underpass routes were driven again after integration. A separate drive checks that the upper highway stays usable above the tunnel.
- Fresh worlds: 20 additional seeds each resolved all ten destinations and all twenty remote map/billboard clues. This checks planning completeness, not every wheel track in those twenty worlds.
- Navigation: 30 actual-network maps across three seeds, secondary highway connections, both travel directions, three return variants, two-sided unmirrored signs and clear reading corridors. Journal discoveries survive reload; copied links keep the seed, site and survey layout version 3.
- Integration: production build, renderer budgets/ownership, bounded silhouette disposal, streaming identity and resource-pool tests, tree-upload queue, botanical batches, postprocessing, weather, strange-sign placement and billboard clearance checks pass.

The streaming identity test retained at most 97 chunks against its 121 limit, preserved more than 58,000 overlapping tree identities, and first generated trees beyond 251 m. New roads and fixtures yield inside construction and prioritize upcoming route sections inside the existing reserve. Three distant recognition meshes reuse the authored shapes as position-only batches; they do not add realtime lights, reflections or tree populations.

An isolated CPU profile of 185 approach tiles, after the preceding terrain sampling stage, measured a 0.37 ms p99 construction slice and a 4.04 ms largest slice on this host. Initial planning was measured separately. These numbers exclude WebGL and do not establish desktop GPU frame rate or guarantee that the entire existing game is hitch-free. Physics measurements include cold spawn preparation and are not represented as steady frame times.

## Corrections made during review

Tests and captures exposed a coastal cusp, excessive underpass grade, disconnected return-road joins, obstructed forks, overlapping campus grading and a highway shelf bypassing the tunnel cut. Those were corrected, along with terminal facades facing away from the street and plants leaking into their footprints. Terminal lamps alternate sides within the existing lighting budget. Coastal sightlines and the terrace's outer drop were landscaped, the observatory got an early distant silhouette, optional-road mouths were tapered, correlated wetness stripes were replaced with irregular patches using a bounded hash, and the highway deck was extended beyond the coarse terrain transition so front wheels cannot drop into an entrance gap.

The latest `main` signage, rain, film-effect and surface-mist work was merged into the journey system. The full 13-frame review predates the last mist merge; the observatory and highway-underpass frames were checked again with that merged shader. The fog GPU-readback regression also passes. Its worn signs and measured highway distances remain; maps now plot every actual branch and exit. Directions no longer promise a culvert or repeated blue plates that are absent from the scene.

Some finer storytelling ideas in the original design remain future dressing: unique cafe-ticket/tide-chart hosts, historical micro-callbacks, the harbour maintenance yard, cliff enclosure and nursery sheds. The delivered change is the distinct, drivable journey and discovery system for all ten locations.

## Visual limits

The route audit does not claim photorealism. The existing coarse mountain/cloud boundary still creates angular overhead silhouettes in some views. The world's distant skyline needs a separate rendering pass; this change preserves the current weather and film treatment.

## Gameplay samples

![Observatory field approach](../../public/review/journey-north_observatory.jpg)

![Coastal lighthouse approach](../../public/review/journey-keeper_pier.jpg)

![Cliff-side approach](../../public/review/journey-last_mile_overlook.jpg)

![Town approach](../../public/review/journey-departure_court.jpg)

![Highway underpass exit](../../public/review/journey-crossing-exit.jpg)
