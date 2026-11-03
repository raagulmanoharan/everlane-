# Destination roads and meadow terrain

The access roads could double back after leaving the highway, and the lighthouse
approach crossed its own quay loop. Old decorative railings duplicated the
road-edge barriers. Separate asphalt ribbons, parking aprons and hall floors
could overlap. The entry and exit mouths displayed nearly identical signs.

## Repairs

- Keep the highway departure tangent ahead of the first inland waypoint on
  either roadside. Use tangent circular arcs for approach and exit bends.
  Widen the harbour, orchard and relay corners and the outbound elbows.
- The lighthouse reaches the quay once. Its road layout mirrors with the
  highway side, preserving a separate return route and the pedestrian pier.
- Level intersections have one pavement owner. Subtract duplicate footprints,
  weld cut vertices to the adjoining road height, and use the same triangles
  for visible pavement and Jolt collision. Clip paint, shoulders and existing
  apron tops consistently. Bridges retain their separate levels.
- Place flat photo turnouts on a level span. Protect highway bends and exposed
  access-road curves/grades, with openings for connecting streets and bays.
  Remove the obsolete lighthouse/cliff fixture rails; avoid parallel barriers
  beside the highway. The guard geometry is shared by render and physics.
- Main entrances get advance signs and a turn confirmation. Secondary mouths
  say RETURN ACCESS and point toward the actual main entrance. Interior exit
  boards say COUNTY ROAD / WAY OUT. Optional spurs explicitly say DEAD END and
  show the way back. Roads remain bidirectional.
- Cache the ten immutable pavement networks during loading, yielding between
  sites. Intersection clipping does not run every frame or on every revisit.

## Grounds

`meadow-relief.js` adds seeded, world-anchored hummocks and shallow swales at
12–33 m scales, with a slower warp to break repetition. The observatory's old
repeating wave field is replaced with irregular broad rises. These are real
height changes on the existing 4 m terrain mesh, shared with collision and
vegetation roots. There are no extra terrain draw calls or animated CPU updates.
Small scanned soil detail remains in the existing ground PBR material.

Relief fades smoothly before road-support shelves, foundations, garden beds,
pedestrian paving, photo bays and shore basins. A mild concavity tint helps
read hollows without adding a shader pass. Grass and low plants now exclude
actual foundations and paths instead of the entire campus rectangle. The obsolete
rectangular forecourt grading/exclusion is removed where no paved court exists. Existing
bounded grass/plant/rock meshes are reused. More of those bounded instances
can be visible around a campus; this is not a claim of zero rendering cost.

New harbour road reservations legitimately change evergreen's nearby visible
village parcels from 13 to 10; the skyline anchor is preserved. Building-pad
grading remains authoritative at admitted foundations, but its outer feather
cannot raise soil through a neighbouring access road. This caught and repaired
a reservoir exit conflict during the terrain support checks. The side-entry
gate at the lighthouse was restored without overlapping the road-edge rails;
its full drives were repeated in both test worlds after this correction.

## Verification

The expanded sweep covers every destination in seeds `42`, `1`, `-379914100`,
`98765`, `2026`, `73`, `0`, `-1`, `2147483647`, `-2147483648`, `123456`, `71935`.
It checks complete pavement footprints, including highway and cross-destination
intersections, rather than only centreline crossings.

| Check | Result |
| --- | --- |
| Destination networks | 120 |
| Pavement cells | 87,700 |
| Cells needing clipping | 4,387 |
| Invalid remaining pavement overlaps | 0 |
| Tightest approach/exit radius outside campuses | 32.98 m |
| Maximum road grade | 6.59% |
| Highway bend protection checks outside legitimate openings | 122 |
| Main-highway centreline audit | 300 km over three seeds; no self intersections |
| Assembled scene audit | All ten destinations in three seeds; aprons, duplicate rails and sign clearance |
| Full production-car journeys | All ten destinations, both directions, two seeds (40 drives) |
| Full route distance | 84.87 km simulated |
| Bend stress drives | 16 at 9 m/s (32.4 km/h); maximum lateral error 1.05 m |
| Meadow/road support | 20 sites; 3,093 road samples, 90 foundation checks |
| Ground-cover admission | 21,114 unbuilt, dry campus samples eligible for plants |
| Relief field range in sampled area | −2.06 to +2.16 m, before local masks |
| Quick regression suite | 57 checks passed |

The full drives traverse highway → main approach → campus where present →
exit → highway without teleporting between route edges. Separate stress drives
exercise the tightest harbour, orchard, relay and winter bends. Actual signs,
shared surface geometry, real car collision and terrain support are checked.

Also checked: building grounding, gate grounding, lighting fixture grounding,
procedural-road connectivity, highway openings, flyover continuity/directions,
lake-bridge driving, terrain seams and recovery. No departures, launches or
resets in the passing drives. See `road-safety-results.json` for retained data.

Reproduce with:

```sh
ROAD_AUDIT_SEEDS=42,1,-379914100,98765,2026,73,0,-1,2147483647,-2147483648,123456,71935 node tests/road-junction-safety.mjs
DESTINATION_SEEDS=42,-379914100 node tests/all-destination-driving.mjs
node tests/destination-scene-roads.mjs
node tests/road-bend-driving.mjs
node tests/meadow-relief.mjs
npm test
```

`node tools/run-checks.mjs roads` runs the road regression suite.
`tools/capture-road-safety.cjs` captures the actual game with fixed seed/time;
`ALL_SITES=1` captures entrance, arrival and exit for all ten. `VIEWS=arrival`
provides a shorter terrain review. See `/review/road-safety.html`. Reference
images are documented separately in `docs/art-direction/REFERENCE-FIRST.md`.

The ten revised arrival captures report 1.36–2.80 million submitted triangles;
the prior road-only arrival captures reported 0.83–2.64 million. Individual
formerly bare campuses, especially the observatory, add substantially more
vegetation. These are matched-view render counts, not FPS or frame-time results.
The total streaming radius, terrain grid and vegetation capacity remain bounded.

## Limits

This finite seed/route audit does not prove every possible generated world.
Access roads are designed for their posted low speeds, not highway-speed
cornering. Slow campus junctions retain tighter geometry. Browser captures run
on software WebGL here, verifying geometry and shader execution rather than
desktop GPU frame rates. New guards use existing batches; the smaller cleared
lawns admit more vegetation within the existing streaming and instance bounds.
