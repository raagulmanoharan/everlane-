# The long way home · Rehearsal record

The [structure checkpoint](https://github.com/raagulmanoharan/everlane-/commit/f8b75d2e34896ae6d409ef959fa749f8276e408b) precedes the integration. This is a separate story study. It replaces no published edition. The frame studies below come from the actual browser renderer in compatibility mode. Scene samples use controlled story times and, for the house and cinema, surveyed road positions. They are provisional and do not establish real-time playback speed.

| Moment | In-game evidence | What changed |
| --- | --- | --- |
| I · Stranger | [First image](frames/opening.jpg) · [Headland Approach](frames/start.jpg) | Start by seeing the empty driver’s seat from the house. Give the driver the same view into the car again later. |
| II · Repetition | [Tin](frames/rider.jpg) · [House](frames/red.jpg) · [Picture field](frames/field.jpg) | The road signs support Clara’s directions. The same FM phrase, phone call and recorded question come back. Clara tries a different answer and the door still shuts. |
| III · Memory | [At the house](frames/seat.jpg) · [From the kitchen](frames/home.jpg) | Follow the sound of seven steps to the hall light. Daniel asks to go the way Noah liked. |
| IV · Beautiful lie | [Tunnel](frames/tunnel.jpg) · [After the bend](frames/beautiful.jpg) | Clara’s “Now” falls exactly on the same tunnel mouth twice. This time the person she’s talking to answers. |
| V · Last repetition | [After the island](frames/dark.jpg) | The same camera looks across the stationary sedan. The sound of the door and the footsteps are absent. No checkout instruction asks him to stay. |

### Implementation

- Direction and integration covered the screenplay, locations, timing, environmental changes, persistence, mix, scene assembly, browser captures and QA. The camera specialist fitted the shared camera and sleeve motion in [shot.js](../../../src/narrative/still/shot.js). The voice specialist handled casting, synthesis, transcription checks and pickups.
- [The director](../../../src/narrative/still/director.js) uses active seconds. At a quarter-second sampling interval, 3,129.25 of the 3,600 seconds allow normal driving. The existing sedan, physics, house, screen, coastal set, rig and wardrobe are reused. The memories suspend the real vehicle and restore the road and camera. Checkout parks the car in place. The short coastal passages are authored movements. No invisible steering sends the player around the county.
- [The script](../../../src/narrative/still/script.js) has 156 mandatory lines and seven optional lines across six observed situations. None of the mandatory dialogue needs a successful pickup, a visit, a particular camera or a speed threshold. The historical trip is a memory even when the player never visits Greyhaven. The road-specific comments require actual observation. The return comment requires a previous sample at the same station, travel over 410 metres away and a return more than 45 seconds later.
- The key art and print material come from captures. No new character model was made. Clara uses the existing passenger, tin and seated motions. Noah is heard and addressed in the back seat. There is no visible child model. The hospital bag and coat are dialogue details. The hand on the gear stick and the slide under the seat are described. The walk to the front door plays through sound and a reverse angle. North Meridian is suggested with darkness and a practical light. There is no detailed new facility interior.

### Voice and sound

Local [Kokoro 82M v1.0](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/tree/1939ad2a8e416c0acfeecc08a694d14ef25f2231) provided British stock voices for the rehearsal. The listed weights use Apache 2.0. No voice cloning. Daniel uses Fable with George, Lewis and Daniel. Clara uses Isabella with Emma and Lily. Noah uses a pitch and formant adjusted Fable, Emma and Isabella blend. Mum uses Lily with Alice. Reception uses George with Daniel and Fable. The reception voice also reads the local listings. The short original radio instrumental was generated with Sound. The game has no added score.

The bank uses 151 distinct speech files. Repeated lines deliberately reuse the original recording. With the radio music, the delivered additions total 2,214,884 bytes on disk. The game requests lines as they approach. A local Whisper pass supported the agent’s listening checks. Proper names and tiny answers were unreliable in the automatic transcription. The actor performances, laugh, short breaths, lip movement and spatial mix still need human direction. The current family exchange is performed with synthetic voices.

### Independent reviews

These were separate agent reviews. No human playtest was conducted.

- A fresh reader of the written treatment followed the household, the invitation and the waiting. They could not tell what Clara believed during the hour or why the story went back to Noah. The revision gave her a line about being unable to ring Daniel after a visit. He now asks for their son’s route. A proposed hint that she suspected him was rejected to preserve the simultaneous recognition.
- A fresh listener heard an abridged edit in mono and then saw a contact sheet. They moved from believing Clara was remembered to thinking Daniel was, then understood that both had arrived. At 01:06 the woman exchange felt disjointed. At 02:55 the tickets might have been cinema tickets. At 04:40 the walk sounded too regular. At 06:26 the family banter had conspicuously even timing. The revision removed a redundant question, named check-in, varied the footsteps and shortened the responses to the biscuit accusation. Three vocal tails were trimmed. The earlier and revised timings were checked by ear. The interruption at 07:42 was the listener’s strongest moment. They couldn’t identify the final action from sound alone.
- A third agent reviewed the previous 93-second ending without earlier story information. They understood the hesitation, but at 00:47 the fingers appeared to grip an invisible object. At 01:18 they wondered whether the scene required input. The hand now leads out of frame toward the driver’s side. Clara looks away, loosens her grip and only turns back in the last sixteen seconds. The actual door and latch remain behind the camera. The arm falls outside the portrait crop.

### Verification

| Check | Result |
| --- | --- |
| `npm run build:game` | Built 1,129 files. Vite reported the existing Jolt browser external and large chunks. |
| `npm run test:narrative` | 34 of 34 checks passed. Includes the original cast, fields, saves, roads and effects. |
| `node tests/story-still.mjs` | Four accelerated hours with repeated save restores. Stationary, unrelated roads, landmark visits and return journey. 161, 160, 164 and 162 cues respectively, counting four radio cues. The full story lands on each. |
| `node tests/story-v7-audio-browser.mjs --still` | Chromium decoded and started 163 lines. Captions, interruptions, missing files, mute and 73 seated voice envelopes passed. Maximum decoded length discrepancy 0.071 ms. The audio graph was disconnected for this automated check. |
| `node tests/story-v7-audio-browser.mjs` | Original 200 lines and 27 rider envelopes passed. |
| Shared effect memory | The first phone and tin sounds exceeded the existing 1 MiB test. Shorter resonances brought the mono bank to 1,047,148 bytes. Eight-entry cache cap retained. |
| Packaged WebGL test | Story Mode, throttle, change camera, close and Continue. The test resumed from 61.04 s at Headland Approach station 427 in [third person](frames/continue.jpg), with no browser errors. The first menu took 83.25 seconds, play 88.35 seconds from navigation, second menu 56.90 seconds. These are cold and repeated software-rendered runs under concurrent load, before the final timing adjustment. |
| Native graphics | This Linux headless host could not initialize a native WebGPU device. The verified route uses the existing WebGL option. No MacBook, physical mobile, native frame-time or long-run memory claims. |

The excerpt tests and clock simulations do not establish the emotional pacing of a continuous hour. Full seated playthroughs, final human review and native hardware profiling remain open. This is a playable rehearsal.

### Packaged checkout

A separate clean browser context was given a test save at 3,500 s with the driver in third person. The final packaged build entered the cabin, requested all six remaining recordings, reached [the gesture](frames/move.jpg), [Clara’s turn](frames/turn.jpg) and [black](frames/black.jpg) at 3,600 s, then restored [third person on the same lane](frames/continued.jpg). No browser errors were reported. This was a targeted save test in headless Chromium.

The packaged entry has SHA-256 `6626f9d19b84acde6c9ee67b6d96fd028e9d537c1d08b96435f85d7371bd7f4f`. The personal preview uses a second HTML entry, `/still.html?story=still&mode=elsewhere&graphics=safe`. The original preview and the default story are unchanged.

### Review media

The game checkpoint is [85bbdd9](https://github.com/raagulmanoharan/everlane-/commit/85bbdd9d565df50531ddd6ff96669e320ced4586). The [PDF](treatment.pdf) presents one act per page. The [listening edit](listening-cut.mp3) contains selected provisional dialogue, effects, game ambience and the original radio cue. The pauses are much shorter than on the road.

The [93-second scene](last-repetition.mp4) shows 1,395 consecutive in-engine frames starting at 58:27. The browser capture advances the game at 15 frames per second with captions. It plays at story speed. The matching audio was mixed separately with the same takes and cue times. It is unsuitable for timing the renderer or assessing the actual spatial mix.

A fresh agent given five revised game captures and the accompanying sound saw Clara turn away, a sleeve enter and Clara look back. They wondered whether a window had opened and could not read the decision from that fragment. The listener who had heard the longer story then looked at the same sequence and read Daniel as staying beside Clara. Neither could see the object of the reach. The cut is more legible in context. A human player should check the preceding door sounds against the final silence before sign-off.
