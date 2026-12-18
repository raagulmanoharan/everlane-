# West Reach · The man who misses home

An elderly man in a damp tweed jacket lifts his hand at a gravel pull-off on West Reach Road. The way home is signposted. Nothing tells you whether to stop.

[Motion study with sound](../../../public/review/west-reach/boarding.mp4) · [Voice test with shortened pauses](../../../public/review/west-reach/voice.mp3) · [Concept only](concept.webp)

![Boarding on West Reach Road](../../../public/review/west-reach/entry.jpg)

## Play the encounter

On an ordinary drive the encounter becomes possible after 30–45 minutes spent moving on the ground. Time carries over between visits in the same browser. Take West Reach Road towards Dunwich from the east. The lay-by is about 1.15 km before the tunnel. Drive on by to decline. Stop for just over a second beside the man on the left to offer a lift. There is no passenger marker, route override, button, reward or explanation.

For a quick review open the game with `?encounter=homecoming`. You start about 40 m before the lay-by. Hold **B** or **Space** to stop there. **C** changes cameras. Drag left to look across the front seat, double-click to look ahead. Choose **West Reach Tunnel** or **Dunwich** in the existing map if you want directions. Aim for a quiet drive around 50–65 km/h so the conversation has room to finish before the tunnel.

* `?encounter=homecoming&stop=1` starts parked with the passenger door in view. Press Shift once on load to enable sound if the browser needs a gesture. The review angle recentres on departure. Manual look takes over immediately.
* Add `&view=cockpit` for the driver's seat or `&speech=off` to test subtitles without loading the five MP3s.
* Review links bypass the wait and always leave a paper. They never read or write the ordinary passenger clock. A missed opportunity starts a fresh quiet interval. A completed boarding in regular play is a one-time occurrence per browser profile.

## The conversation

| Moment | Passenger | Direction |
| --- | --- | --- |
| At the window | Going towards Dunwich? | Let him bend to see the driver. The glass softens his voice. |
| After he settles | God, I haven’t been in one of these in years. | A small glance, two uneven passes of his palms for warmth. Leave twenty seconds to the car and the weather. |
| Moving again | Do you ever miss a place while you’re still there? | He looks towards you, then away. Leave just over six seconds. |
| After a pause | I used to sit in my kitchen, looking out at the garden, and feel terribly homesick. | Let the last part take its time. Five seconds of quiet. |
| Looking ahead | Never understood that. | Let the thought go unanswered. |

There is no line for the driver. The last three lines wait if the car is stopped. A short warning tone can recur a few times after the last line. It dies with the passenger.

The car has to reach the shaded interior before his absence can register. The driver’s view and live mirrors can delay it. Looking at him throughout the tunnel keeps him there. In chase view the unlit windows have to conceal him. Taking another road leaves him in the car for at least 225 seconds of driving before a turn out of sight can qualify. A fast run can carry him beyond the exit until the next hidden moment. The optional folded local paper is dated Friday 4 November 1983.

## How it fits the game

* The current survey, surface, route planner and Jolt car remain authoritative. The stone wall returns around the pull-off use the same sections for rendering and collision. The roughly 210 m arched bore follows successive road cross-sections, with guardrails on both sides. Rain, light and headlamp changes follow depth in the bore.
* The character file is a new fitted Microsoft Rocketbox adult with wire spectacles made in Blender. The GLB contains a bind skeleton with no motion clips. The animation in `src/passenger-performance.js` and `src/passenger-rig.js` uses measured cabin coordinates. Walk length adapts to where you stop. A single continuous rig crosses from the road to the cabin, pulls the original door and moves with the vehicle. Camera controls remain available. The brake holds during boarding. The instant camera moves to the rear bench to clear the seat and remains accessible with **P**. Seat load adds 70 kg of downward force with a moment around the car’s centre. It does not change the driving tune.
* The encounter clock and survey are small. Scenery is built only near the pass. The actor streams within 425 m only on an eligible drive. A late download defers the appearance until a fresh approach. Only this passenger needs his own five recordings. They play through the existing audio bus, one line ahead, with a local subtitle fallback. Speech is an offline synthetic performance and the mouth follows its amplitude. There is no voice service or microphone.
* The character, vehicle, audio and licence sources are in [the credits](../../../ASSET-CREDITS.md). The [reference prompt](reference.txt) describes the visual target. The concept is separate from the game captures.

## Reviewing the fit

The first independent viewers identified the disappearing hand behind the glazing, an ambiguous greeting, a floating free hand and overly regular palm strokes. The next viewer, given only the revised clip, could read the lean towards the window but saw the sleeve emerge from the lapel during the release. The forearm was passing through the jacket. The release now includes a step back with an outward elbow, followed by an inside pull with the other hand. The passenger settles into the seat before his trailing ankle passes the sill.

A further blind viewing identified an unsupported double step around 9.6–10.1 seconds and an abrupt knee rotation around 12.2 seconds. The entry now alternates support feet and turns the leading shoe before the sill. A separate test locks the support ankle to within a millimetre between frames. The trailing knee has a raised target through the crossing. The fingers gather, the thumbs spread for clearance, and he glances at the dashboard during the second line. The passenger belt click is audio only.

The camera on the front seat was still visible under him in the game although the neutral stage test had passed. It now rests on the rear bench. A deliberate glance across the cabin moves the eye clear of the driver's shoulder. These captures come from a timed WebGPU run before the last foot, knee and fingertip adjustments. The neutral study shows the updated movement.

The final Blender sweep sampled 1,681 poses at 60 Hz for the standard stop. Four variations covered a further 1,720 poses at 24 Hz. Only the padded seat had accepted intersections. The checks include the jacket against the forearms, hands against each other and the lap, and moving skin against the car shell, glazing and hinged door. The grip test uses the door’s moving coordinates. These sweeps do not simulate cloth, hand pressure, or the full range of crash deformations.

| At the window | On the road |
|---|---|
| ![The passenger leans towards the glass](../../../public/review/west-reach/ask.jpg) | ![The passenger in the original sedan](../../../public/review/west-reach/seat.jpg) |

![The approach to the tunnel](../../../public/review/west-reach/gate.jpg)

## Reproduce the checks

From the project root with its dependencies installed, run `node tools/run-checks.mjs encounter` and `npm run build:game`. The route tests drive the loaded Jolt sedan both ways. The fitting test loads the real model buffers with only image decoding stubbed.

For a triangle-level check with Blender on PATH, run `FPS=60 END=22 node tools/homecoming/clearance.mjs`. The tool writes the moving skin in cabin coordinates and reconstructs the door at each sampled angle. It checks it against the original shell and glass plus the other hand and lap using Blender BVHs. It separates soft seat contact from hard geometry. Intersections, including allowed contact, are saved under `artifacts/homecoming/`. Use `FROM=-3.6,-.045,-3` to change the initial offset. Set `CONTACTS=1` to collect nearest distances in millimetres. This is a sampled test of the undamaged car. It cannot prove every parking angle or a deformed car will be free of intersections.

The optional Playwright tools use local Chromium and the review machine’s software GPU. `node tools/homecoming/smoke.cjs` tests the actual compiled start and map. `node tools/homecoming/capture.cjs` samples the game renderer and advances the encounter clock between frames. The station jumps are for capture only. `node tools/homecoming/fit.cjs --motion` renders a 20-second, 24 fps motion study on a neutral stage with the first two lines and door sounds. It uses the actual models and rig. These exports do not measure real-time frame rate.

To export the character again, put the FBX from the pinned avatar’s Export folder and the five original TGAs from Textures in a single source directory. The hashes in `tools/homecoming/source.json` are checked before import. Run `blender -b -P tools/homecoming/man.py -- SOURCE public/assets/homecoming` with Blender 4.3.2. The recorded takes can be regenerated with Python, kokoro-onnx 0.6.1, soundfile and FFmpeg using `python tools/homecoming/voice.py SOURCE public/assets/homecoming` and the two pinned files in `tools/june/voice-sources.json`. The source weights stay outside the game.
