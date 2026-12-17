# North Meridian · The cloud pass

See the [live observatory drive review](live-drive/README.md) for 14 before-and-after views, measured clearances and CPU timing results. The images below document the original route.

Choose **Scenic drives → North Meridian** or open `/?route=meridian&view=chase` on the running game. Press **C** for the driver’s seat. Around 275 m in, as the car tips over the first crest, look left. The dark wall across the hollow carries the road you are about to drive.

![The next leg crosses the slope to the left above the wet road](hollow.webp)

The inspiration was the climb from Adivaram towards Lakkidi on [Thamarassery Churam in Kerala](https://www.keralatourism.org/destination/thamarassery-churam-unique/715/). The real pass has nine hairpins over about 14 km. The fictional road borrows the way its bends stack up across wooded slopes and disappear into mist. Three bends fit the shorter drive to Mere County’s observatory.

## Reading the hill

![North Meridian route and elevation profile calculated from in-game geometry](profile.webp)

The scenic start is at 108.4 m. The road gains about 151 m and gives back 5.5 m in two short descents before reaching the observatory at 253.8 m. The steepest climb is 7.89%. Continue through the instrument hall to descend the other side, with two short climbs on the way back to the highway.

### First hollow · 0.28 km

The lower road crosses a dip. Looking up, the line of the parapet leads back along the next slope. The ground falls away between these two roads. Tall trees grow in groups around the ends of the hollow, leaving the view open through the middle.

![The same view through the windscreen from the driver’s seat](driver.webp)

### Above the third hairpin · 1.29 km

A drifting cloud layer sits near 195 m. The car enters the mist, crests briefly, dips back into it and climbs out. About 450 m of road is deep in cloud in this sample. The exact crossing changes with time. Near the car, the lights still pick out the wet road and the rails.

![The sight distance shortens inside the cloud bank](vapour.webp)

### Upper shoulder · 1.84 km

![The road climbs clear on the approach to the observatory](clearance.webp)

These are WebGPU captures at fixed locations in the game, with wet weather held constant for comparison. The [ImageGen reference](concept.webp) is a separate design study.

## How to check the drive

- Run `npm run test:hill-pass` to check the terrain, camera sightlines, cloud transitions, road grades and timed physics drive.
- Run `node tests/connected-campus-driving.mjs` to drive the entire 6.62 km connection in both directions.
- With Chromium and Playwright installed, run `node tools/capture-headlands.cjs hillride hollow vapour driver clearance` to reproduce the four views in `artifacts/headlands/hillride`.

| Check | Measured result |
| --- | --- |
| Wet climb from rest | 126.37 s at 60.95 km/h mean speed |
| Vehicle stability | Zero recoveries, no airborne frames, four wheels in contact at the finish |
| Tracking | 0.77 m or less from the target line on the timed climb |
| Terrain sightlines at 276, 596 and 916 m | 159, 135 and 120 m of upper retaining face visible respectively, at distances of 158–204 m |
| Full connection | Both directions completed, including the hall and the east descent |

The sightline test casts from 1.3 m above the road to points 4 m down the upper retaining face. It checks terrain obstruction. The captures show how trees, railings and weather affect the actual view.

The previous timing check allowed 60–120 seconds. The new three-hairpin drive took six seconds longer than that upper limit. Its regression window is now 105–135 seconds, with the same 21 m/s cruise speed, 3.5 m/s² cornering limit and 2.6 m/s² braking limit.

The cloud effect reuses the existing volumetric pass, its moving 3D noise and its lighting samples. It adds no render targets. There are six local cloud zones across North Meridian, Crescent Water and four other upland passes. Software WebGPU was used to verify the images and production startup. Frame rate on a physical GPU remains unmeasured.
