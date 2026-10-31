# Liminal Pacific Northwest direction

The generated four-panel reference on 29 October 2026 targets damp forest highways, deserted service infrastructure, weathered advertising and layered overcast light. It is concept art, not a gameplay capture. Twin Peaks and backrooms are mood references; no show assets are copied.

Implemented: 8.1 m asphalt carriageway (previously 7.3 m), matching gravel margins and physically raised village pavements, 52% seeded evergreen selection, stronger smoothly evolving mist/cloud cover, restrained saturation, occasional seeded roadside billboards with weathering and warm fixtures. Signs are generated before entering the view and reuse three texture/material variants. Trees remain 3D at all visible distances, with wind and seasonal changes. Multiplayer is a future feature and is not implemented.

Validation: scenery CPU route traverses 12.98 km with 8,176 shared identity checks, peak 89 chunks of a 121 cap. Car-on-pavement and driveway crossings pass against Rapier. Seasonal browser captures cover the final runtime; previous full browser continuity and isolated wind results remain recorded separately. Software WebGL captures are not mobile hardware FPS measurements.

This is an incremental realtime implementation toward the generated target. The concept's dense forest, atmospheric layering and architecture fidelity exceed the present renderer.


## North Hollow iteration

The second reference is a forest drive paired with a timber motor court. The implementation adds a deterministic woodland field, larger tree descriptors (12–27 m silhouettes), up to 42 placement candidates per 64 m tile with minimum local separation, 66–95% evergreen selection according to woodland density, smaller clearings around infrastructure, shared geometric fern fronds, cedar-toned building surfaces and worn ochre centre lines. The previous broad 8.1 m carriageway remains.

Analytic height-weighted extinction replaces uniform air density in standard-material fog: low terrain collects denser mist, while high canopy is clearer. No screen-space fog overlay or distant tree picture planes are added. The opening occurs on a damp summer morning to avoid spring snow carryover. Winter still evolves normally.

A CPU route check verifies 41,749 shared tree identities over 12.98 km and minimum new-tree distance 244.65 m, beyond the 235 m fade boundary. Car and pavement physics regressions pass. Browser evidence is in artifacts/forest-mood-results.json. Screenshots use software WebGL and do not establish real-phone performance. Multiplayer has not been implemented.
