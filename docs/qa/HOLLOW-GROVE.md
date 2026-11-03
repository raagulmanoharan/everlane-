# Hollow Grove verification

The new NS-11 destination is an authored grove within the existing procedural
world. Its approach, hollow trunk, photo spur and return junction use the
production road, terrain, physics and discovery systems.

## Checks

- `npm test`: 63 quick checks passed, including the new real-mesh aperture and
  collision-envelope checks. The institutional campus-only checks still cover
  the original ten sites; the new woodland is separately checked for its two
  practical lamps and open vehicle passage.
- `tests/authored-sites.mjs`: eleven destinations across three seeds.
- `tests/discovery-journeys.mjs`: 23,262 route samples; no conflicting solids,
  disconnected routes or wet vehicle tracks.
- `tests/road-junction-safety.mjs`: 33 site/seed pairs, no remaining pavement
  overlap pairs and 1,468 highway-bend checks.
- `tests/survey-wayfinding.mjs`: 33 maps across three seeds, with real entry,
  return, spur, sightline and face orientation checks.
- `tests/connected-campus-driving.mjs` with `DESTINATION_SITE=hollow_grove`
  and `DESTINATION_SEED=42`: full 1.88 km highway → grove → highway course in
  both directions, using the actual production chassis. Maximum tracking error
  was below 0.60 m; no reset or blocked passage.
- `tests/authored-discovery-renderer.mjs`: shared templates, bounded geometry,
  repeat visits and disposal. All eleven destinations use 28,252,972 bytes of
  geometry, below the existing 32 MiB limit.
- `tests/discovery-silhouettes.mjs`: eleven bounded distant shells, under 10,000
  triangles total, independent visibility and disposal.
- Deep comparison against the previous main commit `8a652b0` confirms the
  original ten destination plans, addresses and route geometry are unchanged
  for seeds 1, 42 and -379914100.
- `tests/discovery-journal.cjs`: all eleven locations persist after reload, and
  the new grove copies a shareable seed/destination URL.
- Production Vite build passed. Final browser captures reported no runtime or
  shader errors.

## Visual review

The capture tool uses the actual built game in Chromium WebGL at 960 × 600.
The QA camera only changes the view and settles the car; it does not substitute
assets, materials, lighting or terrain.

Initial captures exposed an upper-trunk slit, sparse lower crowns and the
standard scenery fade dissolving the far side of this unusually large grove.
Those issues were corrected in geometry and the shared material/silhouette
transition. Final captures are published in the
[review page](../../public/review/hollow-grove.html).

The geometry limit is 120,000 triangles for this one location. There is no
extra per-frame tree-building work, new downloaded texture family, independent
light pool or physics mesh. Software WebGL rendering does not establish real
desktop GPU frame rates; no hardware FPS claim is made.

Machine-readable results: [hollow-grove-verification.json](hollow-grove-verification.json).
