# Elsewhere · Night patrol

[Play the opening](https://everwild-exploration.vercel.app/?opening=replay) · [Watch the 30-second capture](https://everwild-exploration.vercel.app/review/night-patrol/opening.mp4) · [Watch the pull-away](https://everwild-exploration.vercel.app/review/night-patrol/drive.mp4)

The first launch starts on the coast. Choose **Play opening**. Returning players can choose **Replay opening** to start a new drive here. **Esc**, **Space**, **Enter** and the on-screen Skip button all hand over to the running sedan. A normal route link still goes to that route.

![The last boat leaving the player at Lantern Wharf](ferry.webp)

## Inside the car

Press **C** for the cabin. The card hangs to the left of the driver's forward view. The maintenance receiver and the paper book are clickable. **Y** plays a marine bulletin, **E** operates the ignition when stopped, **L** opens the book while parked. The notes depend on where you stop. Pull away to put the book down.

| The driver’s pass | Ignition and maintenance radio |
| --- | --- |
| ![Card](badge.webp) | ![Radio and keys](ignition.webp) |

![The caretaker's logbook at the harbour](log.webp)

## What changed in the playable county

The existing road survey, Touring Jolt simulation, chase and cabin rigs, ignition, wipers, weather and recorded engine remain in use. The existing survey already had the observatory, cinema, baths, lighthouse pier and an urban high street. The changes follow those locations and the visible history of their buildings.

| On the coast | On Alder Avenue |
| --- | --- |
| ![Terminal](terminal.webp) | ![Post office](office.webp) |
| ![Keeper's cottage](house.webp) | ![Alder Primary](primary.webp) |
| ![Orchard Picture Field](orchard.webp) | ![Playground](swings.webp) |

The ferry moves along the inlet and fades beyond the pier. The house, terminal and ferry stream with the lighthouse campus. The old school, shops, post office, garage, community rooms, flats and street furniture occupy existing parcels. The existing county remains quiet in between.

At North Meridian, park facing the forecourt in rain. A single local shader approximates the service wing in standing water. These three photographs use the test control for repeatability. The anomaly leaves the real windows dark.

| Ordinary wet court | A reflection | After the ripple |
| --- | --- | --- |
| ![No light](summit.webp) | ![Light in the puddle](reflection.webp) | ![Light gone](ripple.webp) |

The seven locations have eight possible variations, including a brief projector glow, speaker noise, a splash after shutdown, an old weather fragment, a lit room, a brighter stripe of paint and a still patch of woodland. There is one chance per eligible visit and a 3–7 minute initial quiet period measured in actual driving. After an event, 9–20 minutes of driving must pass before the next, and 35–55 before that particular event can return. The tests generated 2,500 simulated drives of 56 minutes, deliberately meeting each condition. 1,262 had no events. This is a check on the probabilities, not a player study.

## Film and gameplay

![The same locked camera on either side of the seven-second cut](baths-cut.jpg)

[Blue Hour Baths in the real-time world](baths.webp) · [Original ImageGen study](concept.webp) · [Blender production instructions and credits](../../../tools/patrol/ARCHIVE.md)

The first seven shots and shot eleven use eight WebP assets rendered with Blender Cycles, about 1.03 MiB combined. The cyclist and wave shots use short frame sequences. The others animate weather, film texture, water and light over still renders. The background people hold poses. The road is illustrative, the baths and cinema use reconstructions and the dome uses the game's mesh. The four other shots use the actual car and WebGPU camera at the launch point. The final camera converges on the driving rig with no respawn. The store for the existing first-drive introduction gates playback, so previous visitors can opt in.

The starter uses the existing ignition system. The three dialogue lines use subtitles and radio interference. Voice recordings can be added in [patrol-audio.js](../../../src/patrol-audio.js) using the ferry, lights and power slots. Ambient and radio sources are in [the sound credits](../../../ASSET-CREDITS.md).

The review movies are captures for timing and continuity. They predate the final HUD opacity change. The computer used a software WebGPU implementation. The projector was captured at 24 fps and the live camera and five seconds of driving at six samples per second. The Web Audio mix was recorded separately with controlled rain, then aligned to the 30-second opening. The driving excerpt is silent. Both use 24 fps delivery. The captures do not measure hardware frame rate. The game never requests either movie.

## Reproduction

Run from the project root with Chromium, Playwright, FFmpeg and a WebGPU implementation available. The software Chromium commands target Linux. Set CHROMIUM_PATH if necessary.

```sh
npm run build
node tools/patrol/smoke.cjs
node tools/patrol/glass.cjs
node tools/patrol/projector.cjs --frames
node tools/patrol/audio.cjs
WIDTH=832 node tools/patrol/capture.cjs reel rushes
bash tools/patrol/assemble.sh
WIDTH=992 node tools/patrol/capture.cjs stills ferry badge ignition title handoff play driver log stow house terminal baths orchard summit reflection ripple
```

The production smoke test exercises the normal Play gesture and a second visit. The capture tool uses a development-only clock and render readback to inspect particular times and authoring cameras. The county map is fixed at full extent in the menu. On the road its small transparent trace is in the upper left, aligned to travel and dimmed to 63% opacity. **U** hides the HUD.
