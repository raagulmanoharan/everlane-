# Elsewhere 2.0 · From the pass to the pier

The [current North Meridian drive](../churam/README.md) supersedes the west-slope route, profile and timing recorded below.

The last kilometre tells you where you're going. The observatory belongs on an exposed summit with the trees falling away below it. The lighthouse needs a view across the water before you can reach its quay. Each journey starts on an existing county road, crosses a different landscape, and returns to the road network.

## Drive it

Use desktop Chromium with WebGPU. From the main menu choose **Scenic drives**. Press **C** to switch between exterior and driver views. **Esc** opens the pause menu, which includes Settings → Show FPS. Selecting a different scenic drive loads a fresh drive.

| Drive | Path after starting Vite | Route |
| --- | --- | --- |
| North Meridian | `/?route=meridian&view=chase` | 2.14 km uphill to the summit court, then through the research hall and down the eastern slope |
| Keeper’s Pier | `/?route=keeper&view=chase` | 799 m to the quayside road. Follow the outside bend and look across the inlet. |

Use `view=cockpit`, `weather=rain` or `time=night` for a different drive. The original `?destination=north_observatory` and `?destination=keeper_pier` links still start before the turn. You can also drive here from elsewhere in the county. The zoomed map draws the private roads, while route planning and pin snapping stay on the public network.

[See the scenic drive selection screen](selection.webp)

## North Meridian summit road

The timed climb starts on the west slope at 105 m. The road curves around the outside of the hill and briefly opens to a view of the research hall high above the valley. It doubles back through the pines, clears the last utility poles and approaches the dome along a narrow ridge. At the summit court the road levels out at 254 m. The east descent covers another 2.92 km once you leave the campus.

The sedan reached the court in **1 minute 57 seconds** in a wet-road simulation, averaging about 66 km/h. The dots mark 30-second intervals on that run. Time varies with driving style. There is no delay or speed restriction in the game.

![Contour map of the two approaches, with the timed climb in gold](ascent.webp)

## In the game

These are renders from the browser's WebGPU chase camera. The car, roads, sky, plants and buildings are live geometry and shaders. The menu uses two cropped gameplay frames. The concept paintings and Cycles renders never appear in the driving view.

![The west slope opens to the valley on the right](traverse.webp)

![The research hall above the switchback](lookout.webp)

![Back in the trees, with the slope rising on the right](forest.webp)

![Emerging above the timberline with the dome to the right](crest.webp)

![Climbing the last stretch to the telescope dome](summit.webp)

![Keeper’s Pier from the outer bend](turn.webp)

## Design and construction

1. Keep the signed highway junctions, the existing vehicle, photo courts and both through routes. Use the dark, quiet atmosphere and the small scale of the car in the North Meridian film. Preserve the hints of maintenance in an otherwise empty landscape.
2. Regrade the mountain, cut benches along both slopes, and take the ascent around the west spur. The 2,825 m approach rises 163.15 m from the highway and 148.46 m from the scenic start. The steepest grade is 7.08%. The dome first becomes legible against open sky. The security canopy is on the straight service road beside the instrument hall, clear of that view.
3. Give Keeper’s Pier a different horizon. The 1,147 m approach curls around a salt-grass headland. There is a 3.7 m local crest before the quay and a sheltered basin. Exposed stone, the long railing and the lantern carry the view here. The car stops on the mainland side of the pedestrian pier.
4. Plant deterministic stands along the contours, with taller trees and a few deciduous crowns among the pines. Leave the summit open and the salt-exposed shore bare. The nearest trees have real EZ Tree branches. On the steep slopes the existing four-view forest reserve supplies depth. Scanned rock and fern clusters are restricted to banks near the road. Grade, barriers, collision, map and planting exclusions use the same sampled road centre lines.
5. Model both landmarks at metre scale in Blender. Check weathering, massing, silhouette and materials in Cycles. Export shared meshes with vertex colour, texture coordinates, normals and material groups. Load only on approach. The game supplies wet and snow responses, live beacon lighting, the quay, connecting architecture and the rest of the site. The review scene has a separate quay for the studio render.

### ImageGen concepts

These images established the road compositions and building designs before modelling.

![Reference for the uphill drive and the exposed ridge](summit-concept.png)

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

The geography and road lengths changed. These earlier frames are visual context at comparable fractions of each journey.

## Performance and driving checks

The [timed drive](../../../tests/meridian-ascent.mjs) starts the production sedan from rest at the scenic spawn. The test driver uses steering, accelerator and brake inputs with a target of 21 m/s on straights and reduced speed for bends. At 60 physics steps per second it reached the last four metres of the 2,140 m approach in 116.75 seconds. The maximum departure from the requested line was 0.46 m. The vehicle kept wheel contact throughout, with no resets or emergency collision rebuilds during the ascent.

The slower access tests covered the full highway-to-highway routes in both directions. North Meridian measured 6,473.81 m each way, including the connecting highway lanes and hall. Keeper’s Pier measured 1,808.96 m each way. All four runs finished without automatic recovery. The observatory runs also verified the interior passage and a separate manual reset inside it.

The hill uses a cached 161 × 161 height field per site. The road and foundation grades are applied at full precision. Tests sample the ground around the summit at 24 bearings and verify the drop on both sides of the final ridge. The largest height difference between road and terrain at sampled supported road centres was 6.3 mm, excluding decks and highway joins.

The planting audit across the whole slope found 391 detailed trees and 2,191 reserve trees. Each tile owns its stems. None encroached on the road clearance or stood in water.

| Current climb | Road elevation | Triangles | Draw calls |
| --- | ---: | ---: | ---: |
| West slope | 137 m | 962,581 | 336 |
| Lookout | 165 m | 827,025 | 303 |
| Forest | 179 m | 1,130,105 | 392 |
| Upper shoulder | 223 m | 732,285 | 271 |
| Ridge | 242 m | 746,362 | 281 |
| Summit approach | 247 m | 767,468 | 262 |

These WebGPU frames used the same 1152 × 648 chase camera, lighting, wetness and 81 resident tiles. Counters include auxiliary passes. Draw calls and triangles vary with shadow refresh and camera angle. Chromium ran on a software graphics adapter. Hardware FPS and stutter need a drive on the target GPU.

[See the current driving and rendering measurements](summit-run.json). The [earlier pass](measurements.json) records the shorter route and the original tree and nearest-road benchmarks. The road lengths and viewpoints changed between passes.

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
node tools/capture-headlands.cjs review ridge summit lookout traverse shoulder forest turn
```

For Blender 4.3.2, the optional final argument supplies the HDRI. Without it the generator uses a neutral overcast world. It writes full-resolution PNGs, GLBs and the packed scene under `artifacts/headlands/blender/`, and replaces the compressed runtime models in `public/assets/headlands/`. The review model and lighting stay out of the web build.

```sh
blender -b -t 4 --python-exit-code 1 -P tools/headlands/build.py -- /absolute/path/to/overcast_soil_puresky_4k.hdr
```
