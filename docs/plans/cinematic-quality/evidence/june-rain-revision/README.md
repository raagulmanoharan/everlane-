# June: rigged pickup, voice and rain revision

Branch `feat/atmosphere-and-visible-world`, following `4303d40` / `9a555be`.
Main fetched again on 7 December 2026 remains `783a59e`; this branch contains it.
Existing work is preserved. No merge or deployment. This remains the optional
`?encounter=second-bell` review route; ordinary startup does not load June.

## Implemented

- Dark, slim oval sunglasses weighted to June's original head bone: no new
  skeleton, texture, runtime simulation or identity replacement. The requested
  1990s Marla Singer styling is an accessory reference.
- Refit both occupants to the original car. Driver hips/shoulders/elbows and
  ankles now use measured cushion/pedal/floor positions; heel clearance is
  4.9 mm, knees bend 135–139 degrees and fingers remain within 11.6 mm of the
  original wheel triangles through steering. Exact-angle pose caching remains.
- June's torso recline preserves hip sockets before leg IK: the source rig's
  thighs are children of Spine, which previously lifted solved feet. Corrected
  anatomical foot sides, seated cushion height, lap wrists and curled umbrella
  grip remove the floating/crossed-leg and dangling-finger poses. Boot penetration
  is at most 5.2 mm into the measured floor, within the 10 mm fit tolerance.
- Real textured **Microsoft Rocketbox Female_Adult_07**, original skin bind and
  80-bone skeleton, MIT source pinned by Git blob and SHA-256. Source body/head
  normals retained, 1K textures and 512px hair; no primitive-body placeholder.
- Blender authored folding canopy/ribs; sourced umbrella waiting, listening,
  walking and side-entry seated transition at 24 Hz. Runtime crossfades,
  restrained blinks, car-directed gaze and source breathing/weight shifts.
- Physical pickup: fold → approach around the actual sedan → original rear door
  opens → duck and pivot through its opening → remain visibly seated → door
  closes. Walking accelerates/decelerates with matching animation rate. Source
  side-entry timing plus root-motion warping and contact IK replace the rejected
  standing-to-chair pose blend. Ankle orientation is preserved through leg IK.
- Original sedan mesh islands are partitioned for its rear door. Every original
  triangle, UV and shared material remains; no replacement/duplicate car model.
- Six **offline Kokoro neural voice** clips, stock `bf_emma`, restrained low adult
  register, individual pace and sentence/clause pauses. No artificial pitch
  shift, voice cloning or online audio generation. They are synthetic dialogue,
  not a human actor's performance. Audio is provided for user audition; this
  execution environment does not support auditory review.
- Offline **Rhubarb Lip Sync** cue timing drives five existing facial bones.
  Small bounded movements restore on stop/pause/dispose. Recorded speech reuses
  the existing driving audio context. Open-ended AI replies are text-only.
- Rain uses soft, tapered exposure ribbons with varied drop widths, speeds and
  brightness. One draw, 2,400 GPU drops, immutable instance buffers; gradual
  weather intensity and the cabin exclusion remain.
- Bounded typed conversation and server-only Vercel AI Gateway endpoint, with
  same-origin checks, input/history/response limits, timeout and per-instance
  request/concurrency caps. The endpoint cannot move the car or change saves.

## Actual captures

- [June before](june-before.png) / [after](june-after.png), [driver before](driver-before.png)
  / [after](driver-after.png): matched original-car cutaway diagnostics, not
  full-world gameplay. Exterior panels are hidden only by the review fixture.
- [Glasses close-up](glasses.png) and [driver cockpit](driver-cockpit.png): actual
  native WebGPU renders. The separate [glasses/posture reference](glasses-posture-concept.png)
  is generated concept art and does not stand in for the after result.

- [Native cockpit](native-cockpit.png) and [native chase](native-chase.png): full
  game, untrimmed scene, nonwinter dusk/rain, native cameras, 640×360 SwiftShader.
- [Continuous pickup animation](boarding-native.mp4): 252 actual WebGPU readbacks
  at 12 samples/sec. This is the production rig/controller/original car in an
  isolated studio, **not a complete drive in the world or hardware FPS proof**.
- [Rear passenger](passenger.png), [speech pose](speaking.png), [waiting](waiting.png)
  and [rain](rain.png): native WebGPU diagnostic views, not generated images.
- [Voice audition](voice-preview.wav): the actual neural clip used in the game.
- [Waiting concept](concept.png) and [boarding concept](boarding-concept.png)
  are **ImageGen concept references**, produced before visual authoring. They
  are not screenshots or evidence of shipped visual quality.

## Checks and evidence

| Check | Result and scope |
| --- | --- |
| [20 targeted regressions](checks.json) | Pass: rig package/digests, behaviour, boarding/exit, voice/face restoration, story, local skin precision, vehicle fit/controls, cameras, photography, phone controls, weather transitions/rain budgets. |
| [Browser audio and encounter](browser-audio.json) | Pass: one shared AudioContext, six decoded clips, 3.11 MB including the bell, figure load, full controller pickup, visible seated passenger, speech rig, pause/close/disposal. This uses a browser scene fixture, not a driven journey. |
| [Conversation browser](conversation-browser.txt) and [server](chat.txt) | Pass with a mock provider: text controls, abort, stale response rejection, input bounds, origin/rate limits and unavailable provider handling. |
| [Blender contact envelopes](contact-fit.json) | 200 samples; head/torso below the 1.415 m rear-roof envelope, boot extremities within the 2.5 cm ground tolerance, opening/closing wrist targets within 3.5 cm. Conservative fit check, not full triangle collision detection. |
| [Occupant geometry](occupant-posture.json) / [native cutaways](occupant-render-report.json) | Pass: real skinned soles against original floor triangles, knee angles, anatomical foot sides, lap wrists and original wheel contact. The earlier crossed/floating-foot draft fails this new test. |
| [Native rig/door fixture](boarding-report.json) | Pass: actual WebGPU materials, all original door triangles retained, closed positions within 0.000001 m, shared material, complete pickup and speech rig. |
| [Continuous animation](continuous-motion-report.json) | Pass: all 252 frames render without recorded renderer errors; sequence finishes seated. Contact review rejected the earlier clipping/hand-gap drafts before this final capture. |
| [Rain fixture](rain-report.json) | Pass: hail/idle/acknowledge canopy clearance, soft-ribbon shader, immutable buffers and disposal. |
| [Full-game native check](native-game-report.json) | Pass: three real RAF driving frames, no recorded runtime/device/recovery/asset errors, native cockpit/chase switch, trackpad look, photo entry/gallery/Escape. QA initial turnout placement is not a completed journey. The fitted driver camera and updated rig are used; pickup motion is checked separately in the studio. |
| [Production build](build.txt) | Pass. Existing large-chunk and Jolt browser externalization warnings remain. |

The prior 178-check result applies to `9a555be`, not this revision. The focused
20-check suite is the new run. No hardware FPS parity, long-session stability,
complete rendered return journey or saved-photo persistence is claimed here.

## Rejected drafts and remaining limits

The first native boot exposed a `params` temporal-dead-zone error; startup now
reads its encounter flag before that later binding. Early poses put the umbrella
into the head, intersected the car roof or pushed boots into the floor. The old
[rejected fit](rejected-contact-fit-v3.json) is retained. A later close inspection
found floating feet from the Spine/Thigh hierarchy, crossed foot targets and
empty-handed seated fingers. The fitted poses and grip were corrected. Review also
found a reach gap at the door; torso lean and hand fitting were corrected, and
closing uses the near arm. These failures are not counted as successful evidence.

The free human is an older game-resolution asset, not a scanned digital actor.
Clothing/hair have no simulated cloth, the seated gait is retargeted rather than
bespoke performance capture, and exit currently reverses the fitted entry clip.
The driver has restrained rim-following steering, not hand-over-hand animation.
The newly fitted seated pose is an improvement, not a full physical occupant simulation.
Close-up acting and exit polish remain visual review points. These changes do
not establish AAA visual quality. Original broad cinematic/long-session gates
remain open; no A19–A22 expansion is implied by this focused encounter pass.

**External prerequisite:** no AI Gateway credential/OIDC token is available.
No live model request or provider billing was tested. Until server variables in
`.env.example` are configured, the conversation panel reports unavailable and
native driving/story continue. Set a provider hard spend limit before enabling
public AI; per-instance in-memory throttling is not a global cost cap.

## Budgets and reproducibility

10,804 triangles, eight primitives, one skeleton, seven clips; runtime GLB under
6 MiB. The 24 Hz animation package is 5.22 MiB; the approved ceiling is 6 MiB.
Keeping the umbrella grip constant also removes redundant finger keyframes. It loads
near the optional encounter, not at ordinary startup. Six voice clips total
191,531 bytes / 2.87 MB decoded; no Kokoro or Rhubarb inference runs in the game.

Editable packed source: `tools/june/authoring/june-rigged.blend` (development only).
Pinned fetching, retargeting, baking, voice generation and fit checks are under
`tools/june`; see its README. [Asset admission](admission.json), public model
provenance and voice provenance record source licenses, modifications and hashes.
No private/Fab/Megascans asset was added.
