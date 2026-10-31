# Grass reality audit

These are actual local game renders, captured by `tests/grass-scenes.cjs` in Chromium using SwiftShader. They are not ImageGen references. Seed: `evergreen`; viewport: 1200 × 720; daytime Summer; weather 0.10, cloud cover 0.64, mist 0.23, wetness 0.24. The capture driver freezes simulation for reproducible views.

## Baseline

| Capture | Location | Findings |
| --- | --- | --- |
| `grass-baseline-roadside.jpg` | Moor, z ≈ 180, third-person view | Dark detached tufts flank the road, separated by a smooth short-turf surface. Road paint/roadside markers remain clear. |
| `grass-baseline-hillside.jpg` | Same location, western slope | Most obvious disconnected planting pattern: the slope reads as scattered black islands, and the distant tufts shrink into dots. |
| `grass-baseline-grass-level.jpg` | Same location, camera 24 m east of road | Broad crossed texture strips and near-black shading overwhelm individual blades. Large gaps reveal smooth green ground. |
| `grass-baseline-meadow.jpg` | Wild meadow, z = -5814 | Tall growth forms oversized reed-like clumps with conspicuous bare channels between them. The open landscape is appropriate; its ground cover is not convincing. |
| `grass-baseline-forest-floor.jpg` | Forest, z = -8752 | Same isolated-clump look persists beneath trees. Near grass is almost black and coarse. Root placement mostly meets the ground, with no obvious widespread hovering. |

Priorities for the first correction:

1. Fill the spaces between accent tufts with an overlapping, lower basal layer. Preserve sparse areas as broad ecological patches rather than frequent isolated gaps.
2. Recover the grayscale atlas detail with a lighter, believable olive/green albedo. Use root darkness locally, not across entire plants.
3. Preserve patch width at distance and lower blade height into ground texture. The existing isotropic shrink produces conspicuous dots and emptiness.
4. Vary height, lean, and patch composition across meadow and woodland; keep roots pinned during wind.
5. Preserve road, drive, building, and water exclusions, and keep chunk streaming/pools bounded.

Baseline browser console/page errors: zero. Full snapshots are recorded in `grass-baseline.json`. Captured render counters include all render passes invoked by each QA helper and must not be presented as hardware FPS. No discrete GPU is available here.

## Candidate 1: dense placement and lighting

All five matched views were recaptured as `grass-candidate-*.jpg`; no browser errors occurred. The large bare channels and isolated black islands are substantially reduced. The roadside, slope, and forest floor now have connected ground cover. No obvious hovering roots or abrupt distance ring appeared, and the driving lane/paint/markers remain clear.

The close grass-level and meadow frames still expose overly broad leaves and a squat, cushion-like repeated silhouette. The dense placement solves the coverage problem but reveals the limitations of the old atlas more clearly. The independent checker asked for narrower/taller basal proportions and independent yaw randomness. The implementation owner is additionally replacing the broad-leaf/root-block atlas with four fine curved-blade variants while retaining the lightweight bent EZ card geometry. Candidate 2 will be captured before approval.

The matched roadside helper changed from 372 to 380 total render calls and from 1.73 to 2.80 million submitted triangles. Geometry and texture counts were identical for all five matching views (roadside: 290 geometries / 102 textures; meadow: 193 / 74). This is bounded instance density rather than a proliferation of unique materials or meshes. These are multi-pass QA counters, not a hardware performance benchmark.

## Candidate 2: blade atlas

Five matched views and four additional wind/weather frames were captured without browser errors. Coverage and road clearances remained good, but the new procedural atlas still produced broad paper/ribbon shapes at close range. Both the checker and implementation owner independently identified divergent Bézier edge controls as the cause: actual leaf width exceeded the intended narrow strokes. This pass was not approved as the final grass appearance. The next correction uses a shared blade centerline with narrow edge offsets and longitudinal detail.

Wet and snow states rendered without disconnected grass sheets or floating roots. Snow correctly lowered and lightened the grass, but its white coloring made the ribbon-width issue especially obvious. Distant snowy tree impostors also read as individual white canopy blobs against the mountain; that pre-existing wider-scene limitation is outside the grass-density correction.

## Final correction: accepted for the grass-density change

The third atlas correction uses matching Bézier centerlines and narrow edge offsets. Its grass-level image now shows slender strands and continuous cover rather than the black islands, squat cushions, or flat ribbons found in the earlier passes. The moor, roadside, open meadow, and forest floor retain varying height and patch texture. Roots meet the ground in the inspected views, while the road paint, markers, and paved edge remain unobstructed. No additional grass-source fix was required after this final review.

The execution environment interrupted the original capture session after seven valid images had been saved. On resuming, those seven images were inspected and reused because the grass source was unchanged. The two missing scenes were then captured against the current production preview on port 5402, which also preserves the separately integrated radio changes. The resumed capture completed without page/console errors and closed its browser.

| Final evidence | Scene |
| --- | --- |
| `grass-candidate3-roadside.jpg` | Moor roadside / third-person clearance |
| `grass-candidate3-hillside.jpg` | Sloped cover and distance transition |
| `grass-candidate3-grass-level.jpg` | Close thin-blade appearance |
| `grass-candidate3-wind-12.jpg`, `grass-candidate3-wind-14.jpg` | Matching camera, two wind phases |
| `grass-candidate3-wet.jpg` | Wet weather |
| `grass-candidate3-snow.jpg` | Winter snow |
| `grass-final-meadow.jpg` | Open tall meadow, z = -5814 |
| `grass-final-forest-floor.jpg` | Forest floor, z = -8752 |

The wind pair shows subtle strand movement with the same ground footprint. Wet conditions remain readable. Snow leaves dense dark stubble against white ground; the narrower atlas removes the former white-ribbon appearance. The snowy canopy blobs in the distant tree backdrop and the broad mountain silhouettes remain wider-scene aesthetic limitations, not new grass-placement failures. The close grass is still lightweight crossed alpha-card geometry, so this review does not claim photorealistic individual 3D blades or validate arbitrary macro close-ups.

Resource evidence remains bounded and reproducible. The matched roadside helper submits 380 calls / 2.80 million triangles compared with the baseline's 372 / 1.73 million, with the same 290 geometries / 102 textures. These numbers include multiple render passes. Wind helper counters accumulate across calls and must not be read as single-frame costs. The CPU generation comparison is retained separately in `grass-generation-profile.json`. **No desktop hardware FPS claim is made:** the visual captures use SwiftShader.

Final evidence metadata is consolidated in `grass-review-final.json`. The additional capture command was:

```sh
GRASS_LABEL=final GRASS_ORIGIN=http://127.0.0.1:5402 GRASS_REMAINING=1 node tests/grass-scenes.cjs
```

For a full fresh nine-image pass, omit `GRASS_REMAINING` and set `GRASS_EXTRAS=1`.
