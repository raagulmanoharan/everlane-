# North Meridian · Observatory drive

[Play the route](https://everwild-exploration.vercel.app/?route=meridian&view=chase)  ·  [Play with FPS, peak frame time and stall count](https://everwild-exploration.vercel.app/?route=meridian&view=chase&stats=1)

The first climb feels most convincing when the next stretch of road appears across the hollow. The second strong moment is the change from low cloud to open sky. The long stretches of identical rail, the sharp transition to the summit plateau and the uniform service hall still make the hill feel built from a kit.

## What changed

The most distracting fault was at 1,139 m. Thin tree and cable silhouettes could miss all four depth samples used to reconstruct the fog. The fallback then drew them through the cloud. It now measures how far their own sightlines travel inside the same cloud layer. Close objects retain their contrast. In the left-hand patch of mist, the number of isolated high-contrast pixels went from **572 to 0**. The check compares each pixel to its 5 × 5 neighbourhood median in the original PNG (absolute 8-bit luma difference over 15, 70 ≤ x < 425, 80 ≤ y < 228). That patch remained clear in the next three consecutive frames. This measure only counts speckles in that patch.

Grass clearance now includes the bent blades and the slope. Previously a plant with its roots off the road could hang over the white line. The three power lines follow each pole’s crossarm around bends. A continuous tube replaces 12 capped cylinders per line per span. Fern and rock visibility now uses the nearest part of each group. A fern fades out before the group is removed.

## Route checks

* From the public scenic start, the car reached the arrival court in **128.2 seconds** of simulated driving. It covered 2,138.0 m on a 2,139.6 m route, with no recovery or wheel contact loss in 7,689 physics steps. The largest deviation from the target lane path was 1.01 m.
* 99,957 ground checks on the line from chase camera to car gave at least 1.65 m of clearance. This line hit none of the 3,514 guardrail faces or 38 solid roadside fixture boxes checked. The route test also checked 73,032 pavement points. Minimum clearance above the triangulated terrain was 4.1 cm. All 111 conductors cleared the road by at least 5.28 m.
* The observatory model joined the scene after 1,132 m and stayed through arrival. The closest new terrain tile during the drive was 220 m from the car. No missing road, late tile or missing tree representation was recorded in the separate profiles. Of 13,975 tree observations on the first patched pass, 11,349 used a distant stand-in. A stand-in can still look different when the full tree takes over.
* Two public versions were driven in a fresh Chromium session each. Runs used the game’s Jolt simulation with steering, throttle and brakes, following a lane trace at 60 steps per second. No car teleports or checkpoint spawns. WebGPU ran in software. To make the full drive feasible the camera, world, controls and streaming advanced continuously, with full shading and cloud refresh only at capture points. The 960 × 540 images use the game’s completed render target without HUD. Motion history was reset across skipped draws. These are independent drives and the lighting and position can differ slightly.

## CPU streaming results

Three isolated sweeps per revision at 6,422 positions each used the same path, world, worker configuration and profiler. These are timings of the browser’s world update, excluding physics, rendering and display. They cannot establish GPU frame rate. Average CPU work fell about 13%. Rare long stalls remain and the 99th percentile increased slightly.

| Measurement | Original | Live |
|---|---:|---:|
| Mean | 2.47 ms | 2.16 ms |
| Median | 2.7 ms | 1.9 ms |
| 95th percentile | 5.0 ms | 5.0 ms |
| 99th percentile | 6.0 ms | 6.3 ms |
| Updates over 16.67 ms | 22 of 19,266 | 12 of 19,266 |
| Updates over 33.33 ms | 10 | 6 |
| Slowest update | 120.4 ms | 111.0 ms |

During the separate public drive, 8 of the 7,671 steps between screenshots took over 50 ms to simulate and prepare. The slowest took 98.8 ms. The software renderer and capture harness affect these times. They are excluded from the matched sweeps above.

The smaller average comes with less repeated work for road clearance and terrain heights. Distant shrub tiles can also join or leave the scene without re-uploading nearby shrubs. The stalls varied in location across runs. The worst patched update was near 1,726 m.

[Individual runs, timing spikes and route checks](measurements.json) · [Game revision](https://github.com/raagulmanoharan/everlane-/commit/8cac2dad8cd62a101ec0593f3b032b086a2c2550)

To reproduce the browser CPU sweep from the project root, run the following with Chromium and Playwright available. Use the same profiler with `PROFILE_PROJECT` set to a checkout of `4a8bfbb` for the old build.

```sh
PROFILE_SCENARIO=drive-start PROFILE_START_ID=meridian PROFILE_DISTANCE=2140 PROFILE_STEP=0.333333 PROFILE_CPU_TRACE=1 node tools/profile-county-streaming.cjs meridian
node tests/hill-pass.mjs
node tests/meridian-ascent.mjs
```

## Fourteen views from the chase camera

Each pair shows the old version on the left and the new public build on the right. Select an image to see it at capture size. The WebP copies below have been compressed for browsing.

### 12 m · Forest entrance

| Before | Live · 29 km/h |
|---|---|
| ![Earlier view of forest entrance](before-0012.webp) | ![Updated view of forest entrance](live-0012.webp) |

Dark tree trunks frame the first stretch well. Even gaps in the canopy and the continuous rail make this feel more managed than abandoned.

### 286 m · View across the hollow

| Before | Live · 75 km/h |
|---|---|
| ![Earlier view of view across the hollow](before-0286.webp) | ![Updated view of view across the hollow](live-0286.webp) |

Look left for the next leg of the climb. Seeing the retaining wall across the hollow gives the hill its scale. The long wall could use more variation.

### 466 m · First hairpin

| Before | Live · 58 km/h |
|---|---|
| ![Earlier view of first hairpin](before-0466.webp) | ![Updated view of first hairpin](live-0466.webp) |

The wire spans follow the angled crossarms now. The verge meets the road behind the paint instead of growing through the lane.

### 594 m · Exposed traverse

| Before | Live · 55 km/h |
|---|---|
| ![Earlier view of exposed traverse](before-0594.webp) | ![Updated view of exposed traverse](live-0594.webp) |

The change from wet shade to open sky reads clearly. Thin cables can still look broken at a distance, especially at this capture resolution.

### 807 m · The next shelf

| Before | Live · 58 km/h |
|---|---|
| ![Earlier view of the next shelf](before-0807.webp) | ![Updated view of the next shelf](live-0807.webp) |

The wet road catches the low sun. The far trees and the line over the bend are easier to read after the fog correction.

### 923 m · Entering low cloud

| Before | Live · 58 km/h |
|---|---|
| ![Earlier view of entering low cloud](before-0923.webp) | ![Updated view of entering low cloud](live-0923.webp) |

Watch the skyline to the left of the poles. The scattered highlights in the old view came from thin surfaces missing the surrounding cloud.

### 1,139 m · Inside the fog bank

| Before | Live · 60 km/h |
|---|---|
| ![Earlier view of inside the fog bank](before-1139.webp) | ![Updated view of inside the fog bank](live-1139.webp) |

Compare the empty space over the left rail and the grass below it. The corrected cloud hides distant branches while the road and the nearby pole stay legible.

### 1,277 m · Climbing out

| Before | Live · 65 km/h |
|---|---|
| ![Earlier view of climbing out](before-1277.webp) | ![Updated view of climbing out](live-1277.webp) |

The tree line on the right now recedes in layers. Fine wires are still near the pixel limit.

### 1,494 m · Upper woodland

| Before | Live · 75 km/h |
|---|---|
| ![Earlier view of upper woodland](before-1494.webp) | ![Updated view of upper woodland](live-1494.webp) |

Tall trees shelter the turn. Ground cover holds farther into the bend, though repeated tree shapes and bare ground beneath them are still apparent.

### 1,662 m · Above the trees

| Before | Live · 73 km/h |
|---|---|
| ![Earlier view of above the trees](before-1662.webp) | ![Updated view of above the trees](live-1662.webp) |

Exposure opens up quickly. The highway-like rail continues into the high ground, where a less uniform treatment would help.

### 1,826 m · Summit light

| Before | Live · 68 km/h |
|---|---|
| ![Earlier view of summit light](before-1826.webp) | ![Updated view of summit light](live-1826.webp) |

Low sunlight wraps around the wet bend. Its reflection is strong enough to wash out some of the surface detail.

### 2,000 m · Observatory approach

| Before | Live · 73 km/h |
|---|---|
| ![Earlier view of observatory approach](before-2000.webp) | ![Updated view of observatory approach](live-2000.webp) |

The dome is a clear destination. The change from woodland to open plateau still feels abrupt.

### 2,090 m · Instrument hall

| Before | Live · 52 km/h |
|---|---|
| ![Earlier view of instrument hall](before-2090.webp) | ![Updated view of instrument hall](live-2090.webp) |

The dome has a convincing sense of weight. Repeated bays on the large shed to the right feel too clean and uniform.

### 2,136 m · Arrival court

| Before | Live · 14 km/h |
|---|---|
| ![Earlier view of arrival court](before-2136.webp) | ![Updated view of arrival court](live-2136.webp) |

The sedan has reached the observatory. The apron still looks flat, with too little variation in drainage and maintenance wear.
