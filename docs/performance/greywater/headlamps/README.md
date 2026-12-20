# Dipped headlights in mist · West Reach

[Greywater Coast](../README.md) · [Previous water correction](../coast/README.md) · [Lamp profiles, frame counts and WebGPU light measurements](comparison.json)

The old headlights put most of their light on nearby pavement and high branches. Watch the centre line just above the sedan's roof and the posts along the right rail. In the cabin, look beyond the nearest stripe to where the road climbs away.

| Game camera | Before · 3091c40 | Revised · aea77da |
| --- | --- | --- |
| Night · chase | ![Short patch of light at night](before-night-chase.jpg) | ![Warm dipped beam reaches up the lane](after-night-chase.jpg) |
| Night · cockpit | ![Original windscreen view](before-night-cockpit.jpg) | ![Road ahead from the driver’s seat](after-night-cockpit.jpg) |
| Heavy mist | ![Old lamps in mist](before-mist-chase.jpg) | ![Dipped fan in mist](after-mist-chase.jpg) |
| Daytime rain | ![Original daylight rain](before-rain-chase.jpg) | ![Same scene with automatic dimming](after-rain-chase.jpg) |

Local in-game captures used the same Greywater road station, automatic lamp controls, weather presets and camera mounts at 800 × 450. Raindrops and wet reflections can differ slightly between runs. The second night view is a real camera switch. Full power is 1 and the rainy daylight setting falls to 0.364.

## How the beam changed

The original outer lenses remain at 0.704 m in the model. Reducing the dip from 2.5% to 1.2% moves the centre of the optical axis from 28.2 m to 58.7 m down a level road. Actual visibility varies with suspension, grade and weather. The 155 m falloff limit is unchanged.

A brighter centre sits inside the broad reflector pattern. The upper edge fades above the lane to keep stray light out of the trees. The same shape follows car pitch and roll in Three.js surface lighting, fog, dust and the reduced-effects fallback. The headlights keep the original halogen colour. The scattering pass uses the fog already present, limiting the brightest near-lens samples over about a car length. The car adds no new lights, cones, textures, scene renders or shadow maps.

| Level asphalt at full power | Before | Revised |
| --- | ---: | ---: |
| Centre-line illuminance at 3 m | 64.77 lx | 63.41 lx |
| At 20 m | 0.307 lx | 2.560 lx |
| At 40 m | 0.038 lx | 0.327 lx |
| At 60 m | 0.011 lx | 0.093 lx |

These are calculations using the model lens positions, the assigned candela curves, cosine incidence and Three.js distance attenuation before fog and camera exposure. They do not estimate stopping distance.

## The road between fog samples

The first lighting pass at 9386eb4 revealed horizontal stripes, spaced about 4.6 pixels apart. On a receding surface, neighbouring samples can be metres apart. The previous filter sometimes treated the intervening road as an isolated foreground object and used an estimate without headlamp light.

At aea77da the filter checks whether the four existing fog taps predict the visible surface's depth by interpolating inverse depth. If they agree, the beam blends across the road. If they disagree, the original edge-aware weights still protect the foreground.

A separate WebGPU coverage check sent the same unit light through each row from 6–24 m on a level test surface. The lowest contributions were 0.009 and 0.047 at the two camera heights with the original filter. Both minima reached 1.0 after the change. A simulated two-metre foreground edge received zero background contribution in both views.

## Checking the light in the air

A separate WebGPU test used the fitted car lights and a neutral wall at 36 m with a horizontal floor. The camera measured the red channel in the linear fog buffer with the lamps on and off. Summing absolute differences isolates scattered light from changes in wet asphalt and tone mapping.

| Test camera | Earlier sum | Revised sum | Ratio |
| --- | ---: | ---: | ---: |
| 1.32 m observer | 14.43 | 39.33 | 2.73× |
| 2.00 m observer farther back | 3.98 | 14.20 | 3.57× |

One failed bulb left half the light. Two failed bulbs, or a wall between the observer and both lamps, gave zero difference from the unlit buffer. A repeated static sample matched exactly. Fog transmission was unchanged. This tests camera depth clipping. The existing lights do not cast independent shadows behind other objects.


## Workload and live check

| Matched view | Draws before / after | Triangles before / after | Render targets before / after | Renderer allocation before / after |
| --- | ---: | ---: | ---: | ---: |
| Night chase | 411 / 411 | 1,339,179 / 1,339,179 | 26 / 26 | 618.15 MiB / 618.01 MiB |
| Night cockpit | 718 / 718 | 3,305,501 / 3,305,501 | 28 / 28 | 620.86 MiB / 620.73 MiB |
| Heavy mist | 411 / 411 | 1,341,573 / 1,341,573 | 28 / 28 | 620.67 MiB / 620.53 MiB |
| Day rain | 410 / 410 | 1,340,293 / 1,337,899 | 28 / 28 | 620.67 MiB / 620.53 MiB |

The renderer's allocation counters include streamed resources. Small variations in texture residency in a single snapshot are not evidence of memory savings. The camera positions matched within 5 mm. All four pairs used the same automatic lamp levels and volume settings.

The filter is shared with the rest of the scene. I checked the [first rock cut](rock-cut.jpg) at 960 × 540 again to catch a return of banding in the water. The peak after optics was 0.00094645, matching the [previous corrected value](../coast/README.md) and below the 0.003 limit.

The [West Reach preview frame](preview.jpg) shows the normal Free Drive start at Greywater. A fresh browser followed the shared preview link, received HTTP 200, loaded the game and wet asphalt resources and entered chase view with daylight 0, weather 0.83 and lamp level 1. This is the normal lane spawn. The comparison above centres the car on the road for repeatable tests. Holding W moved the car 0.19 m between frames 3 and 11 while the lamps remained at level 1. This check covers input and lighting at launch. It does not cover a sustained drive.

The pilot retains the six-slot volume budget, 24 integration steps and existing fog resolution. More arithmetic per illuminated pixel and a vehicle-relative up vector replace the round beam. All emitted JS chunks together grew from 1,306,106 to 1,306,556 gzip bytes. The desktop chunk set grew from 1,072,260 to 1,072,707. The correction to the depth filter accounts for 57 of the additional 450 compressed bytes across all chunks.

The adapter here was Chromium SwiftShader. Parallel software rendering prevents a reliable FPS or startup comparison. Check moving hill crests, sign glare, wet curves and hardware frame pacing on a supported desktop before closing ART10.

## Reproduce

Run from the repository root with Chromium and Playwright available. The four camera views use a local in-memory build. The WebGPU probe uses the actual fitted geometry with a simple floor and test wall. The older control used the same probes against the rendering modules at 3091c40. The test for side spill now compares absolute candela outside the main cone. The weather regression reads the current GPU rain drift and the AgX film settings. The game's automatic lamp controls, weather, exposure, lens colour and physics are unchanged.

```sh
node tools/greywater-review.mjs artifacts/lamps --lamps
node tests/headlamp-render.mjs
node tools/narrative/bench-build.mjs west-beams
for check in headlamps crash-damage light-dust volumetric-fog xz-fog volume-light-selection \
  postprocessing mirror-shadow-reuse photography night-scene local-lighting practical-lighting \
  environment-weather-input gloomy-weather mood-weather mobile-weather wet-reflections \
  persistent-wet-weather performance-policy greywater-policy precipitation-transitions
do
  node "tests/$check.mjs" || exit 1
done
```
