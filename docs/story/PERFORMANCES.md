# Elsewhere V6 · Performing the rides

[Brief](../elsewhere-narrative/STORY_MODE_V6.md) · [Exact lines](../../src/narrative/v6-lines.js) · [Timing and eligibility](../../src/narrative/v6-sequence.js) · [Asset register](ASSET_REGISTER.md) · [Verification log](QA_REPORT.md)

Two people can take the passenger seat. The photographer fills silence before he discovers what he cannot remember. The Stranger listens long enough to hear something from the other room. A viewer should be able to tell them apart with the sound off, then recognise the behaviour when the sound returns.

The tables give acting direction. The sequence and line files remain authoritative. Times between utterances start at the end of a line. A moving-time gate waits for the car. The movement changes below use the current skeletons, recordings, car and on-screen cuts. The two meshes now use the [offline GNM face fit](CAST_AUDIT.md). Voice sources and the original motion clips are unchanged.

## The photographer

An old habit comes back before he has time to think about it. He is cold outside, relieved to sit down, then suddenly self-conscious about the camera.

| Cue | Action to play | Watch and listen for |
| --- | --- | --- |
| Coastal lay-by, minutes 10–20 | Stand outside the lane. Raise the free hand again if the driver takes time to notice. Let a small shiver tighten the shoulders while the case weighs down the other side. | Clear silhouette, feet on the verge, SLR against the jacket. Passing without stopping leaves the road quiet. |
| Boarding, 0–2.4 s · 01 | Bend to the wet glass. Check the seat briefly, then ask the driver. Let “that way” do the asking. | Shoulder strap, head below the roof, no arm through the glass. |
| 2.4–5.97 s · dashboard | Rotate the long case handle across the body. Load the right fingers before the left lets go. Lift the free hand away from the other wrist toward the door. The bag reaches the footwell before he settles back. | Review the handoff around 3.2 s from the actual dashboard camera. Check both hands against the handle on the separate, faster prop clock. |
| 5.97–7.4 s · buckle, then 02 | Eyes down at the tongue. Let the buckle land before the wrist returns to the SLR. “Lovely” is an exhale. | Clasp, breather, door seal and 71 kg of seat load. The camera returns to the player's previous view. |
| 03–06 · after 20 s moving | Find the light outside before turning the head. On the memory of his wife, lower the gaze. A small smile starts before her quoted complaint ends. | The smile fades. The hand stays on the camera. Cold contractions ease as the cabin warms. |
| 07–11 · after 30 s quiet | Start again almost to himself. Give the face between the photographs time to trouble him. Look to the driver for the short question, then back down as the driver replies. | No smile on 09. No second speaker's mouth movement on 11. Allow the eyes to arrive before the heavier shoulder turn. |
| Shutter · after 12 s moving | Keep the SLR low. Index settles onto the release, eyelids close briefly afterwards, thumb lifts off the lever and settles. | The release is a small pressure change. No flash, new camera angle or raised camera. Listen for one shutter. |
| 12–14 | Apology, a quick admission, then 45 s of quiet before asking to get out. | The rider may remain visible until an unseen exit or a safe stop. The later sound belongs to an empty seat, at least 120 s after actual departure. It must never replay his movement. |

## The Stranger

He has already come to terms with what the driver has just noticed. His discomfort comes from listening hard, with no theatrical warning in his voice.

| Cue | Action to play | Watch and listen for |
| --- | --- | --- |
| Upland bay, minutes 30–40 | Meet the headlights with a single open palm. Let the elbow fall before the fingers. Keep looking at the driver. | The sightline starts on the verge. No camera, case or photographer's repeated hail. |
| Boarding | Study the seat through the glass a little longer. Hold on the lamps while the door sounds. Return to a restrained profile at 6.34 s. | Both shoes, 76 kg of load, a closed door and fastened belt. The player can pass in silence. |
| First 30 s moving | Rest the hands over the knees with unequal pressure. Look outside once, fold in and glance across once. | Quiet is part of the performance. Fingers follow the fabric without floating. |
| 01–06 | Ask simple questions. Wait for answers. Glance across on 03, down on 05. Let the six-second gap before 06 register. | The driver's uncertainty is familiar to him. Keep the hands low. |
| 07–13 · after 40 s quiet | Bring one shoulder back and uncurl the far hand on the questions. Keep most of the weight in the backrest. | No pointing, shiver, repeated big gesture or ominous emphasis. Driver replies occur on 08 and 12. |
| 14–16 · after 30 s quiet | Look to the driver. “Wait” asks for silence. Keep four seconds free for listening. | Reuse the opening paper turn. The source is offscreen. |
| Paper turn | Eyes lead by about a tenth of a second. Tip the ear at 0.15–0.64 s. Let the shoulder follow, blink around 0.93 s, and ease the fingers across the cloth while exhaling. | Check the skinned face, collar, fingertips, knees and seat through the turn. The eyes recover without drift. No camera cut or added sting. |
| 17–19 | Look for confirmation, then quietly share the warning after a seven-second pause. Hold direct eye contact if the driver looks back. | At a safe stop the exit returns via the road to the vacant seat. Otherwise check direct view and mirrors before removal. No further speech from him. |

## Other performances

| Role | Beginning | Turning point | Last beat |
| --- | --- | --- | --- |
| Woman / June | One voice throughout. Find the rain before the car. Correct the colour almost as an afterthought. | The remembered afternoons had no destination. Let “very happy” be a discovery. On hearing her brother, recognise his voice before explaining it. | The rain and the sea are easier to recall than a name. Respect the long gap before loss05. Her seat remains physically empty on the final coast. |
| Man / researcher | A patient interviewer in a different room. Leave space for answers. | Ask the questions about the road and stop only when the drive earns them. Move the chair and turn the same paper during the interview. | The driver's answer interrupts his certainty. “Leave it running” is a practical instruction. Drop the room after the loss. |
| Driver | Anonymous at the wheel. Body follows steering, suspension and input. Brief, slightly delayed responses to both riders. | “Yes” answers the researcher's question without taking the camera from the player. “Is she alright?” comes before any concern for himself. | Wait for the player to restart the car. Return to the window, never to another passenger. |

## Rig and performance limits

The current Blender source uses [Microsoft Rocketbox](../../tools/homecoming/source.json) under the [included MIT notice](../../public/assets/narrative/people/LICENSE.txt). The two riders share an 80-joint Bip01 rig. The Stranger uses the adapted hitchhiker model. The only authored GLB actions on the photographer are the camera and case tracks. The [motion bake](../../tools/homecoming/performance.py) samples the [source takes](../../tools/homecoming/motion-sources.json). A 22,197-byte marker table feeds [body movement](../../src/passenger-performance.js) and the [limb solver](../../src/passenger-rig.js). The V6 adapters own [cue reactions](../../src/narrative/passenger-encounter.js), [fingers and props](../../src/narrative/character.js) and [the cabin](../../src/narrative/passenger-cabin.js). The separate driver rig maintains steering-wheel contact.

Use the following shipped asset sizes as limits for a replacement trial. The last column estimates a full RGBA8 texture upload with mipmaps from the source dimensions. It excludes buffers, decoder memory, framebuffers and duplicates. It is not a measured GPU allocation.

| Rig | GLB bytes, desktop / phone | Far → mid → close triangles and draws | Texture estimate, desktop / phone |
| --- | --- | --- | --- |
| Photographer | 1,868,244 / 1,361,636 | 1,593 × 2 draws → 7,398 × 4 → 18,930 × 7 | 21.3 / 5.3 MiB |
| Stranger | 1,305,804 / 937,516 | 1,585 × 2 draws → 6,954 × 2 → 14,452 × 3 | 17.3 / 5.3 MiB |
| Driver | [1,595,068 desktop](../../public/assets/anonymous-driver/validation.json) | 7,588 on the validated asset | Existing shared vehicle budget |
| June and researcher | 0 character GLB bytes | 0 body draws | 0 character textures |

Phone riders retain the same geometry with four 512 px images. Keep only one rider active. Maintain the 24/26 m and 52/54 m hysteresis bands, the fitted close view in the cabin, the 45 s unused staging expiry and disposal on departure. Budget no new startup assets, material passes, lights, render targets, per-frame mesh queries or runtime inference. For a new take, aim for under 1 ms p95 warm CPU time per active rider in the same Node rehearsal. Compare identical workloads and repeat on hardware before accepting a change to a larger rig.

### Safe trial for a replacement body or motion

1. Require documented permission for the source performance, trained or scanned outputs, derivative mesh and browser redistribution. Keep raw footage, high-resolution source rigs and editing tools outside the bundled game. V6 excludes facial capture, lip sync and elaborate boarding animation.
2. Start with the photographer. Use the existing visual reference workflow before producing a new body. Fit the source in Blender to the car in metres. Align rest-pose hip, neck, elbow and wrist axes, then transfer rotations relative to each bone's rest matrix. Preserve the target bone lengths, handedness, finger pivots and bind transforms. A dense animated mesh without joints first needs a stable rest surface, weights and a fitted skeleton.
3. For a take, bake pelvis-local elbow, hand and ankle goals, torso and eye angles at 30 Hz or 15 Hz for idle samples. Match the marker conventions in the baker. Remove root displacement from seated movement. Preserve the road, cabin and prop contact markers in the existing solver. Never stream per-frame vertices or run a second body mixer.
4. Transfer weights to the shared rig, limit influences to four per vertex and bake clothing detail into the current texture sizes. Inspect collars, cuffs, wrist folds, fingertips and the seated silhouette on every LOD. Changing the hands requires recalibrating both the case transfer and the shutter press. Use the measured clearances below before approving the Stranger.
5. Reject any trial that worsens contact, recognition, motion, memory or frame-time relative to the existing version. Keep the current rig if the candidate only improves the neutral portrait.

### Evidence and remaining review

Run `node tools/narrative/characters/check.mjs`, `node tests/story-v6-riders.mjs`, `node tests/narrative-passenger.mjs` and `node tests/photographer-cut.mjs`. All four passed on this motion revision. The rider rehearsal uses the production car, passenger models and cameras with decoded images stubbed. It tests both model tiers and portrait framing. It does not render a browser frame.

- The handoff test samples the two-hand transfer at 240 simulation steps per second. Both hands touch the handle. The projected middle knuckles remain horizontally separated by over 3.5% of frame height. The old case marker left the case roughly 75 mm above the floor. Rays from the corrected base meet the actual sedan floor within 2 mm. The visibility check covers the lower position too.
- During the direct questions the slighter turn of the shoulders precedes a sustained gaze. The photographer raises one brow. The Stranger narrows his mouth and draws his brows together. Each eye independently tracks the driver after the first glance. Sampled lines of sight are within 0.08 rad of the cockpit eye position. The revised index pad approaches within 2 mm of the shutter centre and the thumb returns. Eye and finger drift after release stays under 0.01 rad.
- At sampled page and warning poses the closest skinned points on each palm and fingertip stay within 4 mm above and 5 mm below the trouser surface. The eyes lead the head, the blink follows the sound and seat and collar checks pass. Passenger loading settles the sedan by 9.05 and 9.68 mm respectively.
- For blind review, hide role names, intended emotions and build order. Randomise matched approach, transfer, seated, cue and exit clips. First ask what the person seems to notice, which hand carries the weight and where movement loses credibility. Replay with sound and ask which sound changed the interaction. Keep failures with timestamps. A diagnostic turntable cannot establish in-game pacing, audio intelligibility, safe driving or sustained hardware performance. Record those separately in the running evidence.
