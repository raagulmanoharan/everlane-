# Contextual industrial districts

**Status: planned, not implemented.** This document specifies a future district system. The current game does not generate these factory or nuclear-themed complexes. Numbers below are authored game-design ranges, not engineering specifications.

## Purpose and visual language

An installation should read as a place built for a reason: a remote cold basin with a water source, transport access, power infrastructure and a coherent working yard, subsequently abandoned. Its silhouette should emerge before its entrance. Empty parking, faded shift notices, redundant gates and disconnected maintenance routes tell the story more effectively than unrelated ominous props.

A nuclear-themed site is an occasional regional landmark, not another roadside building variant. Ordinary factories can occur in former industrial corridors or settlement outskirts. Neither belongs in an unprepared woodland clearing, on a cliff face or in a village civic centre.

## Permanent geography before weather

- Derive a persistent `climateProvince` from the world seed and large-scale coordinates. Candidate provinces include cold continental basin, temperate river valley and former industrial hinterland.
- District eligibility uses this province, terrain, water and access. It must never depend on current snowfall, elapsed play time or camera position.
- A cold installation remains at the same coordinates through a thaw. Snow, fog, vegetation and wetness change its appearance without respawning its buildings.
- Water must be a persistent landscape feature. A visibly substantial lake, reservoir or future river supports the cooling-water story; a tiny decorative pond does not.

## Candidate selection and authored ranges

Sample candidates deterministically inside coarse 6–10 km planning cells. A cell may contain no district. Reserve the selected footprint before generating ordinary modules, vegetation or roadside barriers.

| Parameter | Factory district | Nuclear-themed district |
| --- | --- | --- |
| Preferred context | River/transport corridor or former town outskirts | Remote cold basin with persistent water |
| Candidate acceptance chance, after qualification | 15–30% | 5–12% |
| Minimum separation from another major installation | 4–8 km | 8–15 km |
| Main-route frontage | 180–300 m | 250–400 m |
| District depth | 120–220 m | 180–300 m |
| Public-road setback to principal buildings | 60–120 m | 120–220 m |
| Principal industrial silhouette height | 14–35 m | 45–85 m |
| Access-road grade target / hard cap | 3% / 6% | 3% / 6% |
| Terrace residual grade target | 0.5–2% | 0.5–2% |
| Typical maximum terrain adjustment | 4 m | 5 m |
| Minimum separation from village civic core | 400 m | 800 m |

These ranges constrain seeded variation; they are not fixed template coordinates. Reject candidates that cannot meet the space and grading constraints rather than shrinking a large installation into a roadside prop. Nuclear-themed districts should usually be seen across open ground, not hidden immediately behind dense trees.

## Site contract

The planner emits one immutable `DistrictPlan` containing seed/id, climate province, accepted footprint polygon, grading and vegetation-clearance polygons, water relationship, access spline, gate, yards, buildings, utility corridors, LOD bounds and rejection diagnostics. Rendering, collision, terrain grading and vegetation consume that same plan.

Qualification samples the complete footprint, its grading feather, driveway and utility corridors. Start with a 16–24 m grid plus all boundary corners; refine steep or shoreline cells. Test both sides of the road. The current smaller-site planner already calls `World.heightAt(x, z, true)`, which returns pre-development terrain before requesting building or landmark grading. This includes the rendered road-relative relief without recursing. Preserve that explicit natural-terrain mode; calling the default developed-height mode from a planner would recurse.

The current smaller-site qualification also checks both roadside orientations, grade, bend, terrain range and water exclusion; limits commercial buildings by setting; and requires a nearby settlement for a playground or fountain. The settlement lookup now extends 500 m from the settlement's developed edge. That association is useful filtering, but does not itself generate a continuous pedestrian connection. These improvements do not implement district reservations or full-footprint industrial qualification.

Accept a dry terrace above the local water surface with a visible bank between water and buildings. Reserve shoreline intake/outfall structures separately; reject any layout that submerges parking, foundations or the access road. Lake carving must be accounted for during qualification and must not cut an accepted graded pad afterward. If no dry terrace, plausible bank and access corridor fit, leave the landscape empty.

Reject overlap with bridge approaches, tunnel portals, flyover ramps, another district reservation or civic spaces. An existing highway requires a credible service junction and connecting road; never create a driveway through a guardrail or directly across an elevated deck.

## Coherent layout modules

1. **Approach:** sparse utility poles or transmission pylons, an aged direction sign, a turning lane where feasible, then a service road. Preserve the main road's sightlines.
2. **Threshold:** recessed gatehouse, fenced boundary, lay-by and controlled entrance. Parking is inside the compound or in a dedicated visitor yard.
3. **Working core:** related buildings aligned to a shared yard, loading/service circulation and drainage. Include maintenance sheds, a substation/switchyard and credible power-line continuation.
4. **Water edge:** a restrained intake/pump building or cooling-water channel connected visually to the installation, with suitable bank grading. Cooling towers alone are not a complete site.
5. **Abandonment:** a consistent state across signs, vegetation, parked equipment and lights. An abandoned nuclear-themed site has inactive cooling towers; operating steam plumes would tell a different story.
6. **Release:** perimeter vegetation gradually returns to the surrounding biome. Leave broad negative space so the installation feels large.

Vary roof profiles, bay counts, yard proportions, material weathering and utility alignment within a small coherent architectural family. Avoid independently random colours and heights. A factory can use rail remnants or loading docks; do not add railway tracks without a connected corridor.

## Streaming and performance prerequisites

The current place-module radius of 260 m, approximately 84 m lateral building-influence limit and local scenery chunk ownership are insufficient for these district footprints. Increase spatial capability through a dedicated district layer rather than raising every scenery chunk's cost.

- Index reservations by their full bounds, including access and utilities, not only their centre or main-road distance. Districts crossing chunk boundaries have one owner and stable shared IDs.
- Keep a low-cost silhouette at approximately 1–2 km when weather allows. Prepare detailed geometry before entering its visibility band; retain it with hysteresis when looking away or reversing.
- Initial desktop target: at most one detailed district plus one silhouette, 80–150k visible district triangles and 25–45 additional draw calls. Initial mobile target: 30–60k triangles and 10–20 additional draw calls. These are starting budgets to validate, not measured results.
- Instance repeated bays, fences, pylons and lamps; share materials and texture atlases. Use emissive signs and bounded light halos instead of a light per fixture. Keep collision to nearby simplified surfaces.
- Seed selection, layout and wear independently. Chunk visitation order, device quality tier and LOD transitions must not alter district identity or footprint.

## Reality-audit acceptance

Capture approach, gate, yard, water edge and departing view at ground level, in cockpit and third person, plus one elevated layout view. Audit at least three seeds and both snowy and thawed weather; repeat on mobile settings.

Reject a district for floating foundations, terrain penetrating buildings, underwater dry yards, a severed entrance, an unexplained road crossing, unconnected utility infrastructure or visible geometry appearing while approaching. A visually pleasing screenshot does not override these failures.

The reviewer must be able to identify why this site is here, how people once arrived and worked, where water and power connect, and how abandonment affects the whole place. Compare fixed-seed captures after travelling away and returning: layout, signage and vegetation placement must persist. Record frame-time and draw-call deltas against the same route without a district before accepting the budgets.

For existing villages, diners and playgrounds, apply the same standard now: connected frontage or paths, a shared civic forecourt, a complete service/parking compound, continuous ground, and vegetation clearances tied to use. Adding more disconnected props does not fix an implausible layout.
