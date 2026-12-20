# The first two voices in the dark and the first ride

> [Current opening and listening review](trial/README.md) · 1db288e. The notes below document the earlier production pass.

## In the game

The opening plays 11 recorded cues. The first ride plays eight photographer lines and the driver's reply. The first coastal window memory, the remaining passengers, radio and later story material still use timed captions. This leaves 73 cues to record.

The photographer uses the fictional voice created for the previous Dunwich hitchhiker. The woman, the researcher and the driver use three separate synthetic references. The production tools use Qwen3 VoiceDesign and Kyutai Pocket TTS. Only the finished audio is shipped. [Recording directions, provenance, hashes and reproduction](../../../tools/narrative/voice/README.md) are under the tools directory.

For the opening we tried alternate deliveries in sequence. The first read sounded too certain. The edit keeps the woman's small breath before her first answer. A separate listener found the isolated drop distracting. Its gain dropped from 1 to 0.29. The synthetic breath now sits lower than the speaker's own inhalation. The silence between the last two answers remains.

On the ride the photographer projects through the closed glass, relaxes in the passenger seat and briefly imitates his wife. The quoted line and the preceding remark come from one performance. The first ride has a long quiet interval before he starts his story. A separate listener found the pauses around the quotation formal. We kept the supplied dialogue intervals so the camera prop and glances can carry the silence. We left out an artificial sounding laugh. The end of the quote carries a small lift in his voice.

The player can pass, stop or drive away as before. The photographer now moves his jaw to the measured speech level. Rain, the ignition sequence, the wiper drive, vehicle handling, passenger gates, camera checks and the shutter remain controlled by the game.

## Checks and cost

[Recorded measurements](dialogue.json) include a warmed browser dialogue pass, continuous opening, test results and production build comparison.

| Check | Observed |
|---|---|
| Chrome 156 Web Audio at 48 kHz | All 20 MP3s decoded to their cue durations. 49.47 seconds including internal pauses and padding. All 20 started at offset zero. |
| Opening audio clock | The continuous 32-second pass issued all 11 lines in order. The latest cue began 18 ms after its scheduled point. No skip or failed take. |
| Gesture and contention | The final loaded-host run prepared A01 in 352 ms from unlock. The driving bank finished in 4,092 ms. The first line can load while the car sounds decode. The existing 1,800 ms start timeout still applies. This is one local run. |
| Panning and movement | The photographer measured about 4.25 dB louder on the left. The driver's reply sat slightly right. All eight passenger envelopes reached zero during quiet samples and rose during speech. |
| Fallback | Muting, locked audio, an absent or corrupt clip, skip during fetch or speech, replay, blur and resume passed. |
| Player control | The 60 Hz Touring Jolt test drove 1,292.5 m with all nine cues in order, no recoveries and no emergency collision builds. The shutter came after 2.17 seconds clear of relevant views. |
| Regression checks | 12 of 12 narrative checks and 26 of 26 older encounter checks passed. The Touring, recorded car, engine, road, weather, crash and vehicle foley browser tests passed. |
| Build | Desktop entry and static imports total 1,044,579 gzip bytes, up 896 over the preceding 1,043,683. The production check found no storyboard, timing video or rehearsal modules. |
| Audio transfer | 192,964 bytes across the opening and 318,876 bytes across the ride. A01 is 13,964 bytes. The largest clip is 64,844 bytes. The private preview served all 20 with matching checksums. |

Only the playing phrase and one prepared successor stay referenced. A waiting stranger does not fetch speech. Approaching the window prepares B03. Door entry prepares B05. The gesture gate, pause clock, volume and captions are shared with the game.

## Viewing and limitations

The 32-second review uses the actual WebGPU opening sampled on a controlled timeline. The stereo print runs the opening controller and live Web Audio graph separately with the car parked. It includes the ignition and crank-driven wipe. The video has a 24 fps timebase. Temporal sampling varies by shot on this software renderer.

The 104-second review is a choreographed three-dimensional performance with the game's car, character, rig, belt and audio-driven mouth. The coastal route and mirrors are simplified. The review mix aligns the game clips and sounds with that drive. The shipped encounter remains interactive and can run much longer.

We have not verified speaker balance on the player's device, naturalism with a human listening panel, or GPU frame times with this revision. The woman's voice can sound younger than the character brief. Mouth opening follows syllable strength. It cannot form individual consonants. The driving test, listening checks and visual studies exercise different parts of the experience.
