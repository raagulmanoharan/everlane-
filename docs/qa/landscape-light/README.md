# Elsewhere · Light on Alder Street

[Preview revision c61adbf](https://github.com/raagulmanoharan/everlane-/commit/c61adbfb33a6e9846009bc6d0b89a4bfeeeb22c2) · [Frame intervals](timings.json) · [Cold starts and percentiles](analysis.json) · [Checks](checks.txt)

## What changed

The land now takes diffuse light from a nine-term fit of the county's own overcast HDR panorama. The shader evaluates this against the mapped surface normal. Vegetation keeps its wind, transmission and seasonal behaviour. Land and plants use a broad dielectric approximation for sky reflections. The sedan, asphalt and glass retain their detailed reflections. This approximation trades directional precision in rough highlights for less texture work. The sky direction and intensity still respond to the scene. The fitted distribution itself stays overcast even if the panorama fails to load.

A 192 × 192 texture follows the car in 16 m increments. Footprints and tree heights determine how much sky reaches the pavement, paint, shoulders and ground. Height rejection limits spill onto bridges. There is no second camera or extra scene draw. The map uses 144 KiB on each side of the upload. It is a local estimate and cannot represent overhangs or several decks in one pixel. The tree workers now choose the closest queued request at dispatch, including when the car turns or reverses.

| Before · actual mobile profile | After · actual mobile profile |
|---|---|
| ![Before, wet street](before.jpg) | ![After, shelter under the street trees](after.jpg) |

Same release settings, starting road and chase camera. Input and screenshot timing differ slightly. The near canopy is greener and there is more shade along the curb. The wet strip still catches the sky. Farther along, soft replacement crowns are still visible ahead of the sedan. The captures cannot establish tree quality on every road.

![After, mobile profile moving down Alder](avenue.jpg)

## Desktop experiment

Add `renderer=gl` to the preview query to exercise the full desktop post stack on WebGL 2. The ordinary desktop route still uses WebGPU. Phone rendering follows the existing device policy. The experiment changes depth reconstruction for signed clip coordinates and uses a comparison sampler for sunlight through fog. Photo mode reads both native texture and renderbuffer limits. A first attempt with a shared depth binding failed shader compilation and was excluded. The corrected pass completed both drives without a shader or GL validation error in the collected console output.

![Actual desktop GL game, starting view](desktop.jpg)

![Actual desktop GL game, advancing down the street](desktop-drive.jpg)

## Measurements

Linux Chromium on CPU rendering, local release builds. A mobile browser profile used 844 × 390, iPhone 13 landscape emulation, device scale 1 and software WebGL. Desktop used 1024 × 576. Intervals measure renderer submissions and include stalls. They are not display presentation times. No physical mobile GPU or MacBook was available.

| Local run | Ready s | Playing s | Median ms | P95 ms | P99 ms | Submissions/s |
|---|---:|---:|---:|---:|---:|---:|
| Phone baseline | 31.62 | 31.99 | 231.3 | 397.1 | 504.1 | 3.90 |
| Phone sky fit and shelter | 30.46 | 30.78 | 203.9 | 406.4 | 519.1 | 4.38 |
| Phone with queue change | 29.89 | 30.43 | 202.5 | 403.2 | 528.7 | 4.41 |
| Desktop WebGPU baseline | 42.96 | 43.63 | 11603.9 | 25437 | 25437 | 0.097 |
| Desktop WebGPU lighting trial | 44.13 | 45.00 | 11958.8 | 25254 | 25254 | 0.097 |
| Desktop GL trial | 43.91 | 44.29 | 644.8 | 1841 | 1841 | 1.32 |
| Desktop GL extended | 44.87 | 45.22 | 475.5 | 1430 | 2005 | 1.75 |

The two mobile endpoints each include 153 intervals, all over 100 ms. Mobile shader source fell from 1,945,756 to 1,891,450 characters. The 95th and 99th percentiles got worse. Phone drives applied throttle through submission 36, coasted until 77, accelerated until 99, then coasted through 152. One intermediate package that changed the controls was discarded. Runs are single observations, with some build activity during baseline captures. Relative gains need repeated testing.

Desktop comparisons use seven submissions each, plus a separate 32-submission GL drive. WebGPU runs on SwiftShader, GL on Mesa llvmpipe. Both began with approximately 1.05 million triangles. GL reported 350 calls and WebGPU 484 on the second submission. Backend batching and drivers differ, so the ratio cannot predict gains on hardware. WebGPU alone showed no improvement. The longer GL run still had 29 intervals over 100 ms. All local captures precede the final photo limit correction, which does not run during ordinary driving.

## Hosted preview

Fresh Pixel 7 landscape profiles, software GL, identical share URL and automatic Drive selection. The access redirect led to HTTP 200 in both current tests. The first camera frame and simulation were ready before the click.

| Revision | Begin shader prep | Check view | Home | Drive | Speed at 8 s |
|---|---:|---:|---:|---:|---:|
| Previous 7b9dd2d | 16.29 s | 20.92 s | 34.67 s | 34.85 s | 63 km/h |
| c61adbf A | 17.58 s | 22.64 s | 37.70 s | 37.98 s | 60 km/h |
| c61adbf B | 12.48 s | 17.56 s | 31.91 s | 32.16 s | 64 km/h |

The transfer at Home was about 42.7 MB across 96 resources. In both new runs, the first GPU frame and completion fence took over 14 seconds after the checking stage began. The last two county buffers arrived during driving. Ten seconds to control remains unmet. The shared link is access-bearing and is deliberately absent from these files.

The hosted [GL drive](host-desktop.json) reached Drive in 46.37 seconds and advanced 10 game frames in 8.06 seconds with no reported errors. The car reached 20.5 km/h. This software path is too slow for smooth driving here.

## Repeat

Run `node tools/lighting/sky-fit.mjs` after a panorama change. Run `node tests/landscape-light.mjs` to compare the fit with independent hemispherical integration and check the terrain field, both camera depth conventions and capture limits. The worst absolute radiance error across eight directions was 0.0129. The queue test in `tests/botanical-cancellation.mjs` moves the eye before releasing waiting jobs.

With Playwright, set PREVIEW_URL privately and run `echo "$PREVIEW_URL" | node tools/check-landscape.cjs gl`. Use phone or desktop for other profiles. The script measures navigation through Drive and eight seconds of acceleration using the shipped game frame counter. It never saves the private link. Measure both paths on a real GPU before changing the default. Photo export, a full weather cycle and sustained device thermals remain unverified.
