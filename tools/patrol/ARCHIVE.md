# Mere County archive and landmark inserts

The opening keeps the car, physics and streamed world at the playable lookout. Shots 8–10 and 12 use the game camera. Shots 1–7 and 11 use short Cycles renders with effects drawn in `src/patrol-archive.js`. The only shipped pictures are the eight WebPs in `public/assets/patrol/`. They total 1,075,518 bytes in the first release. The game requests them together when preparing playback and releases the images and canvas on disposal.

## Rebuild

Run from the project root after installing the project’s Node dependencies. Use the official Blender 4.3.2 release with Cycles and OpenImageDenoise, Bash and ImageMagick 7 with WebP support. The production commands below use two CPU threads for Blender.

```sh
node tools/patrol/unpack.mjs
OMP_NUM_THREADS=2 OPENBLAS_NUM_THREADS=1 blender -b -t 2 --python-exit-code 1 -P tools/patrol/plates.py -- 1 2 3 4 5 6 7 11
MAGICK_THREAD_LIMIT=1 bash tools/patrol/encode.sh
node tests/patrol-archive.mjs
node tests/patrol-opening.mjs
```

`unpack.mjs` expands the existing meshopt meshes with Three.js and decompresses the observatory. Intermediate GLBs and `shotN-XX.png` renders stay in `artifacts/archive/`. To update specific shots, give the same shot numbers to Blender after `--` and to the packaging script, for example `bash tools/patrol/encode.sh 4 5`. Set `DRAFT=1` on the Blender command for quick 720-pixel-wide proofs. These use separate `proof` filenames and skip most motion frames.

## Picture and motion

| Shot | Picture source | Treatment |
| --- | --- | --- |
| 1 | 20 frames of 768 × 432 in a 5 × 4 WebP, quality 84 | Tracking camera follows two scaled riders on articulated bicycles on a reconstructed coast road, 10 fps. |
| 2 and 6 | 1184 × 666 WebPs, quality 88 | Fixed 30.5 mm lens across Orchard’s speaker grid. The same screen, 82 × 42 m at local depth 82 m, overlooks a gathering and later an empty field. Animated foreground grass in shot 6. |
| 3 | 12 frames of 768 × 432 in a 4 × 3 WebP, quality 84 | Posed staff outside the existing observatory, with an animated arm and hand wave at 8 fps. |
| 4 and 5 | 1184 × 666 WebPs, quality 88 | Fixed 37 mm lens from (0, −13.05, 2.96) toward (0, 35, 3.6) in Blender coordinates. Original 86 × 54 m basin, 11 rear arches and the 5.36 m and 9.36 m diving platforms. Water glints and an animated splash cut directly to rain on the drained basin. |
| 7 and 11 | 1184 × 666 WebPs, quality 88 | Same observatory as shot 3. The low shot uses the dark building’s actual Cycles reflection in the apron puddle. A small amber window appears only below the horizon. |

The archive uses the opening clock for frame indexing, grain, rain and ripple timing. Shots 2, 4, 5, 6, 7 and 11 have fixed backgrounds. The crowds and swimmers in those backgrounds hold their poses. The two match cuts disable camera jitter. If moving the low camera, use the `Light at` output from Blender to update the x = +7.392 m window coordinate in `reflectedWindow`. The mirror plane is 0.052 m above ground.

## Sources and credits

All paths below are relative to `public/assets/` unless specified. No remote media is needed at runtime. The art reference guided composition and colour. Every picture is rendered from geometry.

- North Meridian uses `headlands/north_observatory.glb.gz`, built by the project’s `tools/headlands/build.py`. The baths and cinema are Blender reconstructions based on the dimensions and layout in `src/authored-discovery-scenes.js`. The road, bicycle frames, grounds, props, vegetation patches and weather treatments are built in `plates.py`.
- The staff, family and rider poses adapt the game’s Microsoft Rocketbox rigs, Male_Adult_07 and Female_Adult_07, under MIT. See `anonymous-driver/` and `june/` for the respective `provenance.json` and `LICENSE.txt` files. The smaller figures are scaled versions of these rigs.
- The parked cars reuse different paint treatments of `uploaded-car.glb`. The owner supplied the original sedan. See `uploaded-car-PROVENANCE.txt` for the source record and rights information.
- The pine uses Daniel Greenheck’s EZ-Tree, MIT. See `LIVING-TREES-LICENSE.txt`.
- The Kloofendal Overcast HDR by Greg Zaal and Asphalt 02 by Rob Tuytel are Poly Haven CC0 assets. See `road-pbr/README.md`. Other Poly Haven surfaces and source records are listed in `architecture-pbr/LICENSE.txt`, `SCENERY-SURFACES-LICENSE.txt` and `ROCK-FACE-LICENSE.txt`.
