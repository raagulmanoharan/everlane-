# Weather on the road

Open Drive · feature branch `feat/mere-county-after-hours` · baseline `ef8fba5`

[Visual reference only](reference.png) · [Drive and shader checks](checks.json) · [Performance samples](probe.json)

The brief was a quieter road surface, a visible harbour light and more varied ground under the tyres. The reference informed the materials and the light. No reference imagery is loaded by the game. The photographs here use the car cameras in Chromium, on Linux software graphics, with scripted locations and times. The map captures use the game's map controls. There was no human drive or MacBook measurement. The game entry point in the distribution is `game-Drkgjhn4.js`.

## In motion

[Watch the 12.2-second capture](drive.mp4) · [Wheel samples, package and video checksums](playback.json)

Wet clay at 0.0 s, loose gravel at 2.9 s, the harbour bend at 5.8 s and the stationary car at 8.5 s. These are four cuts of actual game output, captured silently at 20 frames per second of simulation with 60 Hz physics. The camera starts at a specified road position with an initial velocity on the moving shots. This is not a wall-clock performance recording. No images or light effects were composited over the game.

![Actual gameplay after correction. The first row shows the approach and the second row shows the beam high above the quay](lantern.jpg)

The packaged [game revision 318b8a6](https://github.com/raagulmanoharan/everlane-/commit/318b8a691e890dc12e9bc08021534cd5c4adebd4) passed a separate Chrome run. Drive opened, the car took input, all 19 places were available, a route to Blue Hour Baths opened the local survey, and Escape returned to driving. The zip contains 1,161 entries and a local launch guide. The full-frame mist correction was rechecked after finding a thin missing triangle in an early sweep.

## Reading the county

Press Escape, choose Places, select a stop and choose Approach. The gold line follows the planned route. Drag to pan, scroll or pinch to zoom and press 0 to return to the county. All 19 public stops are available from the start. Minor service roads remain unlabelled.

![In-game map after changes. County relief, Lantern Quay, North Meridian and Crosstown Hill](relief.jpg)

At county scale the original oblique Blender render supplies the relief. Local views use the surveyed elevation, shoreline, vegetation and buildings, with a fixed viewing angle. The same elevation transform positions ink and translates pointer input back to the road. Symbols, roofs and trees are simplified. The map does not support free orbit.

The map tests covered 19 stops at three sizes, 24 connections, 12 parking spurs, seven unlisted yards and five lay-bys. Browser tests selected and cancelled routes using mouse and emulated touch. The terrain renderer retains at most three grids, releases its raster one second after closing and caps the shading work near 665,000 pixels. The peak in 57 sampled approach views was 4,679 queries to the coarser model.

![In-game map. Before above, after below. Moving the label clears the through road at the baths](touch.jpg)

## Approach clearance

![Actual gameplay. Stillwater and Hollow Relay before on the left and after on the right. The bottom row shows two successive views of the lighthouse entrance after repair](access.jpg)

At Stillwater a second row of beams crossed the receiving lane. At Hollow Relay the first utility pole stood in the lane. Both are gone. The main lighthouse turn had a guardrail intruding about 75 cm into the mouth. The sign, break in the edge paint and rail ends now agree. The outer protection remains. The pump hall has 60 cm more clearance at its doors and the Greyhaven wall follows the widened apron.

The geometry audit checked 12,207 wall and barrier segments, 1,673 fixture or collision boxes, 22 regional openings and seven service yards. Automated Jolt runs covered the three affected campuses and their adjoining roads in both directions plus ten lay-by drives. The 17.47 km of prescribed routes had no impacts, scrapes or recoveries. The campus and adjoining-road fixtures each recorded one emergency collision build per run. The lay-by runs recorded none. These are controlled tests of particular routes, not a guarantee for every steering angle.

## Roads and destinations

![Actual gameplay before on the left, after on the right. Wet main road, Winter Conservatory, Hollow Grove and Sad Hill](surfaces.jpg)

The old patch masks changed colour, roughness and reflection together. A more continuous binder now shows wear mainly through the gloss. The near road uses two fewer packed texture reads. The close verge still shows fine aggregate. Wet earth collects water in broken tracks. Small, irregular stone fragments share the unsealed road material and sit on its actual triangles, capped at 196 per material per tile. There is no change to wheel grip, suspension, collision height or the road graph.

The conservatory keeps its detailed entrance against a simpler set of wings. The reservoir trades a line of closely spaced posts for a low parapet and rail. The relay dishes have fewer ribs, and parking bays lose orphaned furniture. The last bends now use the same formed rails or timber sections as the roads they join.

## Light and weather

![Actual gameplay. After, wet clay above and loose gravel below](tyres.jpg)

![Actual gameplay detail. First-pass clumps on the left, wet highlights on the right. Two matched frames](mud-detail.jpg)

The lantern follows the physical light position, the paired rotating beams and the existing power circuit. The compact renderer draws the lens and two soft mist lobes in a single depth-tested draw. Desktop uses the same lens with its existing volumetric integration. The camera can see the lens on an overcast day. A twelve-second revolution gives two sweeps per turn.

Wind varies between rain cells, driving foliage and loose roadside fines. The car throws clods on wet soil, with stone and windblown dust on gravel. Emission requires loaded, rolling wheel contacts. Reverse and mixed surfaces use the measured travel of each wheel. The wake uses a fixed pool of 180 particles with 8,640 bytes of instance attributes and one additional draw only while active. It fades without leaving permanent ruts or vehicle stains.

![Isolated WebGPU tests, off on the left and on on the right. Contact shadows above and backlit foliage below](lighting.png)

Desktop ambient occlusion reconstructs position at the sampled depth texel's centre. This removed striping on a flat test surface. The two half-resolution RG16F targets use 3.96 MiB together at the 960 × 540 cap, down from 7.91 MiB. The twelve taps and two draws are unchanged. Compact mode keeps its lower-cost material shading and omits the desktop screen-space pass.

Thin-leaf subsurface scattering is approximated with the shadowed sun, leaf exposure and view direction. Broadleaf foliage, conifers, understory and grass have different responses. Snow reduces transmission. This is a plant lighting approximation. Solid road, stone and metal surfaces remain opaque.

The Chromium WebGPU test rendered the same plain floor, contact scene and four plant samples with and without each effect. At 512 × 288 the false shading on the plain floor fell from 27,101 affected pixels in the first candidate to zero. Contact shadows still darkened 28,126 pixels. Backlit plant samples became brighter. Front-lit controls were identical. This fixture uses SwiftShader and is separate from the compatibility-mode gameplay photographs.

## Performance and review

The [raw samples](probe.json) compare the original and a candidate before the last lens, sign, rail and wet-clod adjustments. Four warm frames at each of seven poses were read back at 864 × 486. These measurements include synchronization on a shared software-rendering host. They cannot predict a MacBook frame rate.

| Measure | Baseline | Candidate |
|---|---:|---:|
| Median render plus readback | 655.8 ms | 499.9 ms |
| P95 | 1,577.1 ms | 1,200.3 ms |
| P99 | 1,671.7 ms | 1,661.3 ms |
| Samples above 100 ms | 28 of 28 | 28 of 28 |
| Median draws | 173.5 | 174 |
| Median submitted triangles | 400,400 | 403,032 |
| Peak texture count in sample | 240 | 246 |
| Peak geometry count in sample | 457 | 459 |

The highway and cinema samples took longer while the other five medians fell. Small sample size, concurrent jobs and differences in streaming make the timings inconclusive. Texture counts do not measure texture bytes. Hardware frame pacing, long-session memory and real touch performance remain unverified.

An independent agent reviewed stills without code or the brief. It found the main lanes clear and identified a hard edge in the mist, flat rails near the sites, a distant sign that was difficult to read and a label on top of a road. These prompted a new beam profile and triangle check, formed rails, larger two-line lighthouse lettering and adjacent-road checks for the map labels. The harbour apron is a stopping place. The pedestrian pier remains closed to cars. Grass still reaches the extreme shoulder in places. The fixed viewing angle can make a crossing look like a junction.

A fresh agent reviewed the corrected images. It could read the lighthouse arrow, follow the bend and identify the parking route on the phone. No obstacle was visible across a lane. It still found the small lettering hard to read and the left turn harder to distinguish on wet pavement. The cabin pillar can partly mask the sign as it leaves frame. On the gravel road the timber rails repeat, and the bright reflections in two dirt ruts can resemble paint in a still. The light demonstration starts over the centreline to hold the beacon in view. The parking label and the name of the approach road may differ.

One extra camera survey jumped to the grass outside the driving corridor at Stillwater, triggering vehicle recovery during the subsequent teleports. Those frames were excluded. The timing samples precede that jump. Driving footage uses separate fresh runs with wheel contacts checked.

## Reproduce

Run `npm run build:game` and serve `dist-game` over HTTP. The game relies on HTTP asset loading. Use `?graphics=safe` to request compatibility rendering.

```sh
node tests/approach-clearance.mjs
node tests/arrival-driving.mjs
node tests/arrival-campus.mjs keeper_pier reservoir_steps relay_garden
node tests/arrival-campus.mjs --mainline
node tests/approach-chart.mjs
node tests/driving-surveys.mjs
node tests/open-road-chart.mjs
node tests/loose-aggregate.mjs
node tests/tyre-debris.mjs
node tests/tyre-spray.mjs
node tests/local-lighting.mjs
node tests/mood-weather.mjs
node tests/postprocessing.mjs
node tests/light-transport.cjs
```

The browser checks need Chromium and Playwright. The lighting test uses an isolated WebGPU fixture. The full set of focused regression checks and the individual driving records are in [checks.json](checks.json).
