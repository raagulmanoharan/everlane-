# Reclaimed county: implementation and acceptance plan

This pass starts at `46cce27`, after the previous independent review. Five fresh
implementation agents and a fresh independent reviewer work on separate files.
The original forty criteria and seven gates remain; new requests supplement them.

The requested stronger overall “curves” is interpreted as tonal contrast. Keep
soft neutral fog, readable dark surfaces and local highlights; do not crush the
image or add a green cast. No people, animals or pristine inhabited streets.

| Workstream | Implementation | Acceptance evidence |
| --- | --- | --- |
| Terrain | Restore Blackwater wooded hill enclosure, Ash Basin valley walls and Sad Hill surrounding hills. Improve mountain middle relief and asymmetric road cuts. Protect actual running surfaces. | Original and nearby views 04/07/08/10, remote cutting control; road-bed invariance, render/collision contact, bounded query costs and connected driving. |
| Vegetation | Fuller low mats and curved mixed foliage replace snow sticks and repeated cemetery leaf prints. Preserve layered dark structure beneath snow. | Same 06/10 cameras plus close wet/winter controls; root counts, geometry/draw costs, snow and wind checks. |
| Reclaimed settlements | Irregular creepers, foundation growth, path seam weeds, damp dirt and chipped paving. Keep entrances, windows, traffic lanes and drains usable. | City/village context and close views; deterministic placement, doorway clearances, bounded batches and disposal. |
| Materials and contrast | Dark wet asphalt, varied repairs and irregular snow, stronger restrained tonal curve. Diagnose existing road reflections and compare seven materials under shared lighting. | Matched views at unchanged exposure, luminance and surface response controls, shader checks; reflection cost remains unverified without a hardware GPU. |
| Highway splits | Tapered physical gore divider, impact nose, weathered chevrons, delineators and a few cones where there is safe unused pavement. | Day/night and 80 m approach, full prop footprint swept-lane clearance, shared render/collider descriptors, connected drives. |
| Independent review | Preserve failures and distinguish implementation, appearance, streaming and performance. | Personally inspect actual unretouched frames; retain unobserved native transitions or unavailable hardware tests as unverified/blocked. |

Reference-first concept sheet:
[Reclaimed county concept](../art-direction/references/reclaimed-county-concept.png).
This is a modeling/material reference, never evidence of achieved gameplay.

## Integration and verification order

1. Inspect prior evidence and causes; record file ownership before editing.
2. Correct geometry/materials using shared resources and bounded stream-time work.
3. Run focused tests, then freeze one production build and record source hashes.
4. Capture the original ten views and targeted nearby/close controls. Do not
   change exposure or camera framing to conceal defects.
5. Reviewer rejects regressions; owners correct them and recapture affected views.
6. Run relevant driving and contact checks; attempt only bounded, useful native
   transition checks. Software rendering cannot establish desktop frame rate.
7. Save updated acceptance results and accessible comparison artifacts to the
   audit branch. No automatic claim that every location across the county passes.

Avoid broad empty smooth surfaces through actual terrain relief and irregular
ecological coverage, while keeping roads, arena space and navigable paths readable.
Do not blanket every surface with an identical grass carpet to satisfy coverage.
