# Elsewhere V7 · Cast inspection

The target is `docs/elsewhere-narrative/v7/reference.png`. The contact sheets are independent Blender 4.3.2 Cycles studies of near meshes in neutral bind pose. The seated performances, props, window treatments, game lighting and temporal effects require separate gameplay inspection.

* `studies.jpg` shows the shipped desktop models with original textures. The rows are Arthur, Clara and younger Elias. Columns show 0°, 42° and 90°. The camera moves to the passenger's right.
* `palette.jpg` shows the three desktop models with trial V7 color multipliers. The camera sits on the opposite side at 42° to match the reference. Illumination is dimmer and the key light swaps sides. This is an exploratory palette, so the first sheet and this sheet cannot be used for a controlled exposure comparison.
* `graded-phone.jpg` repeats the trial setup with the actual phone assets at all three angles. Each source contains four embedded 512 × 512 maps. Look at the three-quarter column next to `palette.jpg` to compare texture resolution under similar lighting.

Only `Passenger` and `Details` are visible. All models use the existing normal maps and vertex colors. The 83 mm perspective lens points at the same mark for all poses, with three broad area lights and an AgX Medium High Contrast view transform. One CPU render thread. The stock sheet uses 480 × 544 pixels at 14 samples. The trial renders use 432 × 490 pixels at 23 samples for desktop and 16 for phone.

## Measured assets

| Role | Source GLB | Desktop bytes | Phone bytes | Near / medium / far character triangles, excluding props | New RGB bytes |
|---|---|---:|---:|---|---:|
| Arthur | fisherman | 1,515,380 | 983,108 | 9,298 / 6,994 / 1,593 | 64,704 |
| Clara | teacher | 2,547,200 | 1,515,720 | 14,824 / 7,144 / 1,628 | 0 |
| Younger Elias | reluctant | 1,278,952 | 905,280 | 13,950 / 6,954 / 1,584 | 64,704 |

Each actor has 80 joints. Bind eye centers in glTF metres are (±0.03010, 1.59162, −0.08875). The body and trim use 3 near draws, 2 medium and 2 far. Stock mesh bounds include heights of 1.705, 1.698 and 1.714 m, respectively. The palette retains Arthur's tight haircut, Clara's tied hair with gaps between the strips, and Elias's youthful facial shape. Together with the lack of deep wrinkles these limit resemblance to the concept.

`audit.json` records source and buffer hashes. The original desktop SHA-256 values match `docs/elsewhere-narrative/progress/cast.json`. Mesh, node, skin and animation definitions and all non-image data match phone. The source is Microsoft Rocketbox at 0943055db6ec570bcef9f2c8b41c9e5467c808f9 under the packaged MIT notice in `public/assets/narrative/people/LICENSE.txt`. The GNM additions named by the V6 casting notice apply to photographer and hitchhiker only.

`grade-check.json` records an actual Three GLTFLoader pass over six models. It checks vertex colors, existing alpha, limb and geometry preservation, repeated grading and tier parity. `fit.json` tests the installed V7 bind and dress functions across three LODs, entry and seated opacity. The loader uses stubbed bitmap objects in these Node checks. Zero leftover open handles measures the stub only. The Blender passes independently decode the actual images.

