# 06 and 09 • The five riders

The photographer and the four later riders share an 80-joint rig, including the hands, eyelids, jaw and mouth corners. Each has one self-contained GLB. The first rider was built and checked in Blender against the actual sedan before making the other four. The visual references were [the approach](../boards/board-03.jpg), [the ride](../boards/board-04.jpg), [the parting](../boards/board-05.jpg) and [the later cast](later-concepts.jpg). These are design references only. No reference image, video or rendered passenger plate is in the game.

[The cabin log](passenger.md) covers the window, webbing, traffic safety, observation and encounter tests. The actor owns the clothes, face, grasp, camera, leather strap and any bag. It supplies the same geometry in the driver's seat view and the exterior view. It has no control over the player's camera.

## In Blender

The images below are small Cycles renders of the editable rehearsal. The car uses its original body and pane triangles with a neutral material override. Glass is hidden for these inspection views and included in the fit test. The rehearsal uses an example flat pull-off, a shortened conversation and inspection lenses. Actual game light, view framing, reflections and player timing vary.

| Lean toward the window | Put the bag inside | Seated profile |
|---|---|---|
| ![Window lean](../../../tools/narrative/characters/photographer-request.jpg) | ![Left hand on the door, right hand passing the bag](../../../tools/narrative/characters/photographer-enter.jpg) | ![Gaze out the side window](../../../tools/narrative/characters/photographer-profile.jpg) |

| Keep the camera on the lap | Turn to the driver |
|---|---|
| ![Fingers around the camera](../../../tools/narrative/characters/photographer-hands.jpg) | ![Driver-facing pose](../../../tools/narrative/characters/photographer-face.jpg) |

| Fisherman | Teacher | Reluctant passenger | Last hitchhiker |
|---|---|---|---|
| ![Fisherman](../../../tools/narrative/characters/fisherman-face.jpg) | ![Teacher](../../../tools/narrative/characters/teacher-face.jpg) | ![Reluctant passenger](../../../tools/narrative/characters/reluctant-face.jpg) | ![Final hitchhiker](../../../tools/narrative/characters/hitchhiker-face.jpg) |

The photographer has swept grey hair, silver stubble, a cord collar and front pockets over canvas, a dark jumper and slate trousers. The 141 mm camera body has a black grip, silver top deck, advance lever and lens. At the window the strap shortens as he leans in. Inside, the camera settles between his hands, with the thumb beside the lever. The strap follows both shoulders and the rear deck. The little leather case moves from the left hand to the right and down past the front knee.

The fisherman has a broader chest and jaw, beard, oilskin, folded hood, boot tops and a willow basket. The teacher wears a burgundy coat and scarf. The clothbound register fits in the handbag. The reluctant man has a narrow blue coat, thinning hair and a grey knitted neck. The final hitchhiker has wider shoulders, a shorter green jacket, ribbed waist, dark side part and open light shirt.

## Reproduce the fit

From the game root, use the installed Node dependencies, Blender 4.3.2 on the path, and the existing sedan and actor assets. No upstream downloads are needed for these checks.

```sh
node tools/narrative/characters/check.mjs
node tools/narrative/characters/rehearse.mjs photographer --check --body --render --save --output artifacts/narrative/rehearsal
for who in fisherman teacher reluctant hitchhiker
do
  FPS=8 node tools/narrative/characters/rehearse.mjs "$who" --check --body --face --output artifacts/narrative/rehearsal
done
node tests/narrative-passenger.mjs --all
```

The default rehearsal runs at 12 samples per second. Set `FPS=24 QUICK=1` for a denser check of the entry, buckle and seated motion. `--stats` reports extents without opening Blender. `--save` writes an editable packed Blender scene outside the application bundle. The full photographer scene saved with `FPS=24` reopened with 775 frames, four packed textures, 560 location and rotation curves on 80 bones, plus separate animated props, door, ribbon and belt. Six inspection cameras follow markers for the wait, hail, walk, request, entry, buckle, glance outside, laugh, question, unbuckle and exit. The reopened file rendered the wave, bag handoff, grip and final turn.

[rehearse.mjs](../../../tools/narrative/characters/rehearse.mjs) samples the joint motion in sedan coordinates. [rehearse.py](../../../tools/narrative/characters/rehearse.py) converts the samples to Blender pose channels relative to the armature bind. The shared body motion combines the existing four [licensed motion takes](../../../tools/homecoming/motion-sources.json), authored transitions and runtime hand and foot placement. The `Lower` and `Stow` actions come from [equipment.py](../../../tools/narrative/characters/equipment.py). The live solver reads those curves at the door's current time, including when reversing. The game never loads the rehearsal or a second sedan.

## Regenerate the meshes

All source human assets are Microsoft Rocketbox, revision `0943055db6ec570bcef9f2c8b41c9e5467c808f9`, under the [MIT licence](../../../public/assets/narrative/people/LICENSE.txt). The [body recipe](../../../tools/homecoming/source.json) names the upstream Male_Adult_03 files and their hashes. Set `ROCKETBOX_ADULT_03` to the local directory containing those files, either flat or under Export and Textures. The teacher's face uses the existing [Female_Adult_07](../../../public/assets/june/provenance.json) mesh. The two younger men use [Male_Adult_07](../../../public/assets/anonymous-driver/provenance.json). The script checks both local donor GLBs against their manifests, fits faces at the eyes and mouth, and discards donor animations. It reshapes the bodies, bakes cloth and skin, transfers skin weights to the tailoring and builds the hair, bags and camera in Blender.

```sh
for who in photographer fisherman teacher reluctant hitchhiker
do
  blender -b -t 2 --python-exit-code 1 -P tools/narrative/characters/cast.py -- "$ROCKETBOX_ADULT_03" "$who"
done
node tools/narrative/characters/check.mjs --manifest
```

Use `--manifest` only when recording an intentional build. Without it the same command verifies the saved [file hashes and counts](cast.json). Blender versions and lossy texture encoding can change the bytes.

## Costs and checks

Each cell gives visible triangles and mesh draws for one colour pass. A mirror, shadow, belt and cabin effects can each add work. The numbers exclude those passes. File sizes are uncompressed transfer inputs for one on-demand rider at a time. Every GLB includes all distance levels.

| Rider | File bytes | Near, 17 m | Medium, 40 m | Far, 80 m |
|---|---:|---:|---:|---:|
| Photographer | 1,842,532 | 18,450 / 7 | 7,398 / 4 | 1,593 / 2 |
| Fisherman | 1,515,380 | 12,564 / 4 | 7,178 / 3 | 1,593 / 2 |
| Teacher | 2,547,200 | 16,996 / 4 | 7,328 / 3 | 1,628 / 2 |
| Reluctant passenger | 1,278,952 | 13,950 / 3 | 6,954 / 2 | 1,584 / 2 |
| Last hitchhiker | 1,280,128 | 13,972 / 3 | 6,954 / 2 | 1,585 / 2 |

The CPU geometry test passed on all five riders. It checks joint names and weights, actor size and sole height at real roadside coordinates, all three distance levels, seating, thumb reach, a stationary low camera during conversation, bag placement and release of meshes, materials, skeletons and image handles. Image decoding is stubbed in Node. The medium mesh has simplified props. The far mesh omits them. The thresholds use 24–26 m and 52–54 m bands to avoid flickering between levels.

With `--check --body`, Blender checks evaluated body and tailoring triangles and each rigid prop against the original fixed body, glazing, swinging door and pane. The two soft seat ranges are excluded for the rider. A test caught the photographer's fingers inside the buckle receiver. Raising his wrist 13 mm and moving it 7 mm left cleared the hard trim at 24 Hz. The settled SLR spans 0.726–0.829 m above the car origin. The case is tucked at x −0.665, y 0.475, z −0.590 m.

The full 12 Hz photographer rehearsal and four 8 Hz variant rehearsals passed. The revised gaze first showed the two broadest coats meeting the hard door trim. Bringing the left elbow in on those two actors cleared both contacts. The final integrated Node passenger suite also passed with all five riders.

## Visual limits

The first gameplay pass in `artifacts/narrative/take2` confirmed the open door, low camera and seated profile. At 40 m the waiting figure was hard to pick out in the scrub. The brow at the window also crossed the roof rail in the initial composition. Those observations prompted lighter canvas, simplified medium-distance props and a deeper lean toward the glass. See the cabin and performance reports for the separate live checks.

The common bind keeps standing heights close at roughly 1.67–1.70 m. The two older men and the two younger men each share facial ancestry. The teacher looks younger and her coat is shorter than in the concept. Hair and facial detail remain game-resolution. Wrist and material contact can vary between samples. The surface test excludes self-intersection, the flexible strap and webbing, and cannot establish perfect contact for all camber, lighting, view and driving conditions.
