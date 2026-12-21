# West Reach · From the windscreen to the road

Historical captures. See the [current phone controls and Greywater title](../lowcloud/README.md).

Game revision `b8c35c3` on `feat/west-reach-homecoming`. Reviewed under ART14, PERF09 and QA04. The [earlier phone review](../phone/README.md) retains its historical button layout and measurements.

| West Reach home screen | Local Greywater drive with both thumbs down |
| --- | --- |
| [![Storm on the title](west.jpg)](west.jpg) | [![Left thumb on Drive, steering left](steer.jpg)](steer.jpg) |

[Hands off](drive.jpg) · [From the seat](seat.jpg) · [Local Free Drive menu](menu.jpg)

## What changed

- **Driving**. The left rail takes throttle above centre and brake below. The right rail steers. Shorter slides apply a fraction of full input. Releasing one thumb leaves the other alone. Brake wins conflicting inputs. Rev and Hold remain separate. The interaction pattern follows the [Slow Roads mobile control layout](https://www.drifted.com/slow-roads/). The controls use Elsewhere’s own UI and vehicle inputs. The paired desktop remote retains its own controls.
- **Weather**. The [original ImageGen study](reference.webp) established cold coastal clouds, two swept arcs, refracted drops and an amber lamp. The title uses an original, separately generated clean background. The [desktop](desktop-wipe.jpg) and [phone](phone-wipe.jpg) loading frames are from the title test with staged progress. The menu and drive frames above are from the running game. The county, cutscene and car still render in the game.
- **Glass**. The first captures showed blue steps in the clouds and repeated beads along moving streams. The new version keeps the sky out of the accumulating water buffer and draws each moving head only once. Tip and heel radii follow the rendered blades. The timed sweep covers 1.43 s in both animation and sound.
- **Audio**. Use Sound or tap the background to unlock audio where required. The shared weather synth supplies the cabin wash and thunder. A short two-part sweep follows the blades. Distant thunder follows the discharge by 1.08–2.70 s. The first 8.5 s stereo capture averaged −42.6 dBFS. A higher title gain and compressor brought the second capture to −33.4 dBFS, with a peak of −17.3 dBFS. These levels include different random thunder rolls. Check intelligibility on physical phone speakers. Reduced motion suppresses the flashes and moving glass. The weather mix and worker are disposed when leaving the title.
- **Light**. An inward-facing spectral arc, soft scatter and a weak displaced ghost respond to a real sun or an active local street lamp. The strongest candidate is checked against nine depth and scene colour samples per fullscreen triangle vertex, inside the existing grade. The phone and desktop share this calculation. The debug candidate indicates a possible light before visibility testing.

## Matched light comparison

| Greywater without added glare | Same frame with the camera response |
| --- | --- |
| [![Comparison disabled](greywater-without.jpg)](greywater-without.jpg) | [![Camera response enabled](greywater-with.jpg)](greywater-with.jpg) |

A temporary local WebGPU test build presented the same stationary Greywater HDR target three times at 844 × 390 with the menu hidden. The test disabled the light by setting its strength to zero for the middle presentation only. With the sun at UV (0.4985, 0.3558), the mean absolute difference was 1.67 out of 255 per RGB channel, maximum 35. The first and third screenshots were identical before JPEG compression. The setting exists only in the test build. The sky and road reflections did not move. Look just above the sun and along the ridge.

## Checks

[Phone suite results](phone-checks.json) · [WebGPU Free Drive actions](free-webgpu.json) · [West Reach WebGL 2 actions](west-webgl.json) · [Lens measurements](lens-glare.json)

- All 18 phone checks passed, plus mobile entry and analytics. Touch input was tested at 844 × 390, 390 × 844, 568 × 320 and 1024 × 768. Local lighting, practical lighting, volume light selection, rain lighting, weather synthesis, interface settings, narrative opening, opening frame, opening transfer and driving handoff also passed.
- The regular West Reach preview opened with a fresh save in a WebGL 2 Chromium touch profile. It reached the title without an authentication prompt. Sound, New Journey, Skip, simultaneous throttle and left steer, key release, map pause, resume and cockpit view all passed. The last snapshot shows active audio, no held keys and no recorded errors. The preview toolbar in the image belongs to Vercel.
- The WebGPU phone run used the release visuals and controls before the last audio gain change. It accelerated and steered simultaneously, released both inputs, paused for the map, resumed and changed to the cockpit with audio running. The test paused the native animation loop for the chase stills. No vehicle state was injected.
- [Isolated lens probe](lens-WebGPU.png) shows the sun above and lamp below. Each row shows baseline, exposed and occluded. Both WebGPU and WebGL 2 passed 15 conditions each. A bright panel between the camera and source produced zero added radiance. The clear peaks were within half a pixel of their projected sources. This is a shader fixture.
- The storm test covered a dedicated worker, local canvas fallback, reduced motion, sound permission, exit and cleanup. Separate audio tests measured stereo rain, the second stroke, delayed thunder, mute, suspension, resumption, native fallback and context closure.

## Cost and remaining checks

The clean plate weighs 196,376 bytes. The mobile title canvas is capped at 690,000 pixels. An early overlapping software test was stopped after four minutes without a menu. The revised glass uses CPU-backed bitmaps and slows updates while loading. The isolated phone profile still uses two full-size colour buffers and one depth buffer for driving, 6,960,128 bytes at the tested resolution. There is no additional driving render pass or persistent rain layer.

| Chromium touch emulation at 844 × 390, DPR 3 | abc0c9d | Revised run |
| --- | ---: | ---: |
| Local Greywater WebGPU menu, software time | 47.94 s | 63.32 s |
| Local Greywater scene calls / triangles | 280 / 687,492 | 280 / 687,492 |
| Local Greywater renderer-tracked bytes | 225,027,311 | 224,957,762 |
| West Reach WebGL 2 menu, software time | 90.79 s | 62.14 s |
| West Reach encoded resource bytes at the menu | 58,634,065 | 58,843,030 |

These single runs used SwiftShader with different background load. The mixed time changes do not establish startup or FPS gains. Check cold and warm launch, 15-minute frame pacing, heat, sound and transitions behind trees and lamps on physical iOS, Android and desktop graphics hardware before closing the work.
