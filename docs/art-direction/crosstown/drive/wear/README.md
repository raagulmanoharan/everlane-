# Old Crosstown Hill in late season

[![The avenue at driving speed](approach.png)](approach.png)

[Stopped outside the shops](start.png) · [Driver’s seat](windscreen.png) · [12 seconds of engine and tyre audio](drive.mp3) · [Test results](after.json)

These are 1088 × 612 in-game WebGPU frames from [cc7eac4](https://github.com/raagulmanoharan/everlane-/commit/cc7eac43e065517a14643477471fe03d486c773a). The moving views use the same simulation step, 436, at 60.4 km/h. The [abandonment study](../../../references/crosstown-abandoned.webp) is an ImageGen reference.

## What changed along the avenue

| Earlier pass | Problem at driving height | Change |
| --- | --- | --- |
| [Original street](../approach.png) | Runs of nearly identical street trees. Distant branches could retire before the close mesh finished appearing. | Preserve all 124 root positions. Mix ash, oak and aspen on both sides. Hold the intermediate mesh until its replacement has faded in. |
| [First tree pass](approach-interim.png) | The roadside looked sparse. The grass loader discarded the original tuft geometry. | Use the existing EZ Tree glTF tufts, irregular patches of tall and trampled grass, and a smaller pool of detailed blades below the camera. |
| [Greener pass](https://raw.githubusercontent.com/raagulmanoharan/everlane-/d66f023585d6d4a3f5fbf45d0679d82f79f69c31/docs/art-direction/crosstown/drive/wear/approach.png) | The trees still looked tended. Bright ivy stood out on shutters. | Older oaks and ash spread further over the street. Exposed leaf clusters turn brown, seed heads dry to straw, and the ivy darkens. Shade retains some olive. |

The [official EZ Tree reference](https://eztree.dev/og-image.png) shows the leaf and branch detail. The live demo stalled during WebGL initialization here. The game uses the [existing EZ Tree library and textures](../../../EZ-DEMO-FIDELITY.md). The clearance check found a branch at 3.96 m in an early version. After adjusting the first fork and growth angle, the lowest vertex over the road was **4.31 m** across both tree detail levels. Ground plants cleared the asphalt by at least 10.7 cm including simulated movement.

The road now has irregular repairs and worn wheel paths. Fog builds more slowly near the car. The fog renderer blends between depth samples at high-contrast edges such as branches and poles. Three stills cannot establish how often shimmer occurs in motion.

## Repeating the drive

Use a WebGPU-capable desktop browser with hardware acceleration. Start `npm run dev` and open `/?route=crosstown&view=chase&stats=1`. Drive with WASD or the arrow keys. B brakes, Space applies the handbrake and C switches between chase and cockpit.

```sh
npm run eval:drive -- --label crosstown
node tests/crosstown-overgrowth.mjs
node tests/touring-audio.cjs
```

The first command runs the camera and road probes, then the kilometre on Jolt with the actual map and streaming workers. It finishes with a separate Chromium WebGPU run and writes the frames under `artifacts/performance/views-crosstown`. For a subsequent change on the same machine and driving tune, append `--against docs/art-direction/crosstown/drive/wear/after.json`. Use `--native` on a hardware WebGPU desktop to collect real frame intervals. Use `--traceCPU` separately for diagnosis.

## What the measurements cover

| Measurement | [Original](before.json) | [Greener pass](grove.json) | [Late season](after.json) |
| --- | ---: | ---: | ---: |
| Median world update, ms | 6.2 | 5.2 | 5.2 |
| 95th percentile, ms | 9.8 | 8.6 | 8.0 |
| 99th percentile, ms | 20.5 | 21.4 | 16.1 |
| Slowest update, ms | 108.2 | 179.1 | 125.3 |
| Updates over 16.67 ms | 51 | 56 | 35 |
| Updates over 50 ms | 9 | 10 | 5 |
| Most tree jobs pending | 82 | 27 | 18 |
| Peak tree geometry pages, MiB | 315 | 318 | 292 |
| Updates to finish work after stopping | 1,113 | 1,142 | 1,323 |
| Triangles, chase while driving | 1,868,138 | 1,739,365 | 1,763,431 |
| Draw calls, chase while driving | 620 | 605 | 617 |

Each column is one paced CPU test with the profiler disabled and a separate software WebGPU capture. The original uses the previous driving tune at 57.9 km/h in the moving views. The later runs reached 59.1 and 60.4 km/h at step 436 with the same forward tune. The [strict comparison](comparison.json) flagged both moving views because the speed difference exceeds the 0.5 km/h tolerance. Treat triangle and draw counts as scene samples. The cameras are at slightly different road positions. The final [reverse adjustment](https://github.com/raagulmanoharan/everlane-/commit/6a387880d37373f31e1fd1206ee796e1a81f0b5f) only affects negative throttle.

**Frame pacing.** Tree workers now prepare the GPU attribute layout in advance. The ordinary geometry page limit fell from 8 to 4 MiB. Smaller uploads reduced peak memory and the number of stalls here, with more updates needed to finish background work. The worst update still took 125.3 ms. Worker scheduling varies, and these CPU timings exclude drawing. With other checks running, the final software capture recorded a 3.74-second first-draw task. The previous pass took 1.94 seconds on that task. The cockpit also required 896 draw calls, up from 859 in the original. Startup still has long pauses. Hardware FPS remains unverified.

**Streaming.** Every sixth simulation step, the test checks planned street trees in a forward cone out to 110 m. All 124 trees were covered across 7,446 samples. In 128 samples only a distant image was available. No previously visible 3D tree reverted to the image and none lost both representations. This tests residency, so it can miss a brief shader or opacity issue. The nearest newly published tile was 169.7 m away. There were no missing ground or road samples and no car resets.

**Road and camera.** All 6,638 paint probes hit the pavement. The opening frame had 0 empty rows in the 190-row yellow marking check. The orbit sweep covered 300 positions and nine shopfronts with no recorded obstruction. Motion was checked at 30, 60 and 120 Hz.

## How the car was tested

Jolt Physics already runs the four wheels and gearbox. The changes adjust spring and damper response, axle roll stiffness, centre of mass, steering rate and brake pressure. The browser [audio recording](drive.mp3) runs that drivetrain on a flat test surface, switching to the cabin at eight seconds. Tone.js loads after interaction and mixes GiocoSound BMW 120d cabin and exterior recordings at four engine speeds per view. Above 2,550 RPM the upper recording is pitch-shifted. [Audio results](audio.json) include five gear changes, peak level, and pause and resume checks.
