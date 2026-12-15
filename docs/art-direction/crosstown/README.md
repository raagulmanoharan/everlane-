# Old Crosstown Hill

[Rain on Alder Avenue · driver, cockpit and chase screenshots, tyre tests and streaming measurements](drive/storm/README.md)

[Chase camera, driver view, damage and audio](drive/crash/README.md) · [Free vehicle comparison and 1 km FBX](drive/trial/README.md)

[Foliage, engine audio and driving tests](drive/wear/README.md)

One kilometre of Mere City, from the shops on Alder Avenue to the water tower on Pump Street. These are in-game WebGPU frames and county map captures. The [street](../references/crosstown.webp), [rain](../references/crosstown-rain.webp) and [abandonment](../references/crosstown-abandoned.webp) studies are separate ImageGen references. [Asset sources](sources.json) · [Street audit](../../audits/high-pass/README.md) · [Test results](checks.json)

[Driving evaluation, before and after frames and reproducible checks](drive/README.md)

## Clear glass and tyre spray

![Looking down Alder Avenue through the dry windscreen](windscreen.png)

The road is wet, with no rain falling. In the [earlier frame](windscreen-before.png) the game put water on the glass whenever the asphalt was wet. The glass now collects water from rain and dries faster as the car picks up speed. Dirt catches the light near the seals. The centre stays clear between drops.

| View | Before | After |
| --- | --- | --- |
| Windscreen, no rain | [Original](windscreen-before.png) | [Clear view](windscreen.png) |
| Rear window | [Original](rear-window-before.png) | [Tint and heater lines](rear-window.png) |
| Windscreen in heavy rain | [Original](windscreen-rain-before.png) | [Wipers and beads](windscreen-rain.png) |
| Tyre spray at 61.5 km/h | [Original](tyre-spray-before.png) | [Short spray](tyre-spray.png) |

The three stationary views match exactly in camera position and weather. In the driving pair, the car reached 61.47 and 61.54 km/h. The cameras finished 1.1 cm apart. Some scenery was still loading as the simulation advanced between frames.

![A separate drive at 61.8 km/h with a few flecks behind the rear tyres](rain-drive.png)

In this last drive, the game updated the scenery and weather on every physics step. At 61.8 km/h, each rear tyre threw a few flecks of water. They fall back in 0.18 seconds, down from 0.54. The game skips spray altogether on the default overcast road.

Dry glass skips the droplet calculations. The shader takes one scene sample per pixel, down from three, and the spray uses at most 12 instances, down from 40. The four comparisons added no draw calls. These captures used software WebGPU. Hardware FPS remains unmeasured.

## Light and wind on Alder Avenue

![The car’s red running lights and warm streetlamps in the evening mist](running-lights.png)

[Before](lamps-before.png) · [First bloom pass](lamps-first.png) · [Raised canopy](lamps-hill.png) · [Braking](brake-lights.png) · [Headlights](headlights.png) · [Headlights before](headlights-before.png) · [First lens correction](headlights-focus.png)

Three.js applies bloom to bright highlights in the existing WebGPU effects pass. The brake pedal brightens both red lenses. At night, two spare point lights cast a short red reflection on the pavement. Signs take priority when all four local light slots are busy. The lamp heads now sit over the gutter, away from the foliage. Their bulbs and pools of light fade out together in daylight.

![Daytime driving view with dark damp pavement and open lanes](avenue-day.png)

[Earlier pavement and branches](abandoned-day.png) · [First clearance check](avenue-clearance.png) · [Heavy rain](avenue-rain.png)

The street used to reflect a bright open sky through the buildings. The asphalt now reflects less of that sky between the shops. Sunlight, headlights and local lamps still show up in the wet surface.

![Individual grass blades, old leaves and shrubs along the kerb](avenue-verge.png)

EZ Tree generates the oak, ash and shrubs. Three.Terrain supplies tapered grass blades and the low tufts underneath. At distance only the tufts remain. The game shares their geometry across streamed tiles. The street has 124 trees, 2,421 grass clumps and 1,960 shrubs. The test checked vertices at both levels of detail. The closest ground plant had 14.8 cm to spare after the wind and car deflection allowances. The lowest sampled canopy vertex over the road was 4.33 m above the surface.

![Leaves crossing the road in a stronger gust](avenue-wind.png)

A drier, windier setting makes it easier to see leaves and paper. The car’s wake lifts them as it passes. Road surfaces can receive blowing leaves, while grit lifts from loose ground. Heavy rain and snow suppress the debris. The [ImageGen study](../references/crosstown-wind.webp) guided the lighting and movement. All the street views above are actual game captures.

### Rendering cost

Chromium rendered these views using software WebGPU at 1088 × 612 with the car 22 m into the avenue. Counts include all passes. The camera is fixed for the comparisons. The new overcast preset starts with less standing water. These are frame samples, and hardware FPS remains unmeasured.

| View | Draw calls | Triangles |
| --- | ---: | ---: |
| Original night | 558 | 2,021,219 |
| First 3D planting pass at night | 564 | 2,349,421 |
| Latest night | 568 | 2,119,252 |
| Original day | 597 | 1,854,637 |
| Latest day | 608 | 1,957,290 |

The near shrub uses seven stems. Dropping small interior twigs and reducing the distant grass kept the plant silhouettes at a lower cost. The lights still share the existing 12 slots, with no new shadow maps. Leaves and paper use one instanced draw, plus one draw for grit when active. A 4,001-step sweep along the kilometre at 54 km/h with strong wind peaked at 84 pieces, with at most four new terrain samples per update. The wind system needed zero terrain samples once the car stopped and the cache filled.

### One-kilometre drive

Two Jolt runs covered the same route with 3,738 simulation steps each. Both finished with no recoveries, no missing road or near-ground samples, and no late tile arrivals. The table measures CPU time spent in `World.update`. Rendering and the weather update run separately. Other automated checks were running on this host.

| CPU world update | Earlier overgrown street | Current run 1 | Current run 2 |
| --- | ---: | ---: | ---: |
| Median | 7.1 ms | 7.8 ms | 7.8 ms |
| 95th percentile | 10.1 ms | 10.9 ms | 11.1 ms |
| 99th percentile | 19.3 ms | 19.6 ms | 17.1 ms |
| Longest | 146.8 ms | 138.9 ms | 112.5 ms |
| Updates over 50 ms | 11 | 17 | 8 |

The higher median and occasional long updates leave room for improvement. A long update can still interrupt the drive.

## Earlier planting and bark study

![Dark, damp trunks and weeds claiming the pavement at the western shops](abandoned-day.png)

The brightest parts of the bark used to reflect too much sky. This pass introduced warmer wood tones at both detail levels, with the least reflected light at the roots. Uneven crowns leave gaps for the light to reach the shopfronts. Blackberries and ivy spread from the shutters and the tree pits, while seed heads grow through the joints.

![Heavy rain from the same chase camera](abandoned-rain.png)

In this earlier version, 124 street trees shared the avenue with 410 patches of debris and growth. One atlas held the four cutouts, batched once per occupied tile. In the daylight view, the overgrown street took 597 draw calls and 1,854,637 triangles across all passes, up from 583 and 1,826,101 at the same camera position. Both daylight captures above had zero active streetlights.

Compare the same view 22 metres into the avenue in [earlier daylight](day.png), [earlier rain](rain.png), [the bark pass](bark.png) and [the first planting pass](first-growth.png). The moving and water tower shots below show the earlier driving and weather work.

## Earlier wet driving study

![Tyre spray approaching Alder Avenue](moving.png)

The streetlights follow the time of day. The crown of the road sheds water, shallow ruts hold it and the gutter drains at the corners. The tyres, road shader, wet contact sound and spray all sample the same drainage field. The moving shot uses a short scripted throttle input with Jolt physics and the chase camera turned slightly to the side.

## Earlier water tower study

![Rain near Pump Street](tower.png)

[Earlier rain at the same location](tower-first.png) shows the hard edge between sky and fog before they shared a horizon colour.

![Water spreading behind the rear tyres at Pump Street](wake.png)

![Pump Street at night](night.png)

At 59.6 km/h in the last two shots the lighting pool reported zero active streetlights in heavy daytime rain and four at night. The same rear-wheel contacts drive the water sound and wake.

The road climbs 8.5 metres, then bends downhill toward two staggered junctions at the east end. The loading yard, kerbs, posts and railings have physical clearances. [Blender source for the street fixtures](../../../tools/art/bake-crosstown.py)

## Drive it

With dependencies installed, start the local game using `npm run dev`. Add any of these queries to the game URL. First-time visitors start on the hill once. Playing the intro marks it seen in local browser storage. Returning players keep the regular rotation of starts.

| Start | Query |
| --- | --- |
| Western end, looking east | `?route=crosstown` |
| Rain and cockpit view | `?route=crosstown&weather=rain&view=cockpit` |
| Reverse run at night | `?route=crosstown&direction=return&time=night` |
| Mountain road | `?route=high-pass` |

The two comparison drives start at diagnostic positions 22 metres and 857 metres along the road. The game starts at either end. The screenshots come directly from the game render target with controls hidden. Weather and camera settings were fixed for the comparisons.

## Navigation

![The hill, surrounding streets, loading yard and tower](streets.png)

[County overview](county.png) · [Active route](route.png) · [High Pass relief](high-pass.png)

The map highlights the road and follows the same geometry the car drives. A distant snap needs a second selection. Choosing open water leaves the current route in place. Once driving, the next turn and remaining distance appear without opening the map again.

## Progress

![Before the street rebuild, at the original western start](before.png)

[New road surface](road.png) · [Crossing from above](crossing.png) · [Shopfronts](block.png) · [Early lighting](daybreak.png) · [Denser canopy](canopy.png) · [First rain pass](rain-pass.png)

The first dense canopy submitted 2,045,197 triangles across render passes. Pruning the branches inside each crown reduced that to 1,826,101 at the same 1088 × 612 view. The earlier sparse view submitted 1,647,667. Each figure is a frame sample.

## Earlier driving and streaming results

Six full passes covered both directions at target speeds of 30, 50 and 60 km/h on dry, damp and wet roads respectively. All 32 corner runs finished without recovery. The map passed 130 start-to-district routing checks. A separate browser check kept the same 37.4 km route and identical map pixels after a click on open water.

The following numbers cover the scheduling changes and the new foliage. They come from one headless Chromium run per revision on the same kilometre. Each run used 3,738 steps with Jolt enabled. These times cover `World.update` only. Other work on the host can affect results.

| Measured during the drive | First dense release | After scheduling changes | Overgrown street |
| --- | ---: | ---: | ---: |
| Median CPU update | 7.4 ms | 7.0 ms | 7.1 ms |
| 95th percentile | 10.8 ms | 9.9 ms | 10.1 ms |
| 99th percentile | 23.8 ms | 15.7 ms | 19.3 ms |
| Slowest update | 133.0 ms | 109.6 ms | 146.8 ms |
| Updates over 50 ms | 14 | 6 | 11 |
| Tiles first visible inside 150 m | 1 | 0 | 0 |

The overgrown street run had no missing near-ground samples, no missing road and no recoveries. All pending work finished within 470 further updates at rest. That run had more long updates than the preceding run. This can cause visible hitches. The normal Vite build is 812 MiB. The game-only build is 264 MiB and includes all 24 files of the active county release. Both figures describe files on disk.

## Reproduce the checks

The glass and spray changes passed 16 focused test files and both production builds. The [report](checks.json) lists the files and capture settings. For the two direct checks, run `node --test tests/weather-glass-lifecycle.mjs tests/tyre-spray.mjs`.

The previous full suite passed 193 checks on the first run. Five more passed after updating the weather inputs, the camera fixture and the expected geometry of the split Pump Street junction. The [report](checks.json) identifies those reruns. Both production builds include the wind texture.

```sh
node tests/crosstown.mjs
node tests/crosstown-navigation.mjs
node tests/crosstown-overgrowth.mjs
node tests/practical-lighting.mjs
node tests/night-scene.mjs
node tests/pre-rain-dust.mjs
node tests/environment-weather-input.mjs
node tests/road-character.mjs
node docs/audits/high-pass/measure.mjs
PROFILE_SCENARIO=drive-start PROFILE_START_ID=crosstown PROFILE_DISTANCE=1000 PROFILE_PHYSICS=1 PROFILE_PACE_HZ=60 PROFILE_SCENE_TIER=1 PROFILE_DRAIN_UPDATES=4000 node tools/profile-county-streaming.cjs crosstown
PROFILE_SCENARIO=drive-start PROFILE_START_ID=crosstown PROFILE_CAPTURE=target PROFILE_CAPTURE_INITIAL_ONLY=1 node tools/profile-native-drive.cjs hill
```

The streaming run measures CPU work without rendering. The native capture checks WebGPU output. A hardware frame-rate comparison requires repeated drives on the target GPU with the same view, display size and quality settings.
