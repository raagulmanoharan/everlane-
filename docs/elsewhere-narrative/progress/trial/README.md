# Trial two · The opening

Chapter 01 · West Reach · game `1db288e` · OP01, OP02, PERF03, MAP05, VO02 and VO11

[Listen to the 32-second stereo study](Trial-Two.mp3) · [Opening script](../../../../src/narrative/lines.js) · [Lens](../../../../src/narrative/opening-lens.js) · [Register](../remaining.md)

Open the West Reach branch with `/?preview=opening&mode=elsewhere&view=chase`. Choose **Play opening** to start sound. **Esc** returns control immediately. The rehearsal uses a temporary journey. A normal first journey plays the opening once. Free Drive keeps its existing start. A returning player can replay from settings while parked. Reduced motion leaves the camera still.

## One movement

The shot starts 19.2 m ahead of the car, looking along the rain-darkened road. The interviewer marks the recording. As the woman remembers the colour, the bonnet rises into frame. The lens slips under the mirror and between the headrests. She remembers someone else driving. The key turns at 24.35 s. The first wiper stroke starts at 26.5 s. Her last reply carries across the rear window into the title. The camera settles onto the actual chase rig by 31.9 s. Control returns at 32 s.

| 1.62 s · The recording | 15.25 s · Almost white |
|---|---|
| ![Road in the rain and the first yellow caption](slate.jpg) | ![Windscreen and bonnet](screen.jpg) |
| **18.95 s · Were you driving?** | **22.65 s · He was.** |
| ![The empty seat and dashboard](seats.jpg) | ![Looking forward from the rear seat](rear.jpg) |
| **26.93 s · The destination** | **28.80 s · I think…** |
| ![Through the rear glass](wipe.jpg) | ![The pause over the boot](reveal.jpg) |
| **30.30 s · The answer** | **32 s · Control** |
| ![The title above the car](title.jpg) | ![The driving camera after the title fades](handoff.jpg) |

These are 992 × 558 in-game WebGPU samples from [the capture harness](../../../../tools/narrative/capture.cjs), advanced by hand to inspect composition. The four middle samples from 15.25–26.93 s precede the last subtitle offset adjustment. The opening frame and three final frames use the revised caption placement and light housings. [Handoff state](handoff.json) records a completed stroke, zero speed, third person and zero recoveries. Capture pauses make elapsed engine time and frame cost unsuitable for benchmarking.

## Listening and revision

The recording click and “Memory test. Trial two.” establish the experiment. A restrained male voice asks. A second voice falters, corrects herself and then answers. The dialogue keeps the person driving and the destination unnamed. The last caption changes at 29.19 s during one unbroken take. The pale yellow text has no speaker names or backplate. Other encounters keep their existing presentation.

Three independent agents reviewed the work without the brief. These were audio and still-image reviews. No reviewer saw a continuous recording of motion.

- A first listener picked out two people and a second memory trial. The silence between “No” and “He was” felt staged. We brought A11 forward by 0.48 s.
- A second reviewer identified a bright mirror, the dark dashboard already in view on “White”, and an abrupt starter. We held the bonnet longer, reduced the mirror hotspot, eased in the starter and split the last subtitle at the pause.
- A fresh review of the revised sound and eight frames identified the experiment, the absent driver and the unresolved destination. The shorter pause worked. The reviewer caught [detached light panels](before.jpg) and a caption over the lock. The new [close pass](reveal.jpg) seats the lens surfaces a few millimetres above the measured donor mesh and lowers the caption. The restricted mirror reflection, abrupt rain change and starter briefly resembling a third voice still warrant a device review.

## Verification

- [17 of 17 narrative checks](regressions.json) passed. [Eleven opening checks](../../../../tests/narrative-opening.mjs) include every dialogue interruption, cockpit replay and skip, blur, mute, the real wiper, reduced motion and a blocked renderer. Local and practical lighting, night scene, crash damage, glass lifecycle, camera transitions, journey and audio register checks also passed across this revision.
- The actual sedan and driver test crossed the windscreen and rear glass at local z = −0.661 and +1.442 m. Closest sampled lens distance from the driver's head centre was 0.476 m. Simulated paths at 24 and 60 samples per second showed no backward reversal. Peak speed was 3.11 m/s and peak angular speed was 0.0622 rad/s. Speed from the last moving sample was below 0.011 m/s before settling. Frame rates on physical devices remain unmeasured.
- [Chromium audio test](audio.json) played the 13 interview and 9 first-ride takes with 22 requests and two outstanding at most. The first take was ready at 117.8 ms on a local server. The [stereo study](mix.json) recorded the actual 48 kHz game mix with controlled rain and no display workload. The listening copy uses gain 3.2. It is outside the game. The game still loads individual MP3s after the audio gesture and runs no voice model.
- [Baseline](baseline.json) and [revised build](build.json) use identical Vite settings and 22 desktop entry files. Gzip fell from 1,078,597 to 1,078,533 bytes. Opening MP3s increased from 192,964 to 247,052 bytes (+54,088). Rehearsal, effects and driving use the same renderer. No reference film or review assets ship with the game.

## Live check

[First run](stall.json) · `d3e635f`. A clean browser on software WebGPU returned control and drove but logged only two captions and six voice downloads. Long gaps in animation callbacks skipped dialogue. The fix wakes the same clock when frame callbacks stall, clamps long gaps, and stops the timer at exit. No background frame submissions were added.

[Repeat run](live.json) · `1db288e`, West Reach preview `dpl_7b5CUzZmdiSqt9rGLWjTjTH75kCH`. A new Chromium profile opened the shared branch link with no QA switches. The page returned HTTP 200 and fetched no dialogue before **Play opening**. All 13 responses matched the committed MP3s byte for byte. The DOM contained 14 successive strings, including the divided final answer, with blank speaker labels and 13 px #ffe28a type at 544 × 306. The opening returned to third person after 32.149 s with unchanged coordinates. Holding W moved the car. No page or request errors and no Elsewhere storage keys were observed.

The software WebGPU frame counter advanced only from 1 to 6 during this live check and recorded zero complete wiper cycles. This verifies dialogue delivery to the page, caption timing and the handoff. The separate stepped run covers the stroke. Continuous smoothness, actual sight and sound sync, wiper timing on a target GPU, phone readability, controller skip and playback on laptop speakers remain open. No hardware FPS result is claimed.
