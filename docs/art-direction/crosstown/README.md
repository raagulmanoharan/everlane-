# Old Crosstown Hill

One kilometre of Mere City, from the shops on Alder Avenue to the water tower on Pump Street. These are in-game WebGPU frames and county map captures. The [street](../references/crosstown.webp) and [rain](../references/crosstown-rain.webp) studies are separate ImageGen references. [Asset sources](sources.json) · [Street audit](../../audits/high-pass/README.md) · [Test results](checks.json)

![Overcast daylight, 22 metres into the avenue](day.png)

![Heavy rain from the same chase camera](rain.png)

![Tyre spray approaching Alder Avenue](moving.png)

The streetlights follow the time of day. The crown of the road sheds water, shallow ruts hold it and the gutter drains at the corners. The tyres, road shader, wet contact sound and spray all sample the same drainage field. The moving shot uses a short scripted throttle input with Jolt physics and the chase camera turned slightly to the side.

## The water tower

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

## Driving and streaming results

Six full passes covered both directions at target speeds of 30, 50 and 60 km/h on dry, damp and wet roads respectively. All 32 corner runs finished without recovery. The map passed 130 start-to-district routing checks. A separate browser check kept the same 37.4 km route and identical map pixels after a click on open water.

The following numbers come from one headless Chromium run per revision on the same kilometre. Each run used 3,738 steps with Jolt enabled. These times cover `World.update` only. Other work on the host can affect results.

| Measured during the drive | First dense release | After scheduling changes |
| --- | ---: | ---: |
| Median CPU update | 7.4 ms | 7.0 ms |
| 95th percentile | 10.8 ms | 9.9 ms |
| 99th percentile | 23.8 ms | 15.7 ms |
| Slowest update | 133.0 ms | 109.6 ms |
| Updates over 50 ms | 14 | 6 |
| Tiles first visible inside 150 m | 1 | 0 |

The final run had no missing near-ground samples, no missing road and no recoveries. All pending work finished within 450 further updates at rest. A tile build near 565 metres still caused a long frame. The normal Vite build is 811 MiB. The game-only build is 263 MiB and includes all 24 files of the active county release. Both figures describe files on disk.

## Reproduce the checks

```sh
node tests/crosstown.mjs
node tests/crosstown-navigation.mjs
node tests/practical-lighting.mjs
node docs/audits/high-pass/measure.mjs
PROFILE_SCENARIO=drive-start PROFILE_START_ID=crosstown PROFILE_DISTANCE=1000 PROFILE_PHYSICS=1 PROFILE_PACE_HZ=60 PROFILE_SCENE_TIER=1 PROFILE_DRAIN_UPDATES=4000 node tools/profile-county-streaming.cjs crosstown
PROFILE_SCENARIO=drive-start PROFILE_START_ID=crosstown PROFILE_CAPTURE=target PROFILE_CAPTURE_INITIAL_ONLY=1 node tools/profile-native-drive.cjs hill
```

The streaming run measures CPU work without rendering. The native capture checks WebGPU output. A hardware frame-rate comparison requires repeated drives on the target GPU with the same view, display size and quality settings.
