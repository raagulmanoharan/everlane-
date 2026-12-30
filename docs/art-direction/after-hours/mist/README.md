# Open Drive · Rain and low mist

[Compare the two in-game views](comparison.jpg)

The daytime curve now pivots at 0.37 scene-linear luminance. The night pivot stays at 0.18. The rain veil builds from 8 to 55 metres. The moving inversion layer has more density and catches daylight close to the ground. The volume keeps the existing 24 steps and shadow taps. Mirrors and direct views use the analytic fallback. Height and slope now modulate distant rock and tree cover. Scattered daylight varies over the ridges with world-space noise. This is an approximation of cloud shadow. The narrow shelf at Keeper Pier uses the existing waterLandmark radius and wave disturbances to estimate breakers between survey samples. The water shader uses the existing bathymetry, wind and ripple spectrum for shallow wave crests. Turf has stronger root shading and variation between clumps. The renderer keeps its original exposure and streaming coverage.

## Stationary Chromium captures

Linux software WebGL2 at 736 × 414. The left column uses the e43aaf1 game code, also present in ded488f. North Meridian uses station 2630, time 13580, rain 0.68 and mist 0.75. Saw Creek uses peninsula-sound index 721, time 13200, rain 0.20 and mist 0.79. Both use the chase camera. The capture rig parked the car at each pose and checked that camera positions agreed within one centimetre.

| Location | Foreground Y | Centre distance Y | Reported draw calls |
| --- | ---: | ---: | ---: |
| North Meridian | 74.5 → 72.2 | 115.5 → 117.0 | 172.0 → 172.0 |
| Saw Creek | 55.2 → 53.9 | 65.2 → 76.8 | 175.0 → 176.0 |

Y is mean 8-bit JPEG luma over rows 240–413 and over the central road and horizon sample at x 330–405, y 142–187. Values are before → after. Draw counts are single-frame samples with streaming active. They do not measure frame rate.

## Keeper Pier

[Chase view](shore.jpg) · [Elevated survey view](tide.jpg)

The water pass uses the existing wave textures and the landmark attribute on the lighthouse basin. The radial estimate is local to the lighthouse. These are stationary captures. They do not test moving reflections. The last surf adjustment was checked here after the road comparison.

## Checks

The game build passed using the existing immutable public assets. The following Node suites passed.

```sh
for suite in postprocessing volumetric-fog fog-streaming-cover xz-fog mood-weather gloomy-weather persistent-wet-weather mobile-weather rain-lighting fog-town fog-town-streets mountain-detail grass-cover grass-blade-profile water-material shore-profile shore-approaches county-water-ownership
do
  node tests/$suite.mjs || exit 1
done
```

Use `?entry=drive&mode=free&route=saw-creek&weather=rain&view=chase` or the `meridian` route to approach these locations. The bookmarks start farther back. MacBook performance, WebGPU, moving night views and phone appearance remain unverified. No story or driving simulation changes.

## Separate film

The Mere County Experiment is a 90-second 1080 × 1920 edit at 24 fps. Low-sample Blender source views use optical interpolation. A separate finishing pass combines a luminance curve and moving, colour-keyed fog. That layer can drift across objects. The game uses its own distance and height calculations. The MP4 stays outside the game build and source branch.
