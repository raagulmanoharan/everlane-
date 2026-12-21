# West Reach · Crashes after setting off

Game revision `7f890d4`. The report concerned a crash after driving began. The prior West Reach test reached 8.84 km/h and stopped before the first bend. These checks extend the distance covered, measure memory and exercise the failure path. The original device, browser and symptom remain unconfirmed.

## What changed

The previous build expanded all pavement into one large array and decoded full-size car and driver images on phones. The mobile build now keeps all original road panel and cutter data locally in a single compressed file. A 4 MiB cache reuses storage across 32 KiB pages. Accessing a new part of the county requires no fetch. Desktop and local source builds retain the full float array. The [offline phone packer](../../../../tools/assets/phone-vehicle.cjs) reduces the largest texture levels. The original car and driver meshes, joints, animations, materials and physics remain in use.

If the renderer reports a lost device, the game releases input, stops sound, attempts a normal safe-lane save and offers a reload. A phone that loses WebGPU checks for a compatible WebGL 2 context on the next load in the same tab. No automatic reload loop. An OS tab termination can occur before JavaScript receives an event. In that situation the game can only use its last completed checkpoint.

## Measurements

| Measurement | Prior build bf2336b | Candidate | Evidence |
|---|---:|---:|---|
| Stored pavement and decoded page capacity | 72,728,148 B | 22,025,840 B | [Paving and mesh checks](county-check.json) |
| Combined sedan and driver GLBs | 5,258,468 B | 2,972,316 B | [Offline byte checks](../../../../tests/phone-driving-memory.mjs) |
| Three.js memory at first driving sample | 226,212,097 B | 187,465,452 B | [Initial samples](initial.json) |
| Three.js memory at first sample above 50 km/h | 229,781,712 B | 190,318,311 B | [Initial samples](initial.json) |
| West Reach Three.js memory while steering at frame 14 | 227,783,839 B | 187,491,210 B | [Prior](../recordings/west-webgl.json) · [Current](west-webgl.json) |

The two local Three.js rows use the same New Journey, touch Skip, 844 × 390 Chromium viewport and input on the local production builds. WebGL draw calls were suppressed for these counters. The first driving samples differed by four frames, with 51 loaded tiles in both. The phone pack saved about 39 MB of tracked graphics resources locally. The last row compares fully rendered WebGL 2 frames with both steering and power held on the deployed preview. The saving there was 40.3 MB. Browser heap readings fluctuate with garbage collection and include temporary allocations. These counters cannot be added together or interpreted as total phone memory or hardware frame times.

The animation continued through the initial acceleration in the original build too. A run with full power and no steering hit the barrier and came to a stop. It was excluded from the sustained drive result. Memory pressure is a plausible cause of an OS reload. The reported crash has not been reproduced on the original device.

## Evidence

- [Road comparison](county-check.json) checked all 18,182,037 pavement values, 1,127 decoded panel samples across the three dictionaries and the vehicle and driver mesh buffers. County delivery, pavement physics, drive starts, vehicle handling, crash damage, headlamps and wipers also passed.
- [Phone suite](phone.json) passed 19 of 19. [Mobile entry checks](browser-entry.json) cover WebGPU, WebGL 2, the retry preference, unsupported browsers and desktop entry. The retry test simulates capability selection.
- [1.05 km drive and disconnect](kilometre.json) exercised the shipping game through the first coastal bends. The test sent two-finger steering and power corrections. The car reached 62.76 km/h with no recovery, remained in motion and had a running engine at 1,050.63 m. The test then invoked WebGL context loss and found the pause state, hidden controls, disposed sound, graphics notice and a saved lane address. It did not test an OS tab kill or real GPU driver fault.
- [Reload and Continue](continue.json) repeated the touch test through 135 m with the same drawing suppression. After WebGL loss the test pressed **Try again**, then **Continue** on the reloaded page. The car resumed at rest 8.66 m from the interruption and accelerated to 10.22 km/h with the engine running. The [repeat with touch input on both buttons](touch-retry.json) restored the car within 5.44 m and reached 9.97 km/h.
- [West Reach WebGL 2](west-webgl.json) used a fully rendered touch viewport on the deployed build. New Journey, Skip, sound off and on, lights, [two-finger driving on the wet road](west.jpg), map, resume and changing to cockpit passed without page, console or request errors. The final sample was 8.45 km/h. The first automation attempt timed out waiting for touch controls to appear after the skip tap. A repeat with state logging and a short delay instead of a menu screenshot passed. The cause of the first timeout is unknown. Neither run establishes the cause of a crash while moving.
- [Local WebGPU](webgpu.json) rendered Free Drive on software graphics with the new assets and paging before adding the disconnect handler. Steering, held power, pause, resume, sound and switching to the cabin passed.

| Free Drive | Driver's seat |
|---|---|
| ![Greywater with touch steering](free-drive.jpg) | ![In the moving sedan](driver.jpg) |

## Repeat

Run `npm run build:game`, then `node tools/run-checks.mjs phone` and `node tests/mobile-entry.cjs`. [The route test](../../../../tests/phone-road-run.cjs) runs with `node tests/phone-road-run.cjs`. It omits GPU raster work on software CI and exercises the shipping runtime, Jolt, weather, audio, saves and streaming. Add `--retry` for a shorter drive with a touch reload, Continue and acceleration test. Follow with `node tests/phone-driving.cjs` and `node tests/phone-driving.cjs --gl --journey` for full-render checks.

PERF09 and QA04 stay open. Repeat on physical iOS and Android phones through the opening and at least 15 minutes of driving, including both cameras, wet weather, a vehicle collision, backgrounding and Continue. Verify real memory pressure and frame times.
