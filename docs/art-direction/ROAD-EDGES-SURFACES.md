# Road cross-section and tactile hard surfaces

Baseline: `cf7586f`. User direction: the highway needs real height and tapered
edges meeting mud and vegetation; paint should be weathered; walls and boards
should have the asphalt's sense of material depth.

Reference-first: ImageGen `exec-ab8147a0-f197-4960-b0da-9ba28db1da29.png`, generated
and inspected before implementation. The four-panel study shows a compacted
asphalt lip, worn stripes, pitted plaster and weathered printed/wood/metal boards.
[Saved reference](references/road-surfaces-reference.png). It is a concept,
not gameplay.

## Interventions

| Request | Implementation | Validation |
| --- | --- | --- |
| Real road height | Shared nine-point cross-section, 2 m longitudinal stations, shallow crown, 12 cm asphalt edge and a roughly 34 cm graded bevel into earth. | Render and Jolt use the same stations; actual wheel contact, cross-section slope and chunk seams tested. |
| Natural dirt junction | Irregular aggregate/dirt mixing, a wider patchy mud transition, mapped soil normals and shallow gravel relief. Exposed asphalt bevel loses wet polish and blends toward shoulder gravel. | Same-camera low shoulder captures; first dark lip rejected and revised. |
| Occasional verge plants | Reuse the existing grass instance pool, reducing density and tuft size toward the road. No new plant asset or grass capacity. | Exclusion masks remain active for driveways, buildings, water and branches. |
| Loose edge aggregate | Up to four small pebbles within the existing ordinary rock-count allowance, using its shared geometry/material. | Excluded from wheel/chassis collision so centimetre stones do not produce repeated impact sounds. |
| Weathered road paint | Broad fading, centimetre chips, irregular stripe edges and aggregate relief; retain distant readability through footprint filtering. | Shared white/yellow shader, fixed coordinates across chunk boundaries, actual driving/close-road captures. |
| Walls and roofs | Metre-scaled pores, pits, runoff, variable relief and roughness for plaster/masonry, retaining authored maps and snow layering. | Actual wall comparison; first uniformly rough plaster revised to quieter patches. |
| Wood and metal | Directional wood fibres, small metal pits and restrained corrosion variation. | Shared mapped and instanced material shader probe. |
| Boards, posters and wayfinding | Fine printed-surface relief and scuffing, preserving artwork and legibility. Never use letter brightness as height. | Billboard/poster, road signs, town signs, approach maps and discovery-print material families configured. |
| Existing specialist surfaces | Retain road PBR, terrain rock/soil, pavement maps, tree/plant materials, car paint/glass, glass panes and luminous neon treatments. | No blanket rock texture applied to glass, foliage, lettering or emitters. |

Residential asphalt now shares the admitted road normal/roughness set too. Its
Standard-material shader and the Physical-material crowned highway both pass
the actual WebGL reflection/material probe. Five comparison images load and
both comparison-page dividers respond in Chromium.

The generic fallback still covers untextured opaque scenery; explicit profiles
skip it to avoid stacking the same noise twice. Authored monuments retain their
existing concrete, paint, steel and copper weathering, with the new printed
surface treatment on their signs and maps. Offline landmark palettes reuse the
building materials, with their cloned concrete explicitly configured too.

## Engineering and cost

- One asphalt mesh and one shoulder mesh per tile, as before. The asphalt now
  contains 512 triangles per 64 m tile. The distant strip follows the same
  cross-section with 4 m stations and a small depth offset beneath near tiles.
- A bounded 2,048-station cache reuses the profile across geometry, markings,
  surface queries, collision and wet-reflection selection.
- Collision streams the crowned surface above the unchanged terrain; it skips
  highway strips outside the current physical patch. Bridge crowns ease down
  over 20 m, and independent underpass decks retain their flat elevation.
- Wet reflections use the actual crown elevation in their existing profile
  texture. No new reflection, lighting or post-processing pass.
- Hard-surface relief adds filtered shader calculations, not new texture sets,
  per-object materials, draws or runtime texture generation. Its GPU cost is
  not zero; this environment cannot establish desktop hardware frame rates.

## Review and checks

Actual captures: `artifacts/reference-depth/surface-before-*`, `surface-first-*`
`surface-second-*` and `surface-final-*`. The baseline billboard survey found no resident sign,
so the QA hook now locates and loads a real county board for inspection. That
additional view is not presented as a matched before/after comparison.

The first iteration made the asphalt bevel too dark and the plaster uniformly
pitted. The second increases exposed-gravel albedo, reduces wet darkening at the
lip, and varies/softens plaster relief. The generated reference remains separate
from the gameplay evidence.

The final pass neutralizes the warm aggregate map near the asphalt; the earlier
variant still read as a uniform brown lip. Final driving, edge, marking and wall
captures report no rendering errors. Second-pass night and county-board views
also render without shader errors. `/review/road-surfaces.html` provides matched
road-edge and wall comparisons, plus the actual close view of worn markings.

The baseline driving view reports 360 calls and 3,251,010 triangles; the final
view reports 361 calls and 3,262,358 triangles (0.35% more). Geometry/texture
counts are 325/197 versus 326/198 at baseline, with the same post-processing
passes. This is a scene/resource comparison, not a frame-time benchmark.

Checks cover real Jolt tyre contacts, finite driveable slopes, bridge taper,
seams, shared material maps, live weather uniforms, instance coordinates, snow
ordering, stable shader keys and actual WebGL shader compilation. A WebGL probe
renders all five hard-surface profiles and confirms visible change without new
geometry or texture allocations.

All 54 quick checks passed. The ten world checks passed, with the highway-access
fixture updated to skip the new road-mesh generator while recording actual paint
exclusion masks. Road contact, lifecycle, profile and material checks were rerun
after their final edits. The actual WebGL wet-reflection probe now renders the
crowned mesh: 1,312 reflection pixels, nonzero relief/reflection change, zero GL
errors and unchanged render-target resources across repeated frames.
