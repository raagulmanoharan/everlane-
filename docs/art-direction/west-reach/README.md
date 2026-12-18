# West Reach · The man who misses home

An elderly man in a saffron check jacket and a red carnation lifts his hand at a gravel pull-off on West Reach Road. The way home is signposted. Nothing tells you whether to stop.

[Timed cabin audio](../../../public/review/west-reach/ride.mp3) · [Motion study with sound](../../../public/review/west-reach/boarding.mp4) · [Voice test with shortened pauses](../../../public/review/west-reach/voice.mp3) · [Road concept](concept.webp) · [Costume concept](sunday.webp)

![Boarding on West Reach Road](../../../public/review/west-reach/entry.jpg)

## Play the encounter

On an ordinary drive the encounter becomes possible after 30–45 minutes spent moving on the ground. Time carries over between visits in the same browser. Take West Reach Road towards Dunwich from the east. The lay-by is about 1.15 km before the tunnel. Drive on by to decline. Pull onto the gravel on the left and come to a stop alongside him for 1.35 seconds to offer a lift. Stopping in the travel lane leaves you in control. There is no passenger marker, route override, button, reward or explanation.

For a quick review open the game with `?encounter=homecoming`. You start about 40 m before the lay-by. Steer left onto the gravel, straighten up alongside him and hold **B** or **Space** to stop. **C** changes cameras. Drag left to look across the front seat, double-click to look ahead. Choose **West Reach Tunnel** or **Dunwich** in the existing map if you want directions. Aim for a quiet drive around 50–65 km/h so the conversation has room to finish before the tunnel.

* `?encounter=homecoming&stop=1` starts parked with the passenger door in view. Press Shift once on load to enable sound if the browser needs a gesture. The review angle recentres on departure. Manual look takes over immediately.
* Add `&view=cockpit` for the driver's seat or `&speech=off` to test subtitles without loading the five MP3s.
* Review links bypass the wait and always leave a paper. They never read or write the ordinary passenger clock. A missed opportunity starts a fresh quiet interval. The encounter is complete when the seat is empty again. A reset or reload during the ride leaves him eligible at the original pull-off on a later approach. The game starts a fresh drive on reload, so the conversation also starts over.

## The conversation

| Moment | Passenger | Direction |
| --- | --- | --- |
| At the window | Going towards Dunwich? | Let him bend to see the driver. The glass softens his voice. |
| After he settles | God, I haven’t been in one of these in years. | A small glance, two uneven passes of his palms for warmth. Leave twenty seconds to the car and the weather. |
| Moving again | Do you ever miss a place while you’re still there? | He looks towards you, then away. Leave just over six seconds. |
| After a pause | I used to sit in my kitchen, looking out at the garden, and feel terribly homesick. | Let the last part take its time. Four seconds of quiet. |
| Looking ahead | Never understood that. | Let the thought go unanswered. |

There is no line for the driver. The last three lines wait if the car is stopped. A soft seatbelt tone can recur a few times, starting three seconds after the last line. It dies with the passenger.

If you take a detour he stays at least 225 seconds of driving. After the next bend, he can leave at a later moment when the seat is hidden. Look down at the cushion to see the optional folded local paper dated Friday 4 November 1983.

## How it fits the game

* The current survey, surface, route planner and Jolt car remain authoritative. The stone wall returns around the pull-off use the same sections for rendering and collision. The roughly 210 m arched bore follows successive road cross-sections, with guardrails on both sides. Rain, light and headlamp changes follow depth in the bore.
* The character uses a fitted Microsoft Rocketbox adult. The [costume study](sunday.webp) is an ImageGen reference. He looks dressed for a summer wedding on an empty island in the rain. In Blender, `tools/homecoming/sunday.py` bakes the saffron and cream windowpane into his original clothing UVs, retaining the shadows and cloth detail. One extra skinned mesh holds the facings, teal collar, spotted silk, carnation, buttons and pocket square. The folds inherit skin weights from the underlying jacket and the flower shares a single pin. The game loads no extra clothing textures. The GLB contains a bind skeleton. A separate 22 KB track contains torso, hand, shoulder, leg and gaze samples baked in Blender from four Microsoft Rocketbox performances. The greeting plays once as the car comes near. The walk follows the recorded heel lifts, arm swing and torso turns, with each foot pinned in world space during its support phase. Both shoes turn into the stop on separate steps. The last part of the approach bows away from the door on long oblique walks. The animation in `src/passenger-performance.js` and `src/passenger-rig.js` uses measured cabin coordinates. Walk length adapts to where you stop. A single continuous rig crosses from the road to the cabin, pulls the original door and moves with the vehicle. Camera controls remain available. The brake holds during boarding. The instant camera moves to the rear bench to clear the seat and remains accessible with **P**. Seat load adds 70 kg of downward force with a moment around the car’s centre. It does not change the driving tune.
* The encounter clock and survey are small. Scenery is built only near the pass. The actor streams within 425 m only on an eligible drive. A late download defers the appearance until a fresh approach. Only this passenger needs his own five recordings. They play through the existing audio bus, one line ahead, with a local subtitle fallback. The five files together occupy 176,620 bytes, down from 188,380. The original voice came from a text description in Qwen3-TTS VoiceDesign. Pocket TTS uses that same fictional voice for the new readings. The actor has a lead-in or a reply to react to in each performance. The edit preserves his breath, pitch and speed. A few very short filtered reflections on the four seated lines put him in the cabin. The mouth follows the amplitude of the playing clip. There is no voice service or microphone.
* The character, vehicle, audio and licence sources are in [the credits](../../../ASSET-CREDITS.md). The [reference prompt](reference.txt) describes the visual target. The concept is separate from the game captures.

## The pull-off and tunnel

The man waits in a recess between two rocks. If a vehicle runs close to the back of the bay he steps away. The pickup checks the car’s heading, the room needed to swing the door and the position of the man along the passenger side. The footsteps sample the local ground with the suspension settled. He waits almost a second after asking for Dunwich before reaching for the door.

The roughly 210 m bore has two failed fittings. The stone, glass and cabin use the same lamp positions. Listen for the tyres reflecting off the masonry as the patter on the roof recedes. When the last line has settled, a moving car must spend more than 0.68 continuous seconds in deep shade with the man out of sight. Glancing at his knees or seeing him in a live mirror interrupts the count. So do a working lamp, changing cameras, pausing and taking a photo. He never fades in front of you. A missed opportunity can carry the ride beyond the exit.

The recorded lines are unchanged. Speech, the glance, the open doorway, the passenger’s weight and the closing latch follow the performance. The soft sleeve sound breaks the twenty seconds of rain. In the listening study the approach to the tunnel is compressed to fit the audio preview. The actual drive uses distance along the road.

A returning reviewer saw the door move before the trailing foot lifted and read the palm motion as a soft clap. The final pivot holds the door fully open until 3.26 seconds into entry. The shoulder stays near the pull while the hips move onto the seat. The hand releases just before the latch, letting the door finish on its own momentum. He cups one palm while he rubs warmth back into the other.

## Earlier fit reviews

The first independent viewers identified the disappearing hand behind the glazing, an ambiguous greeting, a floating free hand and overly regular palm strokes. The next viewer, given only the revised clip, could read the lean towards the window but saw the sleeve emerge from the lapel during the release. The forearm was passing through the jacket. The release now includes a step back with an outward elbow, followed by an inside pull with the other hand. The passenger settles into the seat before his trailing ankle passes the sill.

A further blind viewing identified an unsupported double step around 9.6–10.1 seconds and an abrupt knee rotation around 12.2 seconds. The entry now alternates support feet and turns the leading shoe before the sill. A separate test locks the support ankle to within a millimetre between frames. The trailing knee has a raised target through the crossing. The fingers gather, the thumbs spread for clearance, and he glances at the dashboard during the second line. He leaves his belt unfastened. The close sound comes from the door latch.

The camera on the front seat was still visible under him in the game although the neutral stage test had passed. It now rests on the rear bench. A deliberate glance across the cabin moves the eye clear of the driver's shoulder. The in-game frames come from the timed WebGPU capture. The separate motion study uses the same rig under neutral light.

A later blind review flagged a rigid signal, both shoes pivoting together and a hand-warming gesture that read like a clap. Those prompted the performance tracks, separate foot turns and a change in the contact angle of the fingers. A three-frame sleeve crossing at one oblique stop prompted the curved approach. A repeat of that approach at 60 Hz passed 963 samples through the first two seconds of the door movement.

The next blind reviewer found the walk, lean, duck and planted step readable. They saw no obvious body penetration. They identified the clearest remaining miss at 10.75–13.15 seconds, where the left fist closed beside the inner door pull. The wrist now turns along the sloped bar, curls less and lifts away on release. A regression check measures the last middle-finger joint against the handle triangles in door space. The forearm follows the wave more gently, and the lower hand follows the other palm during the warming gesture. The outer latch release, final foot pivot and hip slide still merit a live-action reference.

A blind viewer picked out the stiff, upright back and hovering fingers around 13.5–14.6 and 18.5–20 seconds. In the previous pose there was a 10 cm gap between his jacket and the seat at mid-back level. The pelvis now sinks on release, the lumbar joints follow the rake of the seat, and the neck and shoulders round forward. He leans forward briefly to warm his hands and rests against the seat again. The fitting test measures that return against the actual sedan mesh from three stopping positions.

A second viewer could see his back resting against the seat in profile but still saw arched hands in the front view. The fingertips cleared the cloth by only a few millimetres, while both palms were about four centimetres above it. Lowering the wrists independently and straightening the fingers brought the heels of the hands to within 3–6 mm of the thighs. There is now a separate check for the palms. The [comparison on the review page](../../../public/review/west-reach/index.html) uses the same cockpit angle for both poses.

An independent viewer of the next version described him as reasonably comfortable but formal, with both hands landing together. The lower hand now returns about four tenths of a second before the upper one. Each shoulder drops after the hand on that side makes contact. A small patch of vertex shading follows the weight of each palm on the cloth and clears when he lifts it. The buffer stops changing once he settles. No shadow map or extra mesh is required for the hands.

In a final blind comparison of the two cockpit stills, the viewer preferred the revised pose for the lower shoulders, backrest angle and palm support. They still flagged the raised knees and the similarity of the hand shapes. The same avatar and sedan are in both frames. The clothing differs, so this was a visual check of the whole image. The footwell check uses actual ankle positions.

The Blender sweep sampled 1,861 poses at 60 Hz for the standard stop including the greeting. Four variations covered a further 2,008 poses at 24 Hz. Only the padded seat had accepted intersections. The checks include the jacket against the forearms, hands against each other and the lap, and moving skin against the car shell, glazing and hinged door. The grip test uses the door’s moving coordinates. These sweeps do not simulate cloth, hand pressure, or the full range of crash deformations.

| At the window | On the road |
|---|---|
| ![The passenger leans towards the glass](../../../public/review/west-reach/ask.jpg) | ![The passenger in the original sedan](../../../public/review/west-reach/seat.jpg) |

![The approach to the tunnel](../../../public/review/west-reach/gate.jpg)

## Reproduce the checks

From the project root with its dependencies installed, run `node tools/run-checks.mjs encounter` and `npm run build:game`. The route tests drive the loaded Jolt sedan both ways. The fitting test loads the real model buffers with only image decoding stubbed.

For a triangle-level check with Blender on PATH, run `FPS=60 END=22 node tools/homecoming/clearance.mjs`. The tool writes the moving skin in cabin coordinates and reconstructs the door at each sampled angle. It checks it against the original shell and glass plus the other hand and lap using Blender BVHs. It separates soft seat contact from hard geometry. Intersections, including allowed contact, are saved under `artifacts/homecoming/`. Use `FROM=-3.6,-.045,-3` to change the initial offset. Set `CONTACTS=1` to collect nearest distances in millimetres. This is a sampled test of the undamaged car. It cannot prove every parking angle or a deformed car will be free of intersections.

To include the actual sloped road and sprung suspension, run `BAY_LEFT=5.25 BEGIN=-4 END=5.95 FPS=24 CONTACTS=1 node tools/homecoming/clearance.mjs`. Repeat with 4.5 and 6.1 metres. Set `LEAD` for a stop farther along the bay. To scrutinise the release use `BEGIN=4.51 END=5.95 FPS=60`. The fourth field in each entry row of `contact.json` through 5.6 seconds is clearance between the left hand and the moving pull, in millimetres.

The optional Playwright tools use local Chromium and the review machine’s software GPU. `node tools/homecoming/smoke.cjs` tests the actual compiled start and map. `node tools/homecoming/capture.cjs` samples the game renderer and advances the encounter clock between frames. The station jumps are for capture only. `node tools/homecoming/fit.cjs --motion` renders a 24-second, 24 fps motion study on a neutral stage with the first two lines and door sounds. It uses the actual models and rig. These exports do not measure real-time frame rate.

To export the character again, put the FBX from the pinned avatar’s Export folder and the five original TGAs from Textures in a single source directory. The hashes in `tools/homecoming/source.json` are checked before import. Run `blender -b -P tools/homecoming/man.py -- SOURCE public/assets/homecoming` with Blender 4.3.2. Download each file in [motion-sources.json](../../../tools/homecoming/motion-sources.json) as `<key>.fbx` to SOURCE. Run `blender -b -P tools/homecoming/performance.py -- SOURCE src/west-reach-takes.json` to regenerate the four small tracks.

## Reproducing the voice

A blind listening pass compared three cuts against the previous recording under shuffled filenames. The reviewer preferred the breath after “God” and the quiet ending in one cut, and the question and kitchen memory in a second. The final cut combines those choices. A second listener heard a slightly rehearsed question, a long wait for a reply and a distracting belt chime. The final mix keeps the hesitant question, trims 1.2 seconds from the pause after “homesick” and softens and delays the chime. The voice-only audition shortens the gaps. The cabin recording keeps the twenty seconds after “years” and uses simulated driving inputs.

The [recording notes](../../../public/assets/homecoming/voice.json) pin the synthetic speaker reference, ONNX export, prompts, seeds, edit points and gains. The extra sentences in those prompts were cut. The subtitle text and timing are in `src/homecoming-script.js`.

1. Use Python 3.12 with NumPy 2.3.5, ONNX Runtime 1.32.0, SoundFile 0.14.0, SentencePiece 0.2.3, SciPy and FFmpeg with libmp3lame. Download `pocket_tts_onnx.py` and the FP32 `onnx/english_2026-04/` files from the pinned export to a folder outside the game.
2. Run `OPENBLAS_NUM_THREADS=1 python3 tools/homecoming/voice.py render /path/to/export NEW_DIRECTORY`. Listen to the uncut WAVs before editing. Generation can vary across machines.
3. Run `python3 tools/homecoming/voice.py edit NEW_DIRECTORY`. This writes the five MP3s, their checksums and the short audition. Check the cut durations against the story, captions and motion study when changing takes.
4. Run `node tools/homecoming/listen.cjs` with Playwright and Chromium to capture `artifacts/homecoming/ride.webm`. It records the game’s real-time mixer at the master before limiting, checks playback and mouth activity for all five cues, and verifies weather and motor audio. The review MP3 uses a constant gain and short fades at the ends. Use `node tools/homecoming/fit.cjs --motion` for the 24-second stage study.

## Reference footage

The optional offline tool `tools/homecoming/pose.py` estimates a single person's movement from a video. Use Python 3.12, MediaPipe 0.10.33, OpenCV, NumPy and Google's [Pose Landmarker Full v1](https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task). Keep personal footage and tracks outside this repository. Run `python3 tools/homecoming/pose.py /path/to/clip.mp4 /path/to/pose_landmarker_full.task /path/to/track.npz`. The output contains timestamps in milliseconds, 33 hip-relative position estimates, normalised image coordinates and per-joint confidence. Missing frames have zero confidence and NaN coordinates. It contains no sound or video.

On the 480-frame study used for the last blind review, before the inner door grip revision, the detector returned a pose on 464 frames. For both wrists, the lower of presence and visibility exceeded 0.6 on all 48 frames of the initial wave. During the door crossing from 9.2 to 11.68 seconds it cleared that threshold for both wrists in just two of 60 frames. These scores indicate the model’s confidence. They cannot establish the accuracy of the joint positions. Use a steady full-body shot, a second angle where available, and check hand and foot contacts against the actual car. This is a motion reference, separate from the in-game tracks. Camera depth, individual fingers and hidden limbs still need fitting.
