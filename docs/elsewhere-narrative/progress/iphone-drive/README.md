# West Reach · Black screen on iPhone

The player reported a black screen or graphics error after starting to drive. West Reach served `7f890d4` at the time of investigation. The changes below address memory pressure and graphics loss. The exact cause on the reporting phone remains unknown. PERF09 and QA04 remain open for physical testing.

**Game under test** · `cbc2832` and `8317ecc` on `feat/west-reach-homecoming`, including the county changes at `3dcb9ab`. The results here are from local shipping builds. The West Reach alias still served `7f890d4` when these checks ran.

## What changed

- The [mobile county loader](../../../../src/phone-manifest.js) reads a compact road index and building footprints first. It expands complete records from the local archive as needed, with 32 pages of 32 parcels in cache. There is no new fetch during a drive. The [equivalence test](county.json) covered 31,749 buildings, 959,688 road index entries and 1,168 spatial checks.
- Phone streaming keeps a 7 × 7 active tile window with a retention margin. The tree geometry budget dropped from 64 to 40 MiB, with 14 MiB reserved for close detail. The simulation, road graph, saves and controls are shared with desktop.
- iPhone automatically tries the WebGL 2 canvas with supported floating point colour targets. The compatible path limits the picture to 259,200 pixels, uses a fixed ratio while driving and submits one frame at a time. The follow-up keeps the same drawing buffer through toolbar changes and rotation. CSS fills the screen and the projection follows the visible aspect ratio. The photo finder also uses the displayed size. The image can look softer.
- A connection loss, an exception in the drive loop or a graphics queue that stops responding for 20 seconds of active polling stops the drive and offers a retry. The game attempts a normal checkpoint, releases input and stops the audio. An interrupted drive can select lighter settings on the next load in the same tab. If iOS terminates the process, only the last completed save can be recovered.

## Measurements

| Check | Earlier build | Updated build |
|---|---:|---:|
| Manifest bytes transferred before HTTP compression | 10,218,444 | 12,143,825 |
| Initial county JSON bytes | 66,053,048 | 31,997,976 |
| Three.js tracked resources at drive start, 192 MiB test | 186,030,060 B | 158,453,210 B |
| Chromium at the 128 MiB V8 old-space limit | Tab crashed during view preparation | Reached the road and accelerated |

The mobile archive adds 1.93 MB to the initial transfer. The comparable [memory experiment](heap.json) used `7f890d4` and `3dcb9ab` in Chromium with WebGL drawing suppressed. The 128 MiB stress failure happened earlier than the reported failure. This cap affects only part of the JavaScript heap. It cannot reproduce iOS system memory limits. The Three.js counter excludes browser memory, temporary allocations, video, audio and driver overhead.

The compact manifest has 31,997,001 JavaScript string units, encoded as 31,997,976 UTF-8 bytes.

## Rotation in WebKit

During a drive, the browser viewport changed from 844 × 390 to 844 × 342, then to 390 × 844. On `8317ecc` the [speedometer still read 52 km/h](rotation-before.jpg) while the central half of the screen was [completely black](rotation-before.json). The controls remained visible and the engine kept running. No context-loss notification or browser error occurred.

A [repeat probe](rotation-repeat.json) recorded the same zero brightness and zero variation, then [recovered](rotation-late.jpg) after additional frames. This diagnostic continued after a black frame so it could sample recovery. Its pass flag indicates completion only. The transient failure is distinct from the earlier constrained-heap crash.

Reassigning canvas dimensions clears the visible WebGL image. The [regression test](../../../../tests/iphone-webkit.cjs) checks the composited screen alongside simulation progress. It requires a visible scene at launch, while driving and through toolbar, portrait and landscape changes. A mutation observer records canvas width and height writes, including writes that leave the size unchanged.

On [cbc2832](rotation-after.json) the same drive reached 55 km/h. The 748 × 346 WebGL surface stayed allocated with **zero dimension writes**. [Toolbar](webkit-toolbar.jpg), portrait and [landscape](webkit-landscape.jpg) captures showed the car and wet road. Portrait mean brightness rose from 0 to 84.1 on a 0–255 scale in the sampled area. The game keeps its landscape controls when the screen turns.

| Before at 52 km/h | After at 54 km/h |
|---|---|
| ![Controls over a black image](rotation-before.jpg) | ![The road remains visible through the turn](rotation-after.jpg) |

## Driving checks on `8317ecc`

- [Rendered coastal drive](rendered.json) · The automatic iPhone settings selected WebGL 2 on a new journey in Chromium. With the same 128 MiB old-space cap, touch input steered the car 1,051.52 m. The highest sampled speed was 62.75 km/h. The ratio stayed fixed at 0.8874 throughout. Samples included at most 50 resident tiles and 165.1 MB of tracked resources. No recovery or browser error occurred before the intentional disconnect. [Start](start.jpg) · [First bend](bend.jpg) · [Coast](coast.jpg) · [Exit](exit.jpg)
- [WebKit 26.5](webkit.json) · Linux WebKit with an iPhone 13 landscape profile, local build, no graphics overrides. The first run under concurrent load exceeded the 180-second harness timeout while checking the view. On a separate run with a longer timeout the game reached the menu, started a new journey, skipped the opening, [drove above 50 km/h](webkit-drive.jpg), opened the map and resumed with touch controls available.
- [Recovery](ios-retry.json) · A forced WebGL disconnect at 137 m was followed by Try again and Continue. The game returned within 8.47 m at rest and accelerated again. An [opening interruption](intro-loss.json) left the [retry button](notice.jpg) reachable. These two tests omitted drawing. The rendered kilometre also forced graphics loss and verified pause, saved position, hidden controls and audio shutdown.

## Phone regression suite

[20 phone checks](phone.json) and [16 entry checks](entry.json) passed again on `cbc2832`. The entry tests use simulated browser capabilities. [Earlier drive](compact-kilometre.json) and [automatic recovery](continue.json) record the intermediate build before iPhone selection became automatic.

## Repeat locally

Use a game build, Playwright with its WebKit browser and Chromium. Set `CHROMIUM_PATH` if Chromium is outside `/usr/bin`. Run sequentially on software graphics.

```sh
npm run build:game
node tools/run-checks.mjs phone
GAME_DIST=dist-game node tests/mobile-entry.cjs
TEST_OLD_SPACE_MIB=128 node tests/phone-road-run.cjs --render --kilometre
node tests/phone-road-run.cjs --retry
node tests/phone-road-run.cjs --intro-loss
node tests/iphone-webkit.cjs
```

## Still to verify

Run the same coastal departure on the affected iPhone. Check the first acceleration after both watching and skipping the intro. Drive through bends into a town, switch camera, open the map, rotate, background the browser and resume. Record the iOS version, browser, available memory, thermal behaviour, visible error and checkpoint if interrupted. Software rendering here gives no estimate of iPhone frame rate.
