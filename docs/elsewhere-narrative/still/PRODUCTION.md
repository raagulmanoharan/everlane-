# The long way home · Production record

## Twenty-minute drive

[Start the game](README.md) · [Read the story](TWENTY.md) · [See the playback code](../../../src/narrative/still/runtime.js)

The first decision was what to repeat. We kept one view through a windscreen, one question and the view of the sea at the end of the tunnel. We cut the announcement of an hour, radio listings, repeated voicemail, abandoned wardrobe and the conversations interpreting the reconstruction. There is one direct acknowledgement of Noah’s death. No response prompt appears.

The [timed script](../../../src/narrative/still/script.js) has 93 required lines, 444 words and 142.07 seconds of recorded speech. Up to seven extra lines depend on actual observations. The surname, location and marriage have no pop-up explanations. The original take lengths and voices are unchanged. A short reply can stay visible after the speaker stops moving their lips. The driver can take any road and continue on it after 20:00. New saves use `still20.` with the story tag `still-20`. The previous `still.` data is untouched.

### First observations and corrections

Two isolated agent reviewers saw the first build’s 166 captioned gameplay samples in order, without audio. Both inferred the estranged couple, Noah, Clara’s repeated drives and Daniel accepting her invitation. They independently understood the changed answer and the second “Now.” Both missed what the driver did with his arm at 19:33. One recognised his decision tentatively from Clara’s look. The other waited for a reply.

- Give the empty driver’s seat the same space in all three views. At 19:35 the same view contains two people. Come back inside before Clara looks up. Keep the latch and footsteps out of this last passage.
- The earlier sampling tool reset the visit record whenever it skipped to the next caption. Both readers saw the house direction five times in that sample. The test now holds the location for 200 seconds with repeated restores and checks one line. The final sampling run uses a continuous clock.
- Move the credits to the game’s credits page. Remove the lingering title after loading a completed save. Keep the previous camera and fade back to the road within the twenty minutes.
- Use the existing 31,724-byte car contact edit for the key, belt and door with a generated fallback. Schedule sounds against the audio clock so three rings or several footsteps can remain separate on a slow frame. No new assets or paid generation.

A third reviewer received the revised captioned samples in order and the standalone first-drive sheet. They read the two attempts and the change at the end independently. “I think Clara finally contacted the living, estranged Daniel outside the memory experience, and he came and stayed beside her, though the solo drive afterward leaves me unsure whose next drive it is.” The empty passenger seat when control returned made them reconsider the reunion. We gave the shared look its own ending. The story title now appears on black between the two people and the return to open driving. It clears before the road comes back. A fourth agent saw just the last 48 seconds, silently. They took the title for the end of a prologue and read the road as their turn to drive. Without the earlier context they could not tell whether the passenger remained.

A separate agent heard the last stretch directly from the browser mix without the script, visuals or captions. They caught every word and recognised the invitation and the reply about the stairs. They found Daniel occasionally stiff, the end of “You came?” abrupt, and the silence hard to interpret by sound alone. The silence accompanies the repeated view. Keep that picture and sound together in future tests. The motor at the very end of the recording was the browser test pressing the accelerator.

### Actual gameplay · Provisional

The first seven images are from the revised continuous story clock in Chromium with software rendering, sampled at controlled times and selected road positions. The last three are from real-time playback of a save at 19:30 in the final build. See also the [closing title on black](frames/short-close.jpg), actual gameplay at 19:56. These captures show framing and screen text. They cannot establish player response or frame pacing.

| Waiting | The turn | The first reply | The hall light | The second reply |
|---|---|---|---|---|
| ![Actual gameplay at 00:05](frames/short-opening.jpg) | ![Actual gameplay at 02:35](frames/short-now.jpg) | ![Actual gameplay at 05:59](frames/short-no.jpg) | ![Actual gameplay at 06:20](frames/short-light.jpg) | ![Actual gameplay at 11:12](frames/short-yes.jpg) |
| Alone again | The sea | Two in the car | She turns | Back on the road |
| ![Actual gameplay at 11:30](frames/short-again.jpg) | ![Actual gameplay at 15:48](frames/short-sea.jpg) | ![Actual gameplay near 19:40](frames/short-two.jpg) | ![Actual gameplay near 19:51](frames/short-turn.jpg) | ![Actual gameplay after 20:00](frames/short-road.jpg) |

### Checks

- `node tests/story-still.mjs` checks four accelerated drives, saved and restored at intervals. All 93 required lines survive parking, missing all landmarks, visiting them and reversing. At quarter-second resolution, the camera and fades leave 988.75 seconds under player control. Sampling at 60 Hz gives 988.57 seconds.
- `node tests/story-v7-audio-browser.mjs --still` decoded and started 100 cues in Chromium, including 47 seated speech envelopes. Maximum duration difference was 0.071 ms. Caption hold, mute, interrupted playback and missing-file fallback passed. The older V7 bank passed its separate 200-cue check.
- An automated real-time Chromium run of the first edit lasted 1,227.3 wall seconds from the start of play for 1,200 story seconds under software rendering. It spent much of that time parked, changed camera, fetched 89 distinct required recordings and returned to the same road in third person with no browser error.
- After revising the camera we checked 166 samples in order from the running game. All 93 required captions and one optional caption were present. A separate test covers parking by the house and repeatedly restoring the session. The direction plays once.
- Late frames could stop speech when its caption cleared. The final build lets the recording finish, parks the wipers in the dry room and restores their setting on the road. After the audio change we replayed the last 104 active seconds from a save in Chromium. The invitation and final responses came through in the recorded game mix. The key and belt sounded, the door stayed quiet. A separate test drove on, reloaded and continued along coast-feeder-88 in third person at 1,200 with the title hidden and no replay.
- In the final build we repeated the last 30 seconds and return from a save. The title appeared on a fully opaque black field, cleared by 20:00 and stayed hidden on reload. Continuing in third person restored the car on coast-feeder-88 at station 428 after driving from 430. No script or HTTP errors were observed.
- `npm run build:game`, `npm run test:narrative` (34/34), the entry-device tests and the final 32 sound checks passed. The 260 MiB local package has 1,130 entries including `PLAY.txt`. It selects this drive by default when opened through a local server. Its SHA-256 is `7db5a2c17ba783d9383ee45ad65d8b32a97366d9485d79cdd3732a8e65e7b004`.
- This build’s `dist-game/index.html` and the private preview entry `twenty.html` have SHA-256 `70dac3c348aa9adc8c04f70dc794418100f4c70e0a8fdd738e867e744e7455a9`. Query `?story=still&mode=elsewhere` selects the new edition. The compatibility renderer adds `&graphics=safe`. There is no production release.

The cast still uses the original Kokoro rehearsal voices and the existing Rocketbox models. Noah is heard behind the two front seats. No child or bag is shown. Human playtesting, native MacBook graphics and phone validation remain open.

## Previous one-hour study · Archived

The timings, recordings and graphics below describe the older branch checkpoint.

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
