# County signs and discovery routes

The visibility pass clears reading corridors, moves hardware out of the artwork,
and gives the printed boards separate, outward-facing front and back faces.
This includes authored billboards, commercial campaign billboards, county notice
boards, destination maps, entry/trail plates, survey stakes and return-box notices.
The roadside maps and county notice boards are larger. Back faces do not rely on
mirrored `DoubleSide` text. Billboard braces end below the print on both sides.

The navigation pass keeps all ten seeded destinations and clue locations intact.
Billboard distances sample road curvature and grade every 20 metres, then round
for display. Each face uses its own travel direction: a destination can be ahead
from one side and back from the other. Turn instructions account for the direction
of travel after returning toward the destination. Route markers retain the existing
longitudinal addresses used by the notebook and shared links.

Pull-off maps trace the actual county road and authored service drive, with numbered
current-location, junction and destination markers. Their projection is explicitly
schematic, not to scale. County overview maps list all ten actual route addresses,
turn sides and service-drive lengths. Named entrance signs repeat along the drive;
their reverse trail faces guide drivers back to the county road. An unrecorded
site can show one short approach hint per session, without recording a discovery
until the car actually arrives.

Eight added sign designs mix ordinary county plates with six intentionally strange
messages: Yesterday / 2 km; Next exit / Previous exit; Road ends / Road continues;
Please wait / For your arrival; Keep left / Of yourself; You are / Almost here.
They carry distinct loop, opposing-arrow, broken-fork, hourglass and nested-marker
symbols. Candidate slots occur every 240 m with deterministic offsets and omissions
for water, bridges, driveways, buildings, existing fixtures and discovery clues.
These are environmental curiosities; the blue survey guidance stays reliable.
Both sides carry upright print. Poles and panels have matching physical colliders.

Tree exclusion uses viewing corridors with canopy margins, covering forest,
landmark, residential and filler trees. Shrubs also respect sign clearances.
The new signs share eight cached geometry/material templates and eight textures;
placement cache is capped at 128 cells. The ten authored billboards add twenty
finite directional prints, shared across streaming revisits. Added rear billboard
fixtures use the existing fixed practical-light pool rather than new scene lights.

## References and visual review

ImageGen references were generated before implementation:

- `artifacts/signs/reference.png`: clear highway billboard and route-map composition.
- `artifacts/signs/strange-reference.png`: strange county plates, aged metal and symbols.

References are concepts. `artifacts/signs/mesh-*.png` are renders of the actual
production geometry/materials in a controlled inspection scene, not gameplay.
`map-print.png` is the actual generated route-map texture. The first rear billboard
capture exposed braces overlapping its bottom edge; the corrected capture and
geometry regression check verify the fix. The concept sheet drew blank rear faces;
the implementation follows the user's explicit requirement for printed rear faces.

Run `TEST_BASE_URL=http://127.0.0.1:5402 node tests/sign-visuals.cjs` against Vite to
reproduce front/back inspections of the billboard, map and all eight new signs.
The existing QA hook also supports `__everwild.surveyAuthored('keeper_pier','map')`
for a real streamed-world close view, alongside its `billboard` mode.

## Validation

- `npm run build` (existing large-bundle and Jolt browser-externalization warnings).
- `tests/survey-wayfinding.mjs`: measured distances, both travel directions,
  actual route endpoints, 30 maps across three seeds, viewing corridors, clear supports.
- `tests/strange-road-signs.mjs`: 105 accepted signs over 140 candidate cells,
  driveable clearances, deterministic revisits, two readable faces, bounded resources.
- `tests/authored-sites.mjs`, `tests/authored-discovery-renderer.mjs`:
  retained addresses, approach grades, geometry/collision alignment and budgets.
- `tests/billboard-clearance.mjs`, `tests/discovery-plan.mjs`,
  `tests/discovery-renderer.mjs`, `tests/discovery-detours.mjs`:
  campaign clearance, encounter stability, small boards and driveable access.
- `tests/discovery-journal.cjs`: hints in both directions, arrival-only recording,
  persistence and copied links.
- `tests/scenery-streaming.mjs`, `tests/streaming-pool.mjs`,
  `tests/practical-lighting.mjs`: stable placement, bounded recycling and light pools.

Committed mesh inspection images are under `public/review/signs/` (controlled
lighting, not gameplay). `node tests/signs-game.cjs` runs the full production-build
capture against the preview server on port 5403; `TEST_BASE_URL` overrides it.

## Wear and damage follow-up

The existing references' weathered steel and torn print treatment also guide the
user-requested damage pass. Paint loss, rusty fasteners, rain streaks and exposed
backing are baked into the existing sign canvases; no extra decal textures or
lights are allocated. Concave print outlines have small missing corners and edge
tears. Several frames carry a bent or loose lower trim piece, kept outside the
important text. Map boards now have thin metal backing behind their two faces.

The existing commercial poster atlas gets an irregular edge-wear shader, so both
old and new signs receive the treatment. The first visual pass exposed repeated
chip directions and square-looking poster wear; the final version varies chip
colour independently, follows each edge's tangent, and uses interpolated noise
for irregular paper loss. The printed centre remains comparatively intact.

`tests/sign-visuals.cjs` additionally renders the original poster atlas, checks its
shader compilation, and captures all eight front/back inspection views with no
browser errors. The page's unrelated favicon request is stubbed explicitly.

Final production gameplay captures are `public/review/signs/game-billboard.png`
and `game-map.png` (world seed `evergreen`, existing gloomy lighting, real streamed
vegetation). The production browser run completed with zero page or console errors.
The highway capture shows the sign's clear reading corridor; the close map capture
shows its printed face and supports. Mesh studies above provide higher-resolution
inspection of worn borders and both faces, without substituting for those gameplay
checks.
