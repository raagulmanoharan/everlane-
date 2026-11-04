# Road engineering reference pass

The game uses a deserted, wet county with right-hand travel markings. This pass
borrows readable road geometry from real highway and bridge design; it is not a
civil-engineering design or a complete traffic simulation.

## Sources inspected

- [ODOT Highway Design Manual, Part 600](https://www.oregon.gov/odot/Engineering/Documents_RoadwayEng/HDM-0600.pdf), sections 606.6–606.7: distinguish a highway-style exit/deceleration lane from a perpendicular intersection; give a merge enough parallel running distance.
- [FHWA, complex interchanges: proposed treatments](https://www.fhwa.dot.gov/publications/research/safety/17048/010.cfm): lane continuity, advance decisions, consistent signing, clear exit delineation and avoid closely stacked choices.
- [TxDOT, driveway design](https://www.txdot.gov/content/txdotoms/us/en/manuals/des/rdw/chapter-16-driveways/16-2-general-design-guidelines.html), figures 16-1 and 16-2: a rounded return follows the vehicle's swept turning path; entry throat, sight distance and sufficient approach length matter. A two-way rural entrance should not be treated as a high-speed one-way freeway ramp.
- [WSDOT bridge design drawings](https://wsdot.wa.gov/engineering-standards/design-topics/superstructure-design-bridges-structures): distinguish the slab, longitudinal girders, pier cap, bearing and abutment instead of extruding one thin road plate.

## Applied to this county

1. Sixteen diamond-interchange slips now have a 220 m approach control before the ramp bends away. The apron follows the main highway's grade and tangent; the slip has one generous lane with shoulders, not two ambiguous lanes.
2. City flyovers use four-lane avenues and endpoint tangents aligned with their receiving street. Designed profiles suppress terrain-noise humps on decks and ramps. Upper crossings remain separate from the lower street graph.
3. Mixed-surface rural entrances get speed-appropriate curved returns, a short paved apron and a noisy wet-earth transition. Their approach paint and barriers use the same opening decision. The county's unpaved through routes remain unpainted.
4. Bridge visual/collision parapets share one solid sloped profile. A thin slab sits on three girders, hammerhead caps and bearings. Small retaining walls join low approaches to the embankment. All girder depth fits the existing underside clearance envelope.
5. Supplemental county links are spaced along their receiving roads before intersections are cut. This removes the ten-arm knot at the Blackwater turnoff. At-grade curved corners are filled to one continuous pavement footprint; render, collision and vegetation reservation consume the same shape.
6. Advance signs distinguish the crosstown route from local streets. Four-lane markings and lane arrows establish direction; turn paths no longer invent an extra dashed centre line across a junction.

`docs/art-direction/references/road-engineering-reference.png` is an ImageGen
concept prepared before asset changes. Review captures are actual game renders.
Geometry is baked offline; resident cells still use shared material batches and
the existing bounded stream/collider windows. There is no added runtime solver.
