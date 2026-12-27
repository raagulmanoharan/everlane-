# The two passenger performances

[Watch the eight-second comparison](evidence/cast/takes.mp4) · [Direction by cue](PERFORMANCES.md) · [Story and spoilers](STORY_COVERAGE.md) · [Test log](QA_REPORT.md#the-two-passenger-performances)

**Original above, revised below.** The same camera, lighting and line play together. The Photographer appears first. At four seconds the Stranger asks a question. These are Three.js rehearsals in the game sedan with the actual recorded dialogue. Neutral light and blank windows isolate the acting. They cannot tell us how the scene reads through rain in a moving car.

| “My wife hated it.” | “Can you hear him?” |
| --- | --- |
| ![The Photographer drops his head in the original and looks up earlier in the revision](evidence/cast/1.webp) | ![The Stranger with the revised hair, neck and quieter jaw below the original](evidence/cast/2.webp) |

## In the moving game

These frames come from the full desktop build, running locally at 1280 × 720. The road test advances the actual driving simulation between selected views. The earlier frame of the Photographer leaning in shows why we made another pass on the crown and case. The clip above uses the subsequent rehearsal. Weather, camera and light differ between the rehearsal and the game.

| The Photographer | The Stranger |
| --- | --- |
| ![The request at the side window](evidence/cast/glass.webp) | ![A different face at the window after the weather lifts](evidence/cast/rain.webp) |
| ![The camera case passes from hand to hand](evidence/cast/handoff.webp) | ![Boarding seen from across the bonnet](evidence/cast/verge.webp) |
| ![Lowering the case with his other hand on the door](evidence/cast/ground.webp) | ![A question from the passenger seat](evidence/cast/stranger.webp) |
| ![The Photographer looking away over the SLR](evidence/cast/camera.webp) | ![Listening to a page turn](evidence/cast/page.webp) |

<details>
<summary>Ending comparison and the blind reading · spoilers</summary>

| First pane | After the second ignition |
| --- | --- |
| ![Passenger window on the first coast](evidence/cast/first.webp) | ![Empty passenger window on return](evidence/cast/last.webp) |
| ![The driver replies on the road](evidence/cast/yes.webp) | ![Continuing the drive after credits](evidence/cast/road.webp) |

An unbriefed reader of selected gameplay frames recognised the repeated empty seat and felt the absence of both passengers. They connected “Yes” to the preceding passenger in the selected images. They could not identify who was being heard. The sequence omitted the intervening conversation. Compare the [separate transcript and listening checks](STORY_COVERAGE.md#what-an-unbriefed-reader-understood) before judging whether the full exchange communicates the ending.

</details>

[Fastening the belt](evidence/cast/buckle.webp) · [The light](evidence/cast/light.webp) · [A question](evidence/cast/voice.webp) · [Full drive evidence](QA_REPORT.md#browser-drives-for-this-change)

## What made it into the game

Both riders keep their original clothes, recognisable features, eighty-joint skeletons, hand targets and props. The reference was the [generated wardrobe and acting board](../art-direction/cast/reference.webp). It is a design target. The stills above were drawn from the GLBs.

The Photographer looks out toward the light, glances down at his camera as he talks about his wife, then raises his chin on the breath. His head stays lower during the later admission. The wrist passes the case across his chest and the index finger depresses the release. The older model's case had floated about 75 mm above the fitted footwell.

The Stranger rests his hands against his trousers. His eyes lead the turn toward the page sound. His fingers slacken, he blinks and he looks to the driver. His quieter jaw, shorter hair and new inner collar separate him from the Photographer. There is no face capture or phoneme animation. The original speaking envelope controls the mouth.

## Three tools, one decision

| Source | What was actually checked | Production decision |
| --- | --- | --- |
| [Google GNM Body](https://github.com/google/GNM/blob/main/gnm/shape/README_BODY.md) | Ran the pinned v4 file through Blender 4.3.2 on CPU. The preview has 37,105 vertices and 74,000 triangles, with 64 controls and 24 twist helpers. It omits trained pose correctives. The original jacket and hand targets are specific to the game's skeleton. | Use the face identity basis and region masks offline. No replacement skeleton or inference during play. The input file stays outside public assets. [Apache 2.0 and third-party notice](../../public/assets/narrative/people/GNM-LICENSE.txt) and [description of changes](../../public/assets/narrative/people/CAST-NOTICE.txt). |
| [MetaHuman](https://www.metahuman.com/license) | Epic permits use with other engines under its terms. [DCC export](https://dev.epicgames.com/documentation/en-us/metahuman/metahuman-dna-rig-definition-and-rig-operation) supplies multi-LOD neutral geometry, joint and expression data. This checkout has no matching DNA, authored MetaHuman or Unreal authoring installation. | Documentation and local inventory only. No import or benchmark. A future comparison needs an authorised DCC export with hair cards, fitted clothes and baked facial motion. Retarget one filmed exchange and measure it before redoing both bodies. |
| [ActionMesh V2](https://github.com/facebookresearch/ActionMeshV2) | Video-conditioned deformation uses a 128-node representation. Its documented setup needs an NVIDIA GPU with CUDA. The [checkpoint](https://huggingface.co/facebook/ActionMeshV2) carries the FAIR Noncommercial Research License. No compatible GPU is available here. | No run and no generated motion used. There is no established release clearance for this use. Any future trial would still have to preserve the rigid camera, floor, buckle and hand contacts. |

### Rebuild the fit

The source GLBs come from the unmodified tree at `4b26a39cf5ee41d4c654a4941b07d45bbc2a5cec`. The [Blender script](../../tools/narrative/characters/fit_gnm.py) reads those objects through Git to avoid fitting an already modified mesh. Download only `gnm_body.npz` from the [pinned Google model release](https://huggingface.co/google/gnm-v4/tree/8d61589a34a9d2edbaf29a36bf280421f3aab632/v4_0). The script verifies SHA-256 `262c7a3ff1a3b28926b3b251324a58c465eace7a8d1950c9da28f41db3556353` and disables NumPy pickle loading.

```sh
blender -b -t 2 --factory-startup --python-exit-code 1 \
  -P tools/narrative/characters/fit_gnm.py -- \
  --weights /path/to/gnm_body.npz --output artifacts/cast/fit
node tools/narrative/characters/screen.mjs artifacts/cast/before-line-motion --ref 4b26a39 --performance --motion
node tools/narrative/characters/screen.mjs artifacts/cast/after-line-motion --models artifacts/cast/fit --performance --motion
node tools/narrative/characters/screen-pairs.mjs artifacts/cast artifacts/blind
node tools/narrative/characters/check.mjs
node tests/story-v6-riders.mjs
```

Run from the game root with Node, Chromium, FFmpeg, ImageMagick and the project's installed packages. The capture tool uses the current harness for both revisions, reads actors and runtime code from the requested revision, and can also test the boarding shot with `--handoff`. The random key stays outside the review directory. The shared video at the top has a fixed vertical order for readers.

### Cost of the adaptation

| Measure | Photographer | Stranger |
| --- | ---: | ---: |
| Face vertices adjusted | 446 | 511 |
| Largest facial adjustment | 3.84 mm | 4.00 mm |
| Additional desktop bytes | 25,712 | 25,676 |
| Additional phone bytes | 25,628 | 25,588 |
| Close triangles, before → after | 18,450 → 18,930 | 13,972 → 14,452 |
| Close draws, unchanged | 7 | 3 |

The fit registers the eyes in metres, transfers a limited portion of the donor relief and identity offsets, protects the lid and lip openings and computes normal corrections with Blender. It also shades the skin near the eye sockets, cheeks and jaw. Coat tailoring, hair and a 480-triangle collar are independent edits. The Stranger's old runtime jacket adjustments now happen once in the bake. The far and middle LODs, existing texture images and prop clips stay in place. [The manifest](../elsewhere-narrative/progress/cast.json) pins the desktop files. The checker compares all non-image streams between phone and desktop.

[Paired CPU measurements](QA_REPORT.md#seated-animation-cost) put the Photographer at 0.110 ms per seated update and the Stranger at 0.032 ms. They increased by about 0.022 ms and 0.004 ms respectively. This excludes rendering.

### Blind screenings

Independent agents saw the material without the change list. These are qualitative judgments about specific shots, not a human audience score. Some motion reviews used ordered frames with separate audio. Exact lip synchronisation and full-speed movement cannot be certified that way.

| Pass | What the reader noticed | Response |
| --- | --- | --- |
| Original game frames | The hands merged above the case. The case looked suspended. The Stranger had a broken collar, spiked hair and fingers that seemed to hover. | Rotate the handle across the body, repair floor placement, tighten hand contact and add a skinned inner collar. |
| Randomised still pairs | Preferred the earlier Photographer hand at a frozen instant and the revised Stranger. The crown showed holes. Both had a similar open-mouth stare. | Compare the release in motion, sink the roots against the scalp, vary brow and lip movement and fix the gaze against the driver's actual eyes. |
| Entry and movement sheets | A slight preference for the new Photographer's finger action. No clear winner for the Stranger. Foot and clasp positions were hard to read. | Check supporting foot, wrist, buckle and seated contact against actual geometry. Keep edge-of-frame legibility open. |
| Recorded lines and face motion | Readers preferred the smaller Stranger jaw. Two readers found the Photographer's bow hid the line. One saw little change in the initial performance. | Shorten the glance for the smile, preserve the later, deeper bow. |
| Recut vs first revision | The fresh reader preferred the lifted face and saw little difference from increasing the Stranger's shoulder turn. | Keep the recut for the Photographer. Keep the smaller turn for the Stranger. The bigger turn also lost 0.5 mm of finger clearance against the 4 mm limit. |

A separate blind reader of the three desktop boarding frames understood the request, the camera and the case. They saw the overlapping fingers, an uncertain grip on the door, a possible stray strap, a molded hairline and a glance slightly past the driver. A wider case turn broke contact at 1.61 s. A smaller turn passed. Another reader preferred the thinned crown in a randomised comparison and saw no improvement in how the fingers overlapped. The last adjustment moves the receiving hand farther along the grip. Two hands share a 104 mm handle for about 70 ms. Their individual fingers are still difficult to read.

A different reviewer saw three distinct people in the driving frames, understood the Photographer's sadness and thought the Stranger looked unsettling at the glass. Clothing and position helped separate him from the driver. They noticed a dangling hand during the shot over the bonnet, similar profiles and a hovering impression on the lap. The trouser contact tests check millimetres of separation, but the cabin fill still illuminated the undersides of the fingers.

We now sample the resting fingers after the belt settles and darken the sides facing the fabric. This reuses the existing vertex colours. In a fresh blind comparison, the reviewer slightly preferred the new take and still saw stiff, regularly spaced fingers. The plates below isolate that difference. The actual rainy drive images above predate this last adjustment.

| Original contact | Revised contact |
| --- | --- |
| ![Original hands under cabin fill](evidence/cast/before.webp) | ![Darker undersides and fingertips after settling](evidence/cast/after.webp) |

Watch next for a fixed, glassy gaze in the Stranger's close-up, how convincingly his hand bears weight and the Photographer's leg and buckle silhouette during entry. A pass on sampled geometry does not guarantee contact between samples.
