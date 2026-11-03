# Signs facing the road approach

Roadside prints previously used world-axis bearings in several renderers. That
left maps facing along their lay-by and billboards ignoring nearby road bends.

- County plates, highway entrance/exit boards and flyover signs now face an
  incoming reading position on the actual road curve.
- Internal destination signs face an earlier position on their own access road.
  Both outward print faces retain the correct directions for the return journey.
- Map boards face the parked-car position inside the muddy pull-off.
- Village notice boards angle toward the approaching car. Their map and poster
  faces, frame, supports and collision box use the same transform.
- Campaign and landmark billboards rotate their complete assemblies, including
  lamp positions/targets and supports. Support heights sample the rotated feet;
  vegetation reservations follow the rotated landmark billboard footprint.
- The smaller monumental billboard also gets its existing artwork on the back,
  so a return drive does not reveal a blank panel.

Bearings are fixed during seeded placement / chunk construction. No camera
tracking, animation loop, extra light pool or new texture is introduced. Existing
batched geometry is retained; the small monumental board's second print joins
the same material batch. This adjusts existing assets, using the
existing road-wayfinding reference, without introducing new artwork or models.

Validation includes 261 navigation signs and 30 landmark billboards over three
seeds, checking both driving directions, support clearances and panel collisions.
The worst forward face alignment at the tested reading positions is 0.987
(1.0 is directly facing the driver); the worst return alignment is 0.538. Thirty
map boards are checked against their parking position. Existing county sign,
billboard clearance, landmark renderer, liminal geometry, authored site, road
integration, practical lighting and overgrowth tests also pass.

`tools/capture-sign-orientation.cjs` captures the real game at a map pull-off and
on the highway approach to a landmark billboard. Software WebGL screenshots
verify appearance and runtime errors, not hardware frame rates.

Both final captures were inspected and accepted, with no page or shader errors.
[Gameplay review](/review/sign-orientation.html) · [Measurements](SIGN-ORIENTATION.json).
