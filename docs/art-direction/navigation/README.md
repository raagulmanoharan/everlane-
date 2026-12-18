# Elsewhere · Mere County

[Play from this exact starting road](https://everwild-exploration.vercel.app/?route=meridian&view=chase) and press **M** or **Esc**. The [main game link](https://everwild-exploration.vercel.app/) can start a new drive on a different road.

## One parked car, three routes

In each image, find **You** just left of the observatory in the upper right. The white centre marks the car and the pale blue arc shows its heading. The gold line starts there. The gold ring identifies the chosen destination. Nearby places have a dotted line to their miniature when the two markers would overlap.

| North Meridian Observatory · 2.1 km | Mere Lantern Lighthouse · 84.0 km |
| --- | --- |
| [![Short route to the observatory](meridian.webp)](meridian.webp) | [![Cross-county route to the lighthouse](lighthouse.webp)](lighthouse.webp) |
| **Stillwater Gauge House · 60.2 km** | **Map on opening** |
| [![Route to Stillwater](reservoir.webp)](reservoir.webp) | [![Parked before choosing a destination](county.webp)](county.webp) |

These are screenshots from one paused session on the [public WebGPU build](https://github.com/raagulmanoharan/everlane-/commit/76e208bc070f45b1205ad0b797d6a8b491072b96). The browser test checked all 16 choices against the car's position in the game. It also checked that the marker and route start updated together after driving.

## Controls

The full county stays in view. Dragging, scrolling and pinching leave the scale and position alone.

| Control | Action |
| --- | --- |
| Bottom-left arrows or **←** / **→** | Browse destinations and keep the current route |
| Click the place name or press **Enter** | Set a route from your car |
| Click a miniature or a road | Choose a destination directly |
| Right-click or **Backspace** | Clear the route |
| **M** or **Esc** | Return to the drive |
| **T** while driving | Toggle the radio |

## The road to the lighthouse

A turn cue appears when the route changes roads at a choice of exits. Both wharf entrances trigger a cue when the route takes that branch. [See the current guidance on the road](road-guide/) or [compare the earlier drive with the distance countdown](lighthouse/).

## How the map works

The relief uses a fixed, oblique camera. Blender Cycles renders the terrain, town plots, trees and landmark geometry. Roofs have a separate transparent pass so roads can disappear behind them. Heights and landmark sizes are exaggerated for legibility. The scale bar measures horizontal distance in the map plane.

The game draws the roads from the current driving network and recomputes the route from the car. A 200 m sampling grid registers the road overlay to the county relief. An inverse projection converts a pointer hit back to world coordinates before finding a drivable road. The four overview assets total 1.66 MB before transfer compression. The map requests these on first use and has no continuous render loop during driving.

<details>
<summary>After a short drive, reopened at 960 × 540</summary>

![The driver and destination remain separate at county scale](compact.webp)

</details>

## On the ground

The three driving captures below come from the local production build of the same terrain. The automated drive covered 2,090 m of the 2,140 m approach. There were no vehicle resets. The camera stayed at least 48 cm above the ground at every fourth simulation step checked. These three frames are a visual spot check. They cannot rule out brief occlusion by individual trees or measure hardware frame rate.

| Lower approach, 466 m | Cloud belt, 1,277 m | Summit, 2,090 m |
| --- | --- | --- |
| ![Lower approach](drive-0466.webp) | ![Cloud belt](drive-1277.webp) | ![Summit](drive-2090.webp) |

## Terrain checks

The new county retains the same road data, shorelines, settlements, lake basins, authored foundations and graded approaches. The 64 m terrain grid now carries rolling spurs and cut valleys between the higher ranges. The north, south and east boundaries transition into separate ridge systems with low saddles. West faces Greywater Sea.

Sampling the runtime terrain on a 500 m grid gave 15,735 interior land samples. Each sample measures the difference between the highest and lowest elevation within a 1 km square, with a reading every 100 m. This measures nearby landforms independently of road grade.

| Measure | Previous terrain | Updated terrain |
| --- | ---: | ---: |
| Median height range | 83.4 m | 117.8 m |
| Height range over 150 m | 7.7% | 31.0% |
| Height range under 55 m | 17.1% | 12.7% |

The county checks cover 25,772 road segments and 13 districts. All twelve engineering drives completed without a recovery. Route tests check both directions for each miniature, switchback separation, directions at forks and inverse projection to within 1 cm before pointer rounding. The browser test checks the map, keyboard and pointer controls, selection, clearing a route, pause and resume. Measurements here use software Vulkan and do not establish desktop GPU frame rates.

## Reproduce the map

Use the selected county in `src/county-release.js`. The offline tools require Node, Playwright with Chromium, Python 3 with NumPy, SciPy and Pillow, and Blender 4.3. Start Vite on port 5782 in a separate terminal. To use a different browser, set `CHROME_PATH` for the model export and `CHROMIUM` for the menu test.

```sh
npm ci
node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5782 --strictPort
```

From the repository root, export the survey, collect the existing game models, and bake the plates.

```sh
node tools/world/bake-headland-map.mjs
node tools/world/map-models.cjs
python3 tools/world/relief_surface.py mist
bash tools/world/render-plates.sh county
```

The packed county scene appears in `artifacts/map/terrain` as `county-relief.blend`. The game uses only the exported files under `public/assets/relief`. Keep the masks, placement constants and height data together when editing the camera. The source art is under `tools/world/relief`, with the two original headland models in `tools/headlands/Headlands.blend`.

```sh
node tests/county-foothills.mjs
node tests/map-navigation.mjs
node tests/crosstown-navigation.mjs
node tests/map-menu.cjs
npm run build:game
node tests/game-build.mjs
```

## Reproduce the terrain revision

The active release already includes the change. For a separate rebuild, use the original release as input, with a new candidate directory and the matching road survey. The last command validates the candidate without changing the selected release.

```sh
base=897ecc015489fb5da4c0d3652d7a62fdb056ba8247ad232aacd7e04ea08b08d3
trial=artifacts/map/foothills-rebuild
node tools/world/candidate-atlas.mjs init --workspace "$trial" --from "$base"
COUNTY_ATLAS_ROOT="$trial/atlas" node tools/world/bake-headland-map.mjs county
python3 tools/world/foothills.py "$trial"
node tools/world/candidate-atlas.mjs validate --workspace "$trial"
```
