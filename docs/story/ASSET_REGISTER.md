# V6 · Asset register

[Brief](../elsewhere-narrative/STORY_MODE_V6.md#assets-and-blender) · [Evidence](QA_REPORT.md) · [Scene status](PROGRESS.md)

| Asset | Source and use | Runtime cost and status |
| --- | --- | --- |
| Sedan, cockpit, doors, window and wipers | Project's fitted off-white car. The physical passenger pane and its polished edge use the existing glass travel and contact timing. | Shared in both modes. Existing driving physics and vehicle config. |
| Photographer and camera | Existing Blender-adapted Microsoft Rocketbox bodies, project SLR, cloth and animation. [MIT notice](../../public/assets/narrative/people/LICENSE.txt). | Photographer GLB 1,842,532 bytes or 1,336,008 on phone. 1,593 / 7,398 / 18,450 desktop triangles at three LODs. Lazy encounter. |
| Stranger | Adaptation of the licensed dark-haired hitchhiker, different face and wardrobe, no SLR. Same skeleton and cabin. | 1,280,128 bytes or 911,928 on phone. No new rig or walk simulation. |
| VO | [122 scripted cues](SCRIPT.md). Offline [build recipe](../../tools/narrative/voice/v6.py) using the existing synthetic British voice references and [pinned Pocket TTS engine and CC BY 4.0 attribution](../../public/assets/homecoming/voice.json). New performances plus reused approved takes. | Mono MP3s in public/audio/story-v6, prepared on demand. No speech model in the player. The Stranger uses a separate synthetic reference from the original Dunwich auditions (seed 371). The 122 clips total 1,901,560 bytes, down from 2,011,000. Both dry reviews are logged. Phone-speaker review remains open. |
| Greyhaven port | Three existing finishes, grouped by owner tile, limited to Story Mode. | 350 loft sites across 220 tiles. Same detail wall batches. Sampled far groups can add two shared wall draws. No new meshes or textures. |
| Room, paper, chair and shutter | Project-authored contact layers, deterministic replay through the existing Web Audio bus. Window and ignition retain existing sample paths. | Bounded cache. Subtitle fallback. No score. |
| 1, 2, 8 · Tourism and Fenwick | Weathered project surfaces and island image. Existing camera silhouette. Tourism board on the outbound and returning road. | Story-only, local visibility. [Board at station 25](evidence/visit.jpg) and [camera advert](evidence/fenwick.jpg) inspected. A driver returning to an alternate bend may miss the board. |
| 3, 4, 7 · Cinema, picture and cottage | Reuse the existing settlement, sign and cottage assets. Real Greywater Coast road capture from part 86-1 station 37, encoded as [an uncaptioned WebP](../../public/assets/story/greywater.webp). | No duplicate settlement. The image is a scene prop, 15,282 bytes. |
| 5, 6 · Research poster and sign | Modest period lettering on local noticeboard and facility. | [Recruitment shelter](evidence/recruitment.jpg) and [research building](evidence/meridian.jpg) in the V6 survey. Six lines were triggered on an actual pass at 37.7 km. |

The five existing [visual boards](../elsewhere-narrative/README.md) and the two generated art references guide framing and materials. Cinematic and road-test screenshots are captured from the game. No concept sheet or film is a playable shot.
