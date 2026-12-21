# Greywater Coast · Title film and thumb controls

The [newer phone controls and recorded sound review](../recordings/README.md) supersedes this layout. The film comparisons below remain current.

West Reach game revision `79f490e` on `feat/west-reach-homecoming`. The compact controls landed in `1694eaa` following the title and layout work in `5547b0b` and `6e19699`. The [earlier title](../storm/README.md) remains available for comparison. This review follows ART14, PERF09 and QA04.

| Earlier phone title | Current phone title |
| --- | --- |
| [![Previous menu](../storm/west.jpg)](../storm/west.jpg) | [![New menu](west.jpg)](west.jpg) |

[Earlier in-game view](before-drive.jpg) · [First-use layout study](first.webp) · [New Journey on West Reach](west-start.jpg) · [Driving on West Reach](west-steer.jpg)

| Holding the left turn | Hands off, power retained |
| --- | --- |
| [![Two contacts](steer.jpg)](steer.jpg) | [![Released steering](drive.jpg)](drive.jpg) |

[Driver's seat](seat.jpg) · [Main map](map.jpg) · [Desktop loading frame](desktop-rest.jpg) · [Phone wiper sweep](phone-wipe.jpg) · [Phone home screen](phone-home.jpg)

## One parked shot

The [ImageGen study](reference.webp) established the cool wet coast and warm instrumentation. The final film uses a Blender Cycles scene built from the game's sedan, four Greywater road segments, pines, surface textures, overcast lighting and cabin artwork. The camera sits over the centre console, 636 m into the extracted road profile. The hillside and shore were dressed for this insert. The [source and rebuild instructions](../../../../tools/lowcloud/) live outside the runtime.

The initial flat mirror insert caught a bright rectangular light and otherwise looked black. The revised insert has a separate silvered face, seal, moulded housing, pivot and dimming lever. Five camera crops informed its angle. The reflected road continues behind the car with actual railings, lane paint, lamp pools and trees. The same camera projects the two articulated wipers. Focus moves from beads on the windscreen to the curve. Water clears along the sampled rubber contacts. The desktop and phone films have [240 frames each](loop.json). Frame 63 contains the intended cloud flash. Mean absolute luma change across the join measured 1.02/255 on mobile and 0.75/255 on desktop at 320 × 180.

The menu is live HTML. The film is silent. Sound unlocks the game's cabin rain, blade foley and delayed thunder. Starting the story or Free Drive cuts the film, clears the decoder source and disposes the separate title audio. The narrative opening remains in-engine. The playable car uses its existing mirror renderer.

## Phone interaction

A black-box interaction study of [Slow Roads](https://slowroads.io/) informed the layout and thumb behaviour. No third-party assets or implementation are included. At 844 × 390 CSS pixels, before safe insets, the following points are checked in [the touch test](../../../../tests/touch-drive.mjs) with a two-pixel tolerance.

| Control | Centre or travel in CSS pixels | Behaviour |
| --- | --- | --- |
| Left rail | x 48, y 295 to 85 | Set throttle by touching or sliding. Lift to retain power. Slide to idle to coast, below it to reverse. |
| Boost and Brake | (122, 202), (146, 280) | Full stock throttle or service brake while held. Braking wins. Release to resume set power. |
| Steering | (706, 228) at rest | Follow the 90° arc. Lift to centre. Steering and throttle have separate neutral zones. |
| Car and reset icons | (790, 253), (746, 304) | Tap the car to change view. Hold the curved arrow for 550 ms to call ordinary recovery. A tap or a cancelled press does nothing. |
| Lower shortcuts | (48, 366), (132, 366), (422, 366), (770, 366), (820, 366) | Map, instant camera, handbrake, sound and settings. The ignition key and radio remain on this row. |

Distance and whole km/h flank the road trace. The two chevrons mean Boost. The central parking icon is the handbrake. Distance integrates only simulated driving time. Reverse, handbrake, opening the map, loss of input capture and backgrounding cancel set power. Camera and mute keep the current setting. Existing ignition, radio, handbrake and photography actions occupy the auxiliary positions. There is no automatic steering or added engine torque.

## Visual review and control area

The second blind review identified risk of accidental recovery, ambiguous empty rings, weak speed hierarchy and small labels. We kept the same thumb positions, added a hold to reset, marked the idle controls, shortened the steering spoke and used symbols for secondary actions. Speed is now larger than the distance reading. The 39 px moving rings became 28 px at 844 × 390. The visible brake circle shrank from 74 to about 55 px. The hit boxes remain at least 44 × 44 px. The upper instruments and route remain subdued. Verify contrast over bright sky and discoverability of reverse with new players.

| Earlier control rendering | Compact rendering |
| --- | --- |
| [![Earlier controls](before.webp)](before.webp) | [![Compact controls](after.webp)](after.webp) |

These two layout studies use a fixed Greywater background, the real touch component and identical test inputs. The actual in-game shots are at the top. With the route canvas excluded, we counted pixels whose mean absolute RGB difference from the [same background](plain.webp) exceeded 15 on a 0–255 scale. The moving controls changed 4,734 pixels before and 3,354 after, a reduction of 29.2%. The first-use comparison with the names visible went from 4,718 to 3,707 pixels, a reduction of 21.4%. This measures visible change on one background. It does not measure performance or physical tap accuracy.

A third reviewer found the compact version cleaner in motion and preferred learning from the earlier labels. On the first approach, Boost, Cam and Reset now appear inside their existing rings. A driving input or speed above 1 m/s replaces those names with symbols. Brake stays labelled. This compromise keeps the controls in place as the car moves. The new labels still need a first-time player check, including handbrake reach and reverse.

## Evidence and limits

The first blind review found ambiguity between the mini-map and throttle, a cross-like neutral mark, crowded secondary labels, dark mirrors and no apparent travel between two frames. The first comparison had deliberately paused the renderer between touch states. The current check resumes simulation before the second capture and asserts both continued movement and retained throttle. The check also exercises mute, map, settings, resume and camera change. The mini-map moved to the centre and the neutral marker now disappears under the ring. The final positions follow the subsequent request to match the reference layout.

A WebGL 2 preview attempt on `1694eaa` timed out waiting for the throttle after Skip while a second software-rendered browser was running. The timeout cause is unconfirmed. On `79f490e`, a fresh Chromium session on the West Reach link reached New Journey, tapped Skip, and showed the controls and the three labels at rest. The deployed game then registered simultaneous power and steering and displayed the compact symbols while the car moved. The [WebGL 2 run](west-webgl.json) also checked sound toggling, the [journey map](west-map.jpg), cleared inputs on pause, settings, resume and switching to the cockpit with audio running. It finished without browser errors. The small black tab at the right edge belongs to the Vercel preview. The deployed check used `tests/phone-driving.cjs --remote --gl --journey` with extra screenshots and state logging.

The [earlier local run](../storm/free-webgpu.json) and [compact controls run at 1694eaa](free-webgpu.json) at the same Greywater start both submitted 280 calls and 687,492 triangles with two colour targets and one depth target. Three.js tracked 224,957,762 and 225,134,914 bytes respectively. Resource timing at menu entry recorded 63,348,679 and 64,393,415 encoded bytes. This sample includes a 1,044,736-byte increase. The selected 960 × 540 film is 1,148,549 bytes. The 1440 × 810 version is 2,314,685 bytes. Both use the same 95,102-byte still. Reduced motion requests only the still.

The [phone suite](phone.json) passed all 18 checks on `79f490e`. The separate mobile entry and local analytics fixture passed on `1694eaa`. The [review clip](title.mp4) records the actual menu and sound mix with test-controlled loading messages. Its ten seconds are independent of actual startup time.

These are Chromium touch and software graphics checks. Decoder memory, native iOS Safari and Android behaviour, thumb comfort and sustained hardware FPS remain open. The film adds transfer cost. No game frame-rate or startup speed improvement is inferred. The blind review also noted vegetation edges and cockpit mirror framing on the road. These remain separate from the title insert.
