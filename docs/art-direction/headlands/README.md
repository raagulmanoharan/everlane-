# Elsewhere 2.0 · From the pass to the pier

The last kilometre tells you where you're going. The observatory belongs on an exposed summit with the trees falling away below it. The lighthouse needs a view across the water before you can reach its quay. Each journey starts on an existing county road, crosses a different landscape, and returns to the road network.

## Drive it

Use desktop Chromium with WebGPU. From the main menu choose **Scenic drives**. Press **C** to switch between exterior and driver views. **Esc** opens the pause menu, which includes Settings → Show FPS. Selecting a different scenic drive loads a fresh drive.

| Drive | Path after starting Vite | Route |
| --- | --- | --- |
| North Meridian | `/?route=meridian&view=chase` | 1.28 km from the wooded start to the summit, then through the research hall to the east descent |
| Keeper’s Pier | `/?route=keeper&view=chase` | 799 m to the quayside road. Follow the outside bend and look across the inlet. |

Use `view=cockpit`, `weather=rain` or `time=night` for a different drive. The original `?destination=north_observatory` and `?destination=keeper_pier` links still start before the turn. You can also drive here from elsewhere in the county. The zoomed map draws the private roads, while route planning and pin snapping stay on the public network.

[See the scenic drive selection screen](selection.webp)

## In the game

These are renders from the browser's WebGPU chase camera. The car, roads, sky, plants and buildings are live geometry and shaders. The menu uses two cropped gameplay frames. The concept paintings and Cycles renders never appear in the driving view.

![A wet climbing bend in the conifers](forest.webp)

![Emerging above the timberline with the dome to the right](crest.webp)

![Approach to the dome after moving the inspection canopy](summit.webp)

![Keeper’s Pier from the outer bend](turn.webp)

## Design and construction

1. Keep the signed highway junctions, the existing vehicle, photo courts and both through routes. Use the dark, quiet atmosphere and the small scale of the car in the North Meridian film. Preserve the hints of maintenance in an otherwise empty landscape.
2. Regrade the mountain, cut benches along both slopes, and take the ascent around the west spur. The 1,909 m approach rises 56.15 m from the highway. The grade never exceeds 6.64% across the whole network. The dome first becomes legible against open sky. The security canopy is on the straight service road beside the instrument hall, clear of that view.
3. Give Keeper’s Pier a different horizon. The 1,147 m approach curls around a salt-grass headland. There is a 3.7 m local crest before the quay and a sheltered basin. Exposed stone, the long railing and the lantern carry the view here. The car stops on the mainland side of the pedestrian pier.
4. Plant deterministic stands along the contours, with taller trees and a few deciduous crowns among the pines. Leave the summit open and the salt-exposed shore bare. The nearest trees have real EZ Tree branches. On the steep slopes the existing four-view forest reserve supplies depth. Scanned rock and fern clusters are restricted to banks near the road. Grade, barriers, collision, map and planting exclusions use the same sampled road centre lines.
5. Model both landmarks at metre scale in Blender. Check weathering, massing, silhouette and materials in Cycles. Export shared meshes with vertex colour, texture coordinates, normals and material groups. Load only on approach. The game supplies wet and snow responses, live beacon lighting, the quay, connecting architecture and the rest of the site. The review scene has a separate quay for the studio render.

### ImageGen concepts

These images established the road compositions and building designs before modelling.

![Reference study of road, summit and shore](routes-concept.png)

![Reference study of rotunda and light station](architecture-concept.png)

### Blender Cycles renders

| North Meridian | Keeper’s Pier |
| --- | --- |
| ![Rotunda with dome shutter, catwalk and staff entry](north_observatory-cycles.webp) | ![Tapered masonry tower, gallery, lantern, keeper cottage and slate](keeper_pier-cycles.webp) |
| 36,210 triangles · 3 glTF primitives · 937,194 bytes gzip | 19,050 triangles · 4 glTF primitives · 571,430 bytes gzip |

[Open the packed Blender project](../../../tools/headlands/Headlands.blend) or [inspect the procedural model source](../../../tools/headlands/build.py). The original meshes are separated for inspection in this file. The generator exports each at the origin before moving it into the review scene. The WebGPU loader places the models on the surveyed foundations. The studio HDRI is [Overcast Soil (Pure Sky)](https://polyhaven.com/a/overcast_soil_puresky) by Sergej Majboroda and Jarod Guest, CC0. The generated mineral runoff map and HDRI are packed into the project.

### Earlier game

| Earlier observatory approach | Earlier coast |
| --- | --- |
| ![Earlier open approach](earlier-forest.webp) | ![Earlier coast](earlier-coast.webp) |

The geography and road lengths changed. These earlier frames are visual context at comparable fractions of each journey. The workload comparison below uses the new alignment on both sides.

## Performance and driving checks

The first forest pass was expensive. After checking both the driver's sightline and the counters, we retained the canopy depth, reduced radial detail in the small branches, conserved projected leaf area, varied the spacing next to the guardrail, and trimmed distant rock batches. On the summit approach the last overhead lines were breaking up the dome, so the poles now end below the crest.

Measured in the WebGPU browser at 1152 × 648 using the same station, camera, lighting, wetness and 81 resident tiles. Counts include the renderer's auxiliary work. Draw calls and triangles can vary with the shadow refresh and camera. The final checkpoint move and menu crop were reviewed separately.

| New route, station | First pass triangles | Revised triangles | Draw calls, first → revised |
| --- | ---: | ---: | ---: |
| West bend, 42.5% | 1,495,198 | 1,178,372 | 384 → 383 |
| Forest, 61% | 1,466,497 | 1,115,695 | 389 → 385 |
| Upper woods, 77% | 1,405,891 | 1,110,764 | 358 → 348 |
| Crest, 90% | 921,997 | 842,672 | 342 → 334 |
| Lighthouse bend, 74.5% | 332,361 | 332,922 | 238 → 238 |

The denser forest still draws more than the original open road. The lighthouse gained a small amount of geometry for the cottage. Chromium used a software graphics adapter on this host. These results measure work submitted. Hardware FPS and stutter need a drive on the target GPU.

* The 24-tree test reduced full-detail triangles from 460,624 to 257,290 and combined worker payloads from 29,974,568 to 20,085,228 bytes. The planting audit counted 238 detailed trees and 1,318 reserve trees across the sampled summit tiles. No stems were in the water or road clearance zone.
* The nearest-road routine returned identical results for 46,104 samples covering both networks, including height-directed and deck queries. A warmed Node 24 comparison measured 144.0 ms before and 74.4 ms after, using the median of five alternating runs on the shared machine. With simultaneous rendering, the same comparison took 315.3 ms and 180.6 ms. Absolute timings vary with CPU load.
* The Jolt test driver completed both directions of each itinerary from highway lane to highway lane. North Meridian measured 4,054.63 m each way and Keeper’s Pier 1,808.96 m each way. All four runs completed with zero automatic recoveries. Both summit passes entered the hall. A separate manual recovery inside the hall verified the saved road level. The sampled supported road centres differed from terrain height by at most 6.3 mm, excluding decks and highway joins.

[See the underlying browser and driving measurements](measurements.json).

## Reproduce

Run from the repository root after `npm ci`.

```sh
npm run test:headlands
npm run build:game
npm run dev
```

For an optional local A/B benchmark, use the original project revision. The module imports are rebased to the current source directory so that only the road search changes.

```sh
mkdir -p artifacts/headlands
git show 275045f:src/destination-road-network.js | sed "s|from './|from '../../src/|g" > artifacts/headlands/old-nearest.mjs
node tools/headlands/profile.mjs artifacts/headlands/old-nearest.mjs
```

For WebGPU inspection, make Playwright available to Node and set `CHROMIUM_PATH` to a Chromium executable. The capture tool launches a local Vite server and reads the game's composited frame. Its SwiftShader flags are for repeatable headless inspection.

```sh
node tools/capture-headlands.cjs review forest crest summit turn
```

For Blender 4.3.2, the optional final argument supplies the HDRI. Without it the generator uses a neutral overcast world. It writes full-resolution PNGs, GLBs and the packed scene under `artifacts/headlands/blender/`, and replaces the compressed runtime models in `public/assets/headlands/`. The review model and lighting stay out of the web build.

```sh
blender -b -t 4 --python-exit-code 1 -P tools/headlands/build.py -- /absolute/path/to/overcast_soil_puresky_4k.hdr
```
