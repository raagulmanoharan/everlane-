# Sad Hill naturalisation — 4 November 2026

This revision keeps NS-12's address, 5,000-marker concentric layout, central circle and connected physical roads. It changes marker variation, overgrowth, native tree composition, entrance stonework and gravel presentation. [Research and references](../art-direction/SAD-HILL.md) distinguish the generated art-direction sheet from actual gameplay captures.

## Independent reality check and iteration

The requested `reality_checker` agent inspected the previous engine images and real restoration photographs before implementation. It identified the identical exposed grave mounds/borders, uniform low grass, detached tree ring, clean gravel ribbon and bright green shoulder strips as the main sources of artificiality.

The first revised browser pass covered the entrance, marker detail, full field and highway junction. The agent accepted the varied graves, overgrowth and tree enclosure, then requested further corrections:

- The entrance camera was too close to a direction sign. The final camera moves to the opposite shoulder without moving or hiding the actual sign.
- Stonework still looked evenly coursed. Post stones were split and varied; irregular capstones, wall fragments and broken wall courses soften the outline.
- Near-entry tree groups were added so the driver's approach gains visible canopy framing, rather than relying on trees outside the camera view.
- The highway image was taken during the long shared merge. The revised access camera shows the actual gravel divergence; a direction marker stands at that divergence and edge wear is reduced across the highway apron.
- The material-detail camera uses a tighter lens and lower subject framing. The overview remains an honest view of the wider environment, including the existing angular distant mountains.
- The native-resolution close-up exposed stretched texture stripes on the sides of stone markers. Face-normal-aware UV projection now wraps the same scanned colour, normal and roughness maps around their narrow sides and tops. The focused scene checks were rerun and the detail photograph was retaken.

## Verification

- `npm test`: all **64 quick checks passed** after the final tribute, broken-paving and highway-clearance changes.
- Final `tests/sad-hill.mjs`: passes for seeds 42, 1 and evergreen. Checks marker count and human scale, grave lookup, route clearance, supported ground, bounded clustered tree placement, trees reaching outer rows, deterministic chunk ownership, native material hashes, shared geometry and buffer ownership. The six entrance collision bodies leave a 12.1 m gap.
- Final `tests/sign-orientation.mjs`: passes across three seeds, including the new peel-off marker and rotated support clearance.
- `tests/authored-sites.mjs`: 36 site/seed cases pass; road grades and support are retained.
- Final `tests/authored-road-integration.mjs`: shared upward-facing road surfaces, residency and fixture integration pass.
- Final `tests/authored-discovery-renderer.mjs`: all twelve destinations retain their draw, geometry and collider budgets.
- `DESTINATION_SITE=sad_hill DESTINATION_SEED=-379914100 node tests/connected-campus-driving.mjs`: the production Jolt car completes the **2.329 km evergreen itinerary in both directions**, including highway, main approach, cemetery and exit. Maximum lateral tracking error is about **0.51 m**; no recovery or obstruction occurs. This is a continuous drive, not per-edge teleports.
- Production build and `git diff --check` pass.

The [placement/resource report](sad-hill-natural-checks.json) and [continuous driving report](sad-hill-natural-driving.json) preserve the test evidence. The initial version's checks remain separately recorded in [SAD-HILL.md](SAD-HILL.md).

## Rendering cost and limits

The authored grave/entrance template uses **25,727 static instances, 27 draws, 592,330 triangles, 2,656,152 bytes of shared geometry and 1,955,252 bytes of instance data**. The prior template used 828,620 triangles. The extra tree composition is not included in those prop-only numbers: evergreen has **317 native trees**, and the two other tested seeds have 321 and 330. Trees use the existing worker, upload, LOD and impostor systems. No new runtime lights, external texture downloads or per-grave frame callbacks were added.

Five archived scan maps are loaded, reusing the existing world limestone colour texture; three unused cobblestone maps are no longer requested. The tribute adds one owned 1024 × 384 local canvas texture. Small graves remain visual scenery outside the driving lanes; the new entrance walls have bounded collision bodies. Software-rendered screenshots and geometry budgets do not establish a desktop GPU frame rate.

## Cinematic delivery

`tools/capture-sad-hill.cjs` captures the actual production renderer at **1920 × 1080**, hides the interface, records camera/weather state and the real drawing-buffer size, and rejects an undersized buffer. The camera positions are explicit QA viewpoints, not a new free-camera feature for players. The scenery and normal game post-processing are rendered in the browser; no generated scene or post-export editing is applied.

The five venue photographs are the entrance, marker detail, Arch Stanton tribute, full-field overview and stone circle. A separate highway-fork image is retained as access evidence. Final images are linked from `/review/sad-hill.html`, with original PNGs in a downloadable ZIP.

An optional `PREP_WIDTH` can prepare intermediate QA views at a smaller resolution with the same aspect ratio. The tool then waits for the full-size drawing buffer and renders the saved frame again at native resolution; it does not upscale a smaller image.

## Additional user-directed iteration

The user requested the supplied ARCH STANTON / 3 FEBRUARY 1862 headboard on one grave and a less perfect stone circle. Grave 153 now carries the single hand-painted timber tribute. The circle’s tiled disc is replaced by a cached mesh of 1,047 irregular limestone cells, 266 omitted cells/edge gaps, exposed soil and selected grass encroachment outside vehicle lanes. Stone tops stay below the former 0.115 m surface and the bases are buried.

The independent fork screenshot exposed a young tree within the highway, despite the approach-route drive passing. The placement function now requires the world and rejects any root within six metres of the highway edge before caching. Tests check this invariant for every emitted tree in three seeds. The corrected highway fork was recaptured and accepted at native resolution.

The final native-resolution review accepted the tribute and grave-detail views. A subsequent ground-level circle review led to a further local correction: stone tops settle toward 2.3–3.5 cm at the irregular perimeter, and soil infill is lifted to a visible damp-earth response without emissive lighting. Centre stone height, route geometry and physics remain unchanged. The arena photograph was retaken and accepted after this final correction; the focused cemetery checks and production build also pass.

## Final visual acceptance

The requested `reality_checker` inspected all six UI-free native 1920 × 1080 browser views, including the final corrected arena. It accepted marker variation and overgrowth, the clustered trees, the clear entrance and highway split, the readable single Arch Stanton tribute, the corrected stone-side UVs and the soil-blended arena edge. There are no remaining local cemetery or access blockers in this review.

The [capture report](sad-hill-natural-captures.json) records the actual drawing-buffer dimensions, camera/weather state and PNG hashes. Both capture runs reported zero errors. Five original venue PNGs are packaged in `/review/sad-hill/cinematic-shots.zip`; the sixth view checks the highway access.

The existing distant mountain faceting and visible foliage-card repetition remain. The images are actual game captures, not a claim of photorealism or measured desktop frame rate.
