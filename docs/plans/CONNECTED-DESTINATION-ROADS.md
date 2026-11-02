# Connected destination roads and monumental, drivable sites

Planning review: 2026-11-01. Baseline: `dcb3dbdc5bbcb981395665a35d439b675514b07b`.
Status: proposed implementation, based on a read-only road, destination and library audit with three agents. The routes, dimensions and buildings described below are design targets, not completed gameplay.

## Intended experience

The highway presents a readable choice. Continue through the county, or follow a proper paved branch towards a different district. That branch can cross another road on a supported flyover, divide again where useful, and become the road through a substantial destination. The player drives under architecture, enters a hall or court, stops somewhere worth photographing, and leaves by a legible road.

Use the supplied interchange photograph for its directional ramps, sweeping curves, gradual separation and independent road levels. Begin with compact directional Y splits and selected two-level crossings. Introduce three-way choices through spaced decisions. Large interchanges belong where several useful corridors meet; long quiet highway stretches remain part of the world.

Every branch must reach a destination, useful viewpoint, local road or distinct onward connection. Its road language stays continuous: asphalt, lane boundaries, shoulders, barriers, drains and supported bridges. Reveal a place through its terrain and silhouette before the final entrance. Maintain the deserted, gloomy county and its existing Night Survey identities.

## What the audit established

| Current behavior | Source | Consequence |
| --- | --- | --- |
| Flyovers are explicitly loops that rejoin the trunk; roughly 940–1,040 m long, with 34–38 m offset parameter and a 9 m rise. | [branch-roads.js](../../src/branch-roads.js) | A flyover offers elevation but no new destination or route choice. |
| Secret sites have separate, bounded journey networks with sampled X/Z/Y, arc length, junctions and a local spatial index. | [authored-journeys.js](../../src/authored-journeys.js), [authored-sites.js](../../src/authored-sites.js) | There is useful infrastructure to extend rather than replace wholesale. |
| Current approach surfaces do not consistently use the highway's complete shoulder, marking and junction grammar. | [authored-approaches.js](../../src/authored-approaches.js) | Access can look like a detached service driveway. |
| Sites broadly flatten their reserved rectangles; arrival furniture and forecourts repeat. | [authored-sites.js](../../src/authored-sites.js), [authored-discovery-scenes.js](../../src/authored-discovery-scenes.js) | Larger dimensions alone would produce larger flat pads. |
| Heroes already include a 68 m lighthouse and a 116 × 82 × 58 m observatory, while major building volumes use solid colliders. | [authored-discovery-plans.js](../../src/authored-discovery-plans.js), [authored-discovery-scenes.js](../../src/authored-discovery-scenes.js) | Perceived scale and actual internal circulation need separate work. |

The ten authored secret sites are distinct from the ordinary mall, church, apartment and records-building landmarks in `landmark-catalog.js`. This work primarily concerns the authored sites.

## First complete playable slice

Use Return Crossing to prove the road and vertical-crossing infrastructure, then expand North Meridian Observatory into a drivable research campus. Keep the telescope dome as the recognisable landmark; add an instrumentation/assembly hall and a service arcade suited to vehicles.

```mermaid
flowchart LR
    H[Highway arrival] --> J[Readable highway split]
    J --> T[County through route]
    J --> R[Research district branch]
    R --> F[Supported flyover across a real road]
    F --> D[District fork]
    D --> V[Survey viewpoint and turning head]
    D --> A[Research campus road]
    A --> C[Covered service arcade]
    C --> I[Drive-through assembly hall]
    I --> P[Open instrument court and photo bay]
    P --> E[Separate outbound road]
    E --> M[Downstream highway connection]
    T --> M
```

This is a topology sketch. Exact crossings, directions and distances depend on valid terrain and clearances. A road crossing in plan is connected only when there is a real junction; bridges crossing above it remain separate graph edges. Return access must work for highway travel from either direction. Lane-separated layouts require the appropriate paired ramps or a safe turning connection, not a forced turn across a protected carriageway.

The destination experience must begin at the highway decision and continue through the building to the outbound connection. Driving straight through the county remains a valid choice. The viewpoint branch earns its place through a separate vista and safe return, rather than a blocked dead end.

## Shared road-network design

Retain the existing trunk through an adapter. Extend the sampled journey representation into a bounded, deterministic world-space network:

- **Nodes:** stable IDs, connection ports, compatible headings/grades, actual at-grade joins and route destinations.
- **Edges:** stable IDs, endpoints, sampled centreline and arc length, tangents, width/lane profile, shoulders, surface, target speed, ground/deck classification and bounds.
- **Junctions:** shared junction patches, tapers, gores, paint, barrier ends and signs generated from those same ports. Avoid overlapping independent ribbons at the join.
- **Structures:** deck top, underside/thickness, abutments, piers, railings and exclusion volumes. Check supports against every lower route and its camera envelope.
- **Queries:** spatially indexed candidate surfaces with height and route context. A single nearest X/Z point or `branchAt(z)` cannot distinguish several roads or stacked levels.

Rendering, terrain grading, collision, vegetation exclusion, signs, maps and recovery consume the same plan. Extend the existing diagnostic sampling for grade, curvature and crossings. Use stable seed/ID channels and bounded caches; chunk request order must not change connectivity or geometry.

Reserve anchors and corridors before towns, roadside props and vegetation are populated. Co-plan the destination and its road against terrain/water constraints; reject an unsuitable candidate and search again. Avoid recursive dependencies between road reservations, building placement and developed-terrain sampling.

Grade road corridors and individual foundations. Preserve natural land between them. Ground roads use cut/fill, drainage and retaining walls; elevated roads use independent deck meshes and colliders. A terrain heightfield cannot represent a bridge and the road below at once.

### Initial geometry targets

These are proposed game QA targets to validate with the production car, not claims of compliance with road-design codes. They apply to new or rebuilt sections, not an unreviewed rewrite of every existing road.

| Item | Starting target |
| --- | --- |
| New highway/ramp grade | Prefer ≤6%; reject >8%; continuous grade through crests and landings. Remain near-level until a diverge has separated. |
| New highway bend | Radius ≥180 m around 80 km/h; verify lateral acceleration and wet driving. |
| Exit/ramp bend | Radius ≥80 m around 50 km/h; provide a readable deceleration section before tighter campus turns. |
| Campus road | At least 7.5–8 m clear pavement; roughly 12 m or larger centreline turn radius at low speed, checked with a swept car envelope. |
| Lower-road headroom | At least 6.5 m to the upper deck underside across the usable road width, plus verified camera clearance. Deck thickness is additional to this gap. |
| Research hall portal | Approximately 10 m clear width × 8 m clear height; test the chase camera independently. |
| Campus turning court | Approximately 40–45 m unobstructed diameter for the first slice; validate both entry directions. |

Dimensions, radii and speed limits must agree. A smooth spline alone does not guarantee a drivable road: validate its curvature, curvature changes, grade and swept boundaries, especially at offset lane edges and forks.

## Architecture and internal driving

Create scale through the composition of structures, the approach reveal, repeated structural bays and human-sized details. Keep conventional doors, stairs, rails, loading furniture and the car at their normal size. Separate the photograph stopping bay from the through route.

| Archetype | Proposed massing | Drivable experience |
| --- | --- | --- |
| North Meridian research campus — first slice | Approximately 280 × 320 m across several terrain terraces. Retain the dome. Add a 100–120 m long, 50–60 m wide, 24–30 m high instrumentation hall. | Continuous 8 m lane through a service arcade and actual hall shell, then an open instrument court and separate exit. |
| Industrial research works — later | Develop the relay/waterworks identity with a 140–180 m process hall, 60–90 m landmark structures, pipe bridges, heavy foundations and normal-sized support rooms. | Road below a gantry, a vehicle-rated loading/assembly shed, equipment court and outer return road. Process vessels remain solid and credible. |
| Monumental survey sanctuary — later | Develop Last Mile's survey-frame identity into a terraced stone/concrete complex, approximately 180 × 240 m, with 45–65 m pylons and a 12–14 m vehicle passage. | Road through an open colonnade, broad valley court, photographic pull-off and a second exit. Alignment, weathering, proportion and absence give it a mystical character. |

For the first slice, replace solid volumes only where a real passage is designed: split walls around openings, model columns/roof/supports, provide a supported floor, and build colliders from that shell. Driving inside a research hall should feel plausible; the telescope itself remains specialised equipment space.

Adapt all ten routes after the slice passes. Give each a suitable internal drive: terminal bays, conservatory service arcades, quay streets, reservoir inspection roads, audience aisles and courts. Preserve narrow pedestrian piers, pools and machinery behind credible vehicle barriers, with substantial vehicle-accessible spaces elsewhere in those sites. Temple and factory treatments are authored variations, not a universal entrance kit applied to every destination.

New visual assets require an ImageGen reference before modelling under [AGENTS.md](../../AGENTS.md). Generate cockpit-scale approach, arrival and interior concepts, then compare actual game captures to them. Concept pictures never serve as implementation evidence.

## Integration work required for reliability

- **Streaming:** the world already follows the car in X/Z, but normal priority direction uses Z motion and journey lookahead follows one edge. Extend it to heading/arc length, both candidate branch prefixes near a fork, and the selected route afterwards, within current chunk/worker limits. Check long lateral travel, reversals and branches that loop back in Z.
- **Large sites:** a whole destination is currently owned by its centre's terrain chunk. Use deterministic sections or extent-aware site residency so outer courts and halls do not unload under the car. Share template geometry and retain predictable eviction.
- **Collision:** query intersecting bounds rather than rejecting long structures by their centre distance. Use the same sampled cells for road rendering and collision. Include the active upper/lower surfaces without welding their levels together.
- **Recovery and boundaries:** store a safe edge ID, arc length, lateral offset and surface level, replacing trunk-only `lastSafeZ`. Verify every approved corridor against the world boundary, water and fallen-vehicle checks; supported roads and interior floors must not trigger recovery.
- **Cameras:** test cockpit and chase views at portals, roofs, piers and ramps. Add suitable camera obstruction handling where geometry requires it. Car headroom alone is insufficient.
- **Discovery/navigation:** use explicit arrival volumes rather than growing discovery radius with a campus rectangle. Direction signs and maps use actual graph reachability. Keep clue-led discovery, and avoid exposing all secret locations as compulsory map markers.
- **Versioning:** preserve site IDs and finds, deliberately bump the layout/directions version from 3, and resolve older seed/site links to the named site with updated directions. Old coordinates cannot be promised unchanged.

Relevant integration files: [world-streaming.js](../../src/world-streaming.js), [world.js](../../src/world.js), [physics.js](../../src/physics.js), [world-boundary.js](../../src/world-boundary.js), [cameras.js](../../src/cameras.js), [discovery-journal.js](../../src/discovery-journal.js), [survey-wayfinding.js](../../src/survey-wayfinding.js), [discovery-silhouettes.js](../../src/discovery-silhouettes.js).

## Library decision

Recommendation: keep the installed Three.js curve primitives and build the topology, cross-sections, constrained joins and validation around the existing journey code. Use a road-mesh library only if a later isolated prototype proves it reduces work without breaking shared collision/terrain/streaming ownership.

The agent checked official npm metadata and package READMEs for [@web-3d/road](https://registry.npmjs.org/@web-3d%2froad), [@three3d/road](https://registry.npmjs.org/@three3d%2froad), [@scenoco-three/splines](https://registry.npmjs.org/@scenoco-three%2fsplines), and [cornu-spline](https://registry.npmjs.org/cornu-spline). The road packages supply useful strip/junction/gore geometry, but the reviewed renderer's Three.js peer range excludes the game's installed 0.180 and includes an unpinned `latest` dependency. The reviewed material did not establish seeded world planning, Jolt integration or terrain/streaming support. Spline helpers address curves, not the complete destination-network problem. No new dependency is proposed in this plan.

## Work packages and order

1. **Baseline and references:** fixed seeds, current approach/arrival captures, route/collision/streaming measurements, then new visual references. Record the first slice's exact driving itinerary and expected decisions.
2. **Network and junction foundation:** trunk adapter, world-space road edges, valid ports/join patches, collision decks, reservations and Return Crossing. Prove physical driving above and below the crossing in both directions before wider migration.
3. **Complete research route:** split, flyover, destination fork, campus route and separate highway connection. Integrate terrain, signs, recovery and branch-aware streaming. Use this to verify the whole journey while architecture is still simple.
4. **Monumental, hollow architecture:** research hall, arcade, varied terraces, skyline and distant representation. Build the actual internal drive and photo bay; integrate camera clearance and existing pooled practical lights.
5. **Acceptance and correction:** capture the same full journey as the baseline, inspect visible defects and drive every alternative. Fix pavement seams, support conflicts, floating edges, repetitive pads and inaccessible spaces before presentation.
6. **Rollout:** use the proven system for selected three-way junctions and the other nine destinations. Give each a distinct role and silhouette, then retire replaced loop-only flyovers and redundant approach logic.

Parallel implementation roles can own network planning/geometry, destination architecture, and QA/capture, with integration work on shared `world.js`/`physics.js` coordinated sequentially. Avoid simultaneous competing edits to those files.

## Acceptance gates

- Every advertised branch reaches its named district/site; every traversable destination has a valid return route. Optional spurs end at a genuine reward and a safe turn.
- Junction pavement is continuous across the full swept car envelope, including lane edges, barriers and chunk seams. No mismatched heights or hidden collision steps.
- Grade/radius/headroom targets pass continuous sampling. Bridge clearance includes its underside and lower road/camera envelope; support placement clears all roads.
- Actual Jolt drives cover every branch, merge, interior and exit in both directions, including both levels of crossings. No teleport shortcuts or recovery resets count as a successful drive.
- Test several fixed seeds, negative/positive coordinates, reversed travel, reload/revisit, and different chunk/query orders. Bounds, water and old shared links behave intentionally.
- Sites stay resident and collidable while the car is inside them. Fork lookahead and collision rebuilds remain bounded through lateral travel and high-speed decisions.
- Preserve existing light/shadow/pass/texture budgets. Start with existing per-site ceilings of 85k triangles, 40 material draws and 64 collision solids, with authored template buffers under 32 MiB. Verify runtime draw counts after sectioning; splitting a site can increase draws even with shared materials.
- Review CPU p95/p99, worst streaming/collision slices, memory, draw calls and geometry against the recorded baseline. Hardware FPS parity remains unestablished until comparable hardware runs are available.
- Actual gameplay review includes highway decision, ramp/crossing, first silhouette, arrival, cockpit interior, chase-camera interior, stopping/photo bay and outbound connection. Use wet dusk and foggy night plus a brighter inspection condition. An overhead screenshot alone is insufficient.

Extend existing tests including `procedural-road-network`, `flyover-continuity`, `flyover-directions`, `route-elevation`, `discovery-journeys`, `discovery-highway`, `discovery-driving`, `authored-discovery-renderer`, `world-boundary`, `world-lifecycle` and `scenery-streaming`, then run the repository's quick and world check suites. The current world runner registers only a subset of these checks; add an explicit bounded road-network acceptance suite so passing the default suite cannot silently omit the new routes. Existing detour drives start separately on individual edges, so add a single uninterrupted itinerary that proves every transition. Update obsolete assertions that require decorative loopback behavior rather than preserving that behavior to satisfy old tests.
