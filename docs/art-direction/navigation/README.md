# Elsewhere · Mere County

[Start the North Meridian drive](https://everwild-exploration.vercel.app/?route=meridian&view=chase) and open **M** or **Esc**. The map opens on the whole county. Hover over any of the twelve miniatures, click one or use **←** and **→** to browse. Press **Enter** or click the place name to route there. Browsing keeps the previous route intact.

## The observatory climb

![North Meridian. A gold line climbs three hairpins to the dome](meridian.webp)

The ivory light marks the driver and faces the direction of travel. A gold ring marks the selected entrance. A turn cue appears while driving when the route changes roads at a choice of exits. The three hairpins on this climb need no cue.

## The full county

![The entire county from coast to eastern highlands, with a single place selector](county.webp)

| Control | Action |
| --- | --- |
| Click a road | Set a destination there |
| Drag or WASD | Move across the map |
| Scroll or + / − | Zoom around the pointer or centre |
| E | Mark the crosshair |
| R | Centre on the car |
| Home | Show the full county |
| Right-click or Backspace | Clear the route |
| M or Esc | Return to the drive |
| T while driving | Toggle the radio |

## The road to the lighthouse

[See the current guidance on the road](road-guide/) or [compare the earlier drive with the distance countdown](lighthouse/). Both wharf entrances now trigger a cue when the route takes that branch.

![A continuous cross-county route to Mere Lantern Wharf](lighthouse.webp)

The three map screens above come from [the public WebGPU build](https://github.com/raagulmanoharan/everlane-/commit/9d0e62ee902191630ad96a4f8c337f5d6136ce0d). The relief uses an oblique, fixed camera. Blender Cycles renders the terrain, town plots, trees and landmark geometry. Two generated textures derived from Blender surveys add rock and canopy detail to the county and North Meridian. Roofs have a separate transparent pass so roads can disappear behind them. Heights and landmark sizes are exaggerated for legibility. The scale bar measures horizontal distance in the map plane.

The game draws the roads from the current driving network and recomputes the route from the car. A 200 m sampling grid registers the road overlay to the county relief. An inverse projection converts a pointer hit back to world coordinates before finding a drivable road. The four overview assets total 1.66 MB before transfer compression. The map requests these on first use and has no continuous render loop during driving.

<details>
<summary>Compact map at 960 × 540</summary>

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
bash tools/world/render-plates.sh county meridian keeper \
  last_mile_overlook reservoir_steps orchard_screen departure_court \
  relay_garden blue_hour_lido echo_underpass winter_conservatory \
  hollow_grove sad_hill high-pass sound crescent crosstown
```

The packed editable scenes appear in `artifacts/map/terrain` as `county-relief.blend` and `meridian-relief.blend`. The game uses only the exported files under `public/assets/relief`. Keep the masks, placement constants and height data together when editing the camera. The source art is under `tools/world/relief`, with the two original headland models in `tools/headlands/Headlands.blend`.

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
