# Seeded building heights

The ImageGen concept at `artifacts/skyline/reference.png` was generated before
implementation (original `exec-16bdd4f1-c678-410f-940d-b1c3313a95f7.png`). It
guides stepped town rooflines and taller masonry buildings rising through mist.
It is an art-direction reference, not a gameplay image.

Height now uses an independent seeded stream, preserving the existing parcel
layout. Detached homes have 1–3 storeys; terraces have 2–4, depending on their
district; apartments have 3–8. Each planned old service town has one 9–11-storey
apartment anchor in one of five central parcels. Rural villages keep a lower
skyline. Commercial roadside towers vary between 6 and 10 storeys. Sites still
obey the existing water, bridge and authored-location exclusions.

Floors are constructed at normal 2.8–3.37 metre intervals rather than stretching
finished buildings. Taller apartments have a broad podium with recessed upper
floors. Courtyard wings are lower than their main block. Town buildings have
windows on their side and rear façades as well as the front. Only the main town anchor gets a deeper block,
extending behind its original street frontage; ordinary parcels keep their footprint. Foundations stay grounded at the
existing road-relative elevation. Doors and access paths keep their clearance.
Collision boxes use the same actual masses, including the upper storeys.

Shared materials, texture counts, lights and render passes are unchanged. The
generator still yields between buildings. A 270-build Node microbenchmark
measured median construction CPU time of 2.39 ms before and 3.03 ms after,
and P95 of 7.14 ms before and 8.69 ms after. The maximum material batches remained
15. Average geometry rose from 2,321 to 3,412 triangles in that sample. A wider
329-property rendering check reached 7,928 triangles and 13 material batches;
it enforces a 12,000-triangle limit. This measures construction, not driving FPS;
the visual review uses software WebGL, so no hardware performance claim is made.

`tests/building-skyline.mjs` samples 64 seeds, checks contextual height ranges,
one anchor per town, varied anchor positions, deterministic revisits, supported
setbacks and matching collisions. Housing and settlement geometry checks also
cover footprint clearance, valid buffers and bounded material batches. The new
skyline regression is included in `npm test`.

Three older standalone checks already fail on the unchanged parent commit
`0773257`: the fog-density threshold in `fog-town.mjs`, the terrain-foundation
assertion in `landmarks.mjs`, and the driving-lane grade assertion in
`procedural-buildings.mjs`. Their failures were reproduced against an isolated
copy of that commit; their thresholds and the atmosphere are unchanged here.

Matched gameplay captures are `artifacts/skyline/{before,final}-{approach,street}.png`.
The actual street comparison shows the increased scale and distinct roof heights.

`GAME_URL=http://127.0.0.1:5421 STAGE=review node tools/capture-fog-town.cjs`
repeats the desktop views and a full-height anchor view. It checks the 15 visible
old-town parcels remain present (the sixteenth loaded building is a landmark); the first visual pass caught and removed
an unnecessary footprint change that had excluded one existing building.
