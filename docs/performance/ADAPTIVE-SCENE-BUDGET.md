# Adaptive scene budget and steady render work

Started from clean main `7c2bd8bde6b5859a3b12b8d2d652a51b30b78505`, on
`perf/bounded-steady-render-work`. The current report is a Windows player seeing
about 21 FPS. That is user evidence, not a reproduced hardware benchmark.
The user explicitly wants scaling across computers rather than a Mac/GPU-specific
patch. Hardware is not selected by brand, OS, user agent or a device whitelist.

## Baseline and rollback

Production rollback: `dpl_5x94eG2qUhypc3v96g4K6kuEzFK2` / `7c2bd8b`.
Keep the current immutable county release `269e4d3dd6e0f087daaca5751985195c6e099e3d076385f783816d3592b26800`.
No bake, road, start-address, physics, cloud-cache or streaming-window change.
No new assets/dependencies; existing resident forest cards are reused.

Fresh full-game baseline captures use fixed forest and Mere City addresses,
nonwinter weather, the native cockpit camera and 480×270 software WebGPU.
Forest initial frame: 936 draws / 7,930,671 submitted triangles; town:
1,004 / 4,562,906. These include reflections, shadows and post passes.
About 49% of forest triangles are mirror work, but only part of that work is
native trees: the existing grass/terrain and other objects also render there.
The first narrow hypothesis (mirror trees alone would remove 30% of the frame)
was too optimistic; it removed 17.9% while preserving main/shadow counts.

## Implementation and acceptance gates

- Reuse matching resident tree cards in small mirror apertures. Separate native
  trees by layer; main/photo and sun shadows retain native tree geometry.
  Compare full/proxy/full on one frozen actual scene, preserving shadow counts
  and pixels outside mirror apertures. Check every mirror's cadence and fresh
  updates when entering view, plus cleanup after render exceptions.
- Add sustained-frame feedback for geometry/effect work as well as pixels.
  Start balanced; fall through lean/minimum under persistent CPU/GPU/mixed cost.
  Recover one tier only after sustained headroom, with failed-probe cooldown.
  Short outliers and inactive/photo time must not cause tier churn.
- Bound the main framebuffer to 1080p-equivalent pixels independent of Retina,
  4K/8K CSS dimensions. Keep an adaptive lower budget around 540p, adjusted for
  smaller viewports. Resize recalculates these limits.
- Use existing complementary tree LOD/impostor fades, moving boundaries smoothly.
  Preserve placement, seed, species and foliage coverage. Shorter ranges reduce
  both worker requests and resident geometry; reject newly irrelevant uploads.
- Reduce mirror refresh cadence, shadow resolution, screen-space reflection
  cost, AO and fog sampling resolution by tier. Keep atmospheric density,
  distances, animation, lighting colours and gameplay unchanged. Lower tiers
  keep material/environment reflections when screen-space reflections stop.
- Native default/low-tier forest and town screenshots must show intact roads,
  tree coverage and fog. Camera/photo, persistence, pause, notebook/map and
  radio regressions must pass. Check continuous physics/streaming separately
  from short actual rendered drives; neither substitutes for hardware FPS.

## Validation progress

Policy tests cover resolutions through 8K/3× DPR, sustained 21 FPS CPU/GPU/mixed
inputs, outliers, pause gaps, 60/90/120 Hz recovery and failed upscale probes.
These are synthetic controller tests, not achieved gameplay frame rates.
Existing tree generation/cancellation, batching, streaming coverage, camera,
post, fog, mirror and GPU queue checks pass. The older `camera-input.cjs` tried
launching a browser without the required environment network capability; use
the current native harness's camera/UI gates instead. No application failure
was inferred from that environment launch error.

The completed native results are below. All captures are actual game
pixels, not generated concepts. SwiftShader cannot qualify Windows or Mac FPS.
The floor remains finite: old/unsupported GPUs cannot be promised identical
quality or frame rates, and geometry residency is radius-bounded rather than
a hard global byte quota. Do not call this a universal 60 FPS guarantee.

## Completed gates and measured results

[Validation receipt](adaptive-scene-budget/validation.json) records source/harness
hashes, passes, per-view counts, overrides, exclusions and captures. Both rendered
baseline captures were made before editing source; these are fresh observations,
not screenshots from older visual audits.

| Matched initial frame | Submitted triangles | Tree geometry allocation |
| --- | ---: | ---: |
| Forest, previous release | 7,930,671 | 631.53 MiB |
| Forest, full detail with proxy mirrors | 6,511,779 | 631.53 MiB |
| Forest, minimum adaptive tier | 5,854,016 | 229.47 MiB |
| Town, previous release | 4,562,906 | 221.44 MiB |
| Town, balanced default | 4,345,476 | 145.98 MiB |

Minimum forest detail reduces these full-refresh triangle counts by **26.2%**
and botanical allocation by **63.7%**. These are not FPS percentages. Each row
includes both visible mirrors refreshed on that frame; reduced mirror cadence
also skips those submissions between refreshes, separately verified by tests.
No density/identity reduction: all 694 forest tree records remain.

The frozen full/proxy/full comparison reads the actual main HDR target.
There are **zero changed pixels outside the conservatively padded mirror
apertures**, and restoring full detail reproduces the original pixels exactly.
Both modes retain identical main-view and shadow geometry. The proxy version
changes 680 pixels inside the mirror mask, confirming it is actually rendered.

Native town validation passes four ordinary keyboard driving frames, cockpit /
chase transitions, trackpad look, photo entry, gallery and Escape exit, pause /
resume, notebook and map. Actual feedback lowers balanced to lean under the
software adapter's load; that tier is recorded in the photo snapshot. A real
Polaroid is saved and read back through a newly opened library. The test sensor
is capped at 768 px; full-resolution hardware photography is not claimed.
Separate photo-library tests cover reload, original bytes, 6 MB photos, storage
quota/corruption, duplicate rollback and deletion. Radio's 22-station catalog
and synthesis checks pass; external station reachability was not measured.

Two continuous Jolt drives cover the same roughly 702 m West Reach road in
opposite directions, one at minimum detail and one balanced. Both complete
without recovery, missing road/ground samples or near-coverage gaps; streaming
fully drains, with at most 89 resident chunks on the forward trip. They run the
real World/assets/two tree workers and camera transforms without GPU rendering.
They do not establish long rendered-drive FPS or repeat-trip GPU memory parity.
Existing forest revisit, cancellation, batching and lifecycle tests cover the
resource handoffs separately.

Actual captures inspected: [forest before](adaptive-scene-budget/forest-before.png),
[unchanged full main view with cheaper mirrors](adaptive-scene-budget/forest-full-proxy-mirrors.png),
[minimum forest](adaptive-scene-budget/forest-minimum.png),
[town before](adaptive-scene-budget/town-before.png),
[balanced town](adaptive-scene-budget/town-balanced.png),
[chase](adaptive-scene-budget/town-chase.png), and
[saved photo](adaptive-scene-budget/saved-photo.jpg).
At minimum, distant trees are visibly simpler; coverage and atmosphere remain
intact. These small raster captures cannot establish high-resolution image parity.

The production build passes with built-in props. No Megascans transfer or new
visual asset was required. Hardware FPS across Windows/macOS remains unqualified;
the release provides measured work reductions and device-independent adaptation.
