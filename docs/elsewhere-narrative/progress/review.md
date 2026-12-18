# Review of the playable build

The eight opening compositions and the photographer's encounter are rendered with the existing Three.js/WebGPU game. The two movies supplied in the parent folder set the timing. No cuts, inserts, stills or sound from those files are displayed in the game.

[Tracker](README.md) · [Frame states and checksums](evidence.json) · [Before and after measurements](performance.md) · [Recording list](../../../src/narrative/lines.js)

## Opening and first drive

| Study | Verified in the running game | Decisions and critique |
|---|---|---|
| [Board 1](../boards/board-01.jpg) | [A01 darkness](captures/dark.jpg), [A02 rain](captures/rain.jpg), [A03 wheel](captures/wheel.jpg), [A04 bonnet](captures/bonnet.jpg) | The [first rain test](captures/first-rain.jpg) let trees show too soon. The revised glass holds the landscape back, gives the drops short broken trails and reveals the pale bonnet before the road. The grille remains quite dark. The voices need to carry the first five seconds. |
| [Board 2](../boards/board-02.jpg) | [A05 bend](captures/bend.jpg), [A06 reach](captures/turn.jpg), [release](captures/key.jpg), [A07 clearing](captures/wipe.jpg), [A08 title](captures/title.jpg), [handoff](captures/handoff.jpg) | The physical barrel is on the inboard side. The driver’s hand now reaches for it and briefly masks the key. A sampled contact check found less than 1.6 mm of grip error. One existing crank and one real wiper stroke. The driver can choose the handoff view. |
| Window | [Before](captures/closed.jpg) and [after](captures/sea.jpg) at the same survey station | The upper edge and beads travel with the glass. A slight glint helps distinguish the edge against the rail. Its 11.6 cm of travel is easy to miss. The sound mix and a separate route test establish the earlier cue. The static pair isolates the glass motion. |

## The photographer

| Study | Verified in the running game | Decisions and critique |
|---|---|---|
| [Board 3](../boards/board-03.jpg) | [B01 shoulder](captures/waiting.jpg), [B02 signal](captures/wave.jpg), [B03 request](captures/request.jpg), [B04 door](captures/door.jpg) | Cleared a dark turf stripe across the apron, opened the palm, lightened the canvas and bent him below the [old roof crop](captures/first-request.jpg). His muted jacket still needs distance testing in darker weather. |
| [Board 4](../boards/board-04.jpg) | [B05 seated](captures/seat.jpg), [camera on the lap](captures/slr.jpg), [profile](captures/watch.jpg) | He keeps the camera down. The material, belt and silver top plate help separate him from the seat. The game uses the player's actual lens throughout B05–B12. A hand close-up needs a voluntary look down. The driver remains in control during the silence and conversation. |
| [Board 5](../boards/board-05.jpg) | [B10 glance](captures/looking.jpg), [B11 still watched](captures/watch.jpg), [road](captures/roadlook.jpg), [B12 same seat](captures/empty.jpg) | In an early run a frozen reflection retained the passenger. The harness now truly refreshes that mirror before counting the unseen interval. A watched occupant stays. In a prolonged watch, the actor can request a normal stop. No scripted camera turn or forced vanishing point. |

An independent agent saw the images without the story explanation. In the second review the agent understood the researcher, the almost-white car, the signal for a lift, the camera, the belt and the newly empty seat. The reviewer could not tell who the woman was or whether the car travelled between the staged views. The glance towards the driver looked a little square. Facial performance and the long pauses still need moving footage and a first-time human listener. The stills do not establish whether someone would infer the relationship or the final window's meaning.

A separate continuous 60 Hz Touring Jolt test advances the initial quiet gate, then uses motor, steering and brake inputs over the actual county with the photographer model, cabin, mirror tests and director. On the recorded run it covered 1,292.8 m in 162.23 simulated seconds. He asked for a lift, boarded, spoke and stayed while watched. All nine cues occurred. The single shutter came 2.17 s after he was out of view, 774.71 m past the stop. Zero recoveries or emergency builds. Rendering, texture decoding and playback were stubbed for this test. See [the trip fixture](../../../tests/narrative-trip.mjs).

## Later drives

- The [bakery](captures/bakery.jpg) appears opposite the cinema. The [red house](captures/house.jpg) is now visible above the road bank. It was previously obscured by the rail.
- [The baths](captures/pool.jpg) have a short, broken reflection across the apron, with one empty socket and different canopy angles. [The same view three seconds later](captures/baths.jpg) is deserted. It remains a local artistic approximation.
- [The observatory](captures/meridian.jpg) shows the dark windows and an amber reflection. The loader attached the shutter and rotor to the prepared Blender model. From the edge of the road vegetation can hide the pane.
- A forced [parked disconnection](captures/black.jpg) and key restart exercised the screen and the actual ignition. The [recorded state](evidence.json) under `again` confirms reversal. There is no screenshot of the restart. Alternative routes, no-rider progression, later companions, reconstruction, the final silent window and continuing after credits have automated coverage. Their pacing has yet to be assessed on a continuous human drive.

## How to inspect the evidence

The [capture harness](../../../tools/narrative/capture.cjs) starts a local Vite server in development mode, injects its stepping controls only in that process, and launches Chromium with software WebGPU. The game and UI draw the pictures. The harness can reposition the sedan, choose player views, wait for models and advance simulated time or speed between shots. It reads the game's post pass back beneath the original caption layer, since stopped WebGPU surfaces retire after presentation. No artwork is composited into these views. The gallery combines successive revisions. The [JSON](evidence.json) gives each sample's take, visible state, local pose and playback position. Repeating a survey can give different weather, streaming and animation phases.

With Playwright and Chromium installed, use these commands at the project root. The capture host uses the Linux Chromium SwiftShader path. For an alternate Chromium install set `CHROMIUM` accordingly. The optional PDF export reads the curated JPEGs already in this folder and uses ReportLab and the system DejaVu fonts.

```sh
WIDTH=768 RUN=inspection node tools/narrative/capture.cjs all
WIDTH=768 RUN=county INTERACTIVE=1 node tools/narrative/capture.cjs
python3 tools/narrative/review.py
```

For the interactive county check, enter the following lines after Ready.

```text
["press","Escape"]
landmarks
exit
```

## Earlier production review

The [current open register](remaining.md) supersedes this short list. It tracks all twelve sections, including the new save and progression findings.

1. The [opening and photographer recordings](voices.md) are in the game. Cast and perform the remaining 73 lines. Check the voice mix in a moving car on target headphones, laptop speakers and phones.
2. Recheck hitching on hardware along the named stretches in the [performance report](performance.md). Rehearse the active ride, loading, reconstruction and each weather transition with GPU timing and memory counters. Check target laptop, phone, controller, portrait layout and a real audio device.
3. Check door, wrists, strap tension, breathing, gaze and the safe exit over camber at real speed. The rig shares facial ancestry among some riders. The later four have Blender and simulation checks but lack the photographer’s in-game visual review. See [character limitations](characters.md).
4. Run independent, unbriefed long drives. Include never accepting a rider, watching in chase throughout, using every mirror, skipping the observatory and returning to the earlier coast. Ask people what they noticed before explaining the story.
