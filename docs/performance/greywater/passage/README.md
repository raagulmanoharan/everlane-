# Greywater in rain

West Reach · d5921ae → f142659 (renderer) → 393f664 (delivery) · [Chapter 15](../../../elsewhere-narrative/progress/remaining.md#art11--keep-the-coast-readable-in-rain-at-lower-geometry-cost) · [Per-pass measurements](comparison.json)

The most useful difference in [Strada](https://stradagame.com/) is the way a dim sun still leaves a bright sky on glass, pavement and leaves. The reference drive also has a denser near bank, more variety at ground level and much stronger reflections against dark paint. Elsewhere keeps its pale fleet sedan, deeper rain, cold sea and quieter palette. These are captures of Elsewhere. The matched captures use the same full-gain rainfall setting as f142659, taken before the last lighter-rain adjustment. No Strada art, recordings or data went into the game.

| Camera | Before | After |
|---|---|---|
| 8 m · Approach | ![Approach before](before-88-2-1.jpg) | ![Approach with the ridge visible](after-88-2-1.jpg) |
| 483 m · Rock cut | ![Rock cut before](before-89-1-2.jpg) | ![Ledges in the rain](after-89-1-2.jpg) |
| 750 m · Upper bend | ![Upper bend before](before-89-1-35.jpg) | ![Light on wet paint and broken reflections](after-89-1-35.jpg) |
| 491 m · From the cabin | ![Side view before](before-89-1-3.jpg) | ![Weathered steel and the shaded verge](after-89-1-3.jpg) |

## What transferred from the public renderer

Source review at [49c6e86](https://github.com/Leonxlnx/Strada/tree/49c6e860c5370dbeac152e8b1a59f57cb88c219a/src) by Leonxlnx and contributors. The existing [MIT notice](../../../../public/assets/STRADA-LICENSE.txt) remains in place.

- [Light rig](https://github.com/Leonxlnx/Strada/blob/49c6e860c5370dbeac152e8b1a59f57cb88c219a/src/light.js#L56-L66). At full cover Strada retains 6.7% of the direct source, yet the midday diffuse RGB target stays at 0.489, 0.541 and 0.593. This is why the cloud deck can still illuminate surfaces in a storm. The absolute values are specific to its shaders. Elsewhere now drives the existing hemisphere, filtered environment and distant fog colour together. It keeps a small directional component. The sky and water share their horizon falloff and the original night spread. The fog density, rain controls, headlamp optics and camera exposure remain intact.
- [Vehicle reflections](https://github.com/Leonxlnx/Strada/blob/49c6e860c5370dbeac152e8b1a59f57cb88c219a/src/motor.js#L231-L275). The earlier local projection already captures the resident trees and live sky. The revised shader gives brighter highlights more weight, varies the lacquer response with wetness and confines the glass change to the exterior. It reuses the same 96 px probe and refresh schedule. The pale trunk reflects less visibly than the dark car in the reference.
- [Foliage budgets](https://github.com/Leonxlnx/Strada/blob/49c6e860c5370dbeac152e8b1a59f57cb88c219a/src/fidelity.js) and [conservative view dependence](https://github.com/Leonxlnx/Strada/blob/49c6e860c5370dbeac152e8b1a59f57cb88c219a/src/coach-lod.js). Strada’s Medium profile budgets forest, crown and branch distances separately at 754 m, 64 m and 18.3 m. Its cheaper car draw is only valid for a bounded chase camera. Elsewhere needs the full cabin for the passenger and free look. The camera guard here applies to plants. Here a worker joins nearly straight portions of thin branches while preserving the leaf mesh. The grass and distant shrub batches put a conservative visible subset first during an existing upload. A fast turn, free look or lens change immediately restores the full count when the cached bounds no longer hold. No extra batch, per-frame upload, shorter view or lower render resolution.
- [Road packets](https://github.com/Leonxlnx/Strada/blob/49c6e860c5370dbeac152e8b1a59f57cb88c219a/src/road-bands.js#L1-L8). Strada can join five 80 m road sections for a primary camera while retaining the original sections in mirrors. Elsewhere has crossing roads, elevated decks and junctions with independently streamed sightlines. The equivalent experiment should group opaque surfaces inside a resident tile and exclude moving gates and interactive props. Combining whole roads across this county would couple unloading, visibility and damage in unrelated places. No road batching changes shipped in this pass.
- [Shadow reuse](https://github.com/Leonxlnx/Strada/blob/49c6e860c5370dbeac152e8b1a59f57cb88c219a/src/sun-cache.js) and [history reconstruction](https://github.com/Leonxlnx/Strada/blob/49c6e860c5370dbeac152e8b1a59f57cb88c219a/src/reconstruct.js). Elsewhere already has shadow reuse, adaptive scene budgets and spatial upscaling. An additional atlas or temporal history would require invalidation and movement tests through junctions, displacement, the wipers, glass and the mirrors. They remain candidates for profiling. The existing [road film](../surfaces/README.md) and [cost controls](../README.md) stay in place.

## Two lighting trials

[The first trial](trial-89-1-2.jpg) showed more detail in the bank but little separation inside the trees. The next trial retained some direct light in heavy rain. The lighter rain case in `night-scene` then caught excessive fill. The final gain ramps from 0.50 to 0.80 weather severity. The captured 0.83 case is at full gain in both versions of that ramp. The 0.60 case and sunset transition passed after correction. Sky bounce is zero at night. Trees still read as clumps in the distance. The side view shows sparse tufts and overly smooth soil immediately behind the rail. These are useful locations for the next material and continuity review.

## Measured rendering work

One settled WebGPU frame per location, balanced tier, scale 1, 960 × 540, same camera transforms, weather, wetness and seed. Each row includes all submitted passes. The upper bend includes a shadow update. The cockpit includes a shadow update and right mirror. Matched views are weighted equally in count totals. The relative change is calculated from the sum of triangle submissions.

| View | Draw calls | Triangles before | Triangles after | Reduction | Renderer memory change |
|---|---:|---:|---:|---:|---:|
| Approach | 408 → 410 | 1,336,910 | 1,119,123 | 16.3% | −0.16 MiB |
| Rock cut | 308 → 308 | 805,336 | 717,966 | 10.8% | −2.47 MiB |
| Upper bend | 633 → 633 | 2,037,393 | 1,730,629 | 15.1% | −15.14 MiB |
| Cockpit | 391 → 391 | 1,190,555 | 1,087,746 | 8.6% | −2.86 MiB |
| Four frames | 1,740 → 1,742 | 5,370,194 | 4,655,464 | 13.3% | |

The main camera alone fell from 4,360,781 to 3,809,579 triangles (12.6%). Its individual blade draws fell from 397,125 to 172,161 triangles. Main-camera EZ Tree batches fell from 1,666,580 to 1,488,038. The approach added two draws. Texture residency varied by +6 there and −12 at the bend. Render target counts matched. Streaming, shader warmup and shadow cadence can change single frames. Memory snapshots do not establish sustained savings.

No physical GPU was available. Chromium 156 used SwiftShader. The two observed cold launches took 104.95 and 97.03 seconds in this environment, with 109,917,700 and 109,896,554 body bytes respectively. Shared CPU load and residency differed. These observations cannot establish a startup improvement or a frame rate. At f142659 the uninstrumented Vite build grew from 1,306,556 to 1,307,889 gzip bytes of JavaScript (+1,333). The desktop dependency closure grew by 704 gzip bytes. No new runtime textures or dependencies were added.

A separate [Node benchmark](cpu.json) exercised the CPU cost of visibility checks with three full 2,048-instance grass batches. Repartitioning all three during a scheduled upload took a median 0.180 ms and a 95th percentile of 0.338 ms after warmup. Reusing the guarded bounds took 0.00071 and 0.00140 ms respectively. This isolates the render hooks, excluding the source copy and GPU. The benchmark does not include shrubs or depict browser frame pacing.

## County delivery

At 393f664 the same atlas is served with [eight smaller encodings](delivery.json). The browser requests 13,914,410 instead of 24,269,329 bytes for the seven road buffers and the terrain. This saves 10,354,919 bytes (42.7% for those files). With the original assets retained for older clients it adds 13.91 MB to static hosting. The desktop JavaScript closure is now 1,073,673 gzip bytes, up 966 bytes overall. All JavaScript totals 1,308,149 gzip bytes, up 1,593 bytes relative to d5921ae.

Seven road files include the four main parts, River of Hills, Crosstown links and the peninsula. The eighth is the height field. Together they expand to 36,719,820 bytes.

The Vite build runs the same component delta and byte-plane codec as the candidate packer. It checks every decoded byte against the installed release before emitting a content-addressed file. The original release, manifest, route IDs, saved positions, collision data and city stay unchanged. There is one atlas in memory. The browser already recognises streamed gzip and responses decoded by the host. If a requested road file is absent, loading fails closed.

In [six Chromium runs](network.json) on loopback with the HTTP cache disabled, network shaping at 40 Mbps and 30 ms latency, the median for fetching and decoding the changed buffers fell from 5.184 to 3.060 seconds. All six decoded 36,719,820 bytes. The browser ran three samples per encoding, swapping the order of the middle pair. This test excludes shader compilation, other assets, the 10.2 MB manifest and atlas construction. The 2.124 s difference cannot be applied to a full game launch.

## West Reach preview

[The live capture](preview.jpg) and [browser measurements](preview.json) come from a clean Chromium session at 393f664 with Free Drive, rain, the Greywater route and the chase camera. No QA query or relocation was used. HTTP 200 led to the car at rest. The browser made 26 county requests including exactly eight compressed replacements. Their response lengths totalled 13,914,410 bytes. No originals for those files were requested. The request error count was zero. Holding W moved the sedan 0.187 m and the speed reached 4.13 km/h. This checks input and handoff only. The full distance drives below used the separate physics harness.

## Regression evidence

- Twenty-four seeded tree builds across twelve presets retained 41,188 leaf placements and the canopy exposure values. All 3,046 branches kept their endpoints. Near bark went from 179,250 to 100,268 triangles. The largest of 47,883 vertex errors was 0.02399 m in the normalized ten-metre tree. This tolerance scales with tree size.
- The camera guard checked 57,814 excluded instances across test views. The two initial views submitted 1,692 of 4,096 roots. Hard turns, a translation beyond the margin and a wide lens used the complete batch. The colour association and upload version checks passed. The diversity test now checks the existing dense and sparse strides separately.
- Both Touring Jolt drives covered 1,002.19 m with zero recoveries or flights. Peak path errors were 0.127 m and 0.116 m. The 303 rock placements cleared the road. These were separate physics runs. The open-water optical row error stayed below 0.003, measuring 0.000735 after the change.
- Three delivery and atlas checks passed at 393f664. The county test covered 25,772 roads, 14,149 connected nodes, 48 merges and 30,121 samples including 488 on decks. Maximum ground height error was 0.035 m. This samples geography and surface continuity. It does not inspect every approach for visual defects.
- [45 focused checks](checks.json), all 17 narrative checks and all 12 exploration checks passed. The four-frame comparison remains a fixed-camera test. Physical-device frame pacing, moving foliage across LOD boundaries and a matched drive against Strada remain unverified.

## Reproduce

Run from the repository root. For the baseline, use d5921ae with the same f142659 review harness. Use f142659 for the lighting and geometry comparison. Use 393f664 or later for the new transport. The two benchmark scripts were added with this report. The workload hook runs only in the temporary review build. To measure frame intervals on a supported GPU use the existing hardware benchmark on both revisions with the same Chrome installation, display and power settings.

```sh
node tools/greywater-review.mjs artifacts/greywater-review --workload
node tools/narrative/bench-build.mjs west-passage
node tools/benchmark-plant-visibility.mjs
node tests/county-delivery.mjs
node tests/county-float-codec.mjs
node tests/county-atlas.mjs
node tools/benchmark-county-delivery.mjs
node tests/branch-rings.mjs
node tests/plant-visibility.mjs
node tests/night-scene.mjs
node tests/rain-lighting.mjs
node tests/greywater-driving.mjs
BENCH_HARDWARE=1 BENCH_SCENARIO=route BENCH_FRAMES=240 BENCH_PAIRS=3 \
  BENCH_QUERY='mode=free&entry=drive&route=greywater&weather=rain&view=chase&qa=1' \
  node tools/narrative/bench-build.mjs west-device . browser
```
