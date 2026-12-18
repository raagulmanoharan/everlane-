# Cutting the Mere County opening

The release already includes the completed picture and sound. Run `npm run build` for the game. Production uses the existing [concept study](../../docs/art-direction/night-patrol/concept.webp), the earlier High Pass Blender project and actual game assets. No concept art appears on screen.

## Picture and timing

| Seconds | Source | What moves |
| --- | --- | --- |
| 0–2 | 24 Cycles frames of a coastal road and cyclists | Pedals, riders, following camera, shade and a handheld correction |
| 2–3.5 and 10–12 | Two Orchard Picture Field renders from a shared camera | 18 region renders of the summer family, wind, mist and rain over the later meadow |
| 3.5–5 | 18 Cycles exposures of the wider North Meridian group take | The camera passes a branch and the staff wave at different times |
| 5–7 and 7–10 | Matched Blue Hour Baths cameras | Swimmers rendered in 24 regional passes, local wakes, splash and a hard cut to drizzle |
| 12–16 and 16–21 | Frames 201–296 and 958–1077 from the earlier High Pass film | Real 24 Hz flight path, camera-matched relief pass on the final ridge |
| 21–24 | Original sedan, keeper lighthouse and county ferry | Stationary car, 72 moving ferry poses, wind waves, wake and rain |
| 24–26 | Camera original, clean plate and ID matte | The physical tag pivots at the cord, rain crosses the glass, focus comes to rest |
| 26–29 | VHF and keys, dark and lit renders plus a 16-bit depth pass | Depth parallax, vibration and starter dimming. The key turn is heard off camera |
| 29–34 | Two Cycles renders of the same concrete apron | Reflected window only, small rain impacts and one larger wave |
| 34–37 | Live third-person camera | The actual chase rig takes over. Only the review copy includes these 72 frames |

The historical action runs at 12 exposures per second. The virtual camera is sampled during the shutter interval at 24 fps. Some background people and vehicles hold still. The final image and the review are HD, assembled from mixed source resolutions. See [review notes](../../docs/art-direction/night-patrol/remaster.md) for limitations.

## Rebuild the picture

Use Blender 4.3.2 with Cycles and OpenImageDenoise, Python 3 with NumPy, SciPy, Pillow and OpenCV, a C++ compiler for the ridge raster pass, FFmpeg with libx264, libass and ffprobe, and Node with the project dependencies and Playwright. The previous production material lives beside this checkout in `../Elsewhere` (assets, High-Pass.wav and North-Meridian.blend) and `../timed` (one-based graded JPEGs). Those working files are outside Git. The Blender artists share `plates.py` as a geometry and materials library. Intermediates are written under `artifacts`.

```sh
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1
node tools/patrol/unpack.mjs
node tools/print/cabin-sheet.cjs
blender -b -t 1 --python-exit-code 1 -P tools/print/bikes.py --
blender -b -t 1 --python-exit-code 1 -P tools/print/memories.py -- 4
MOTION=1 blender -b -t 1 --python-exit-code 1 -P tools/print/memories.py -- 4
RETAKE=1 blender -b -t 1 --python-exit-code 1 -P tools/print/memories.py -- 5
ORCHARD_B=1 blender -b -t 3 --python-exit-code 1 -P tools/print/memories.py -- 6 2
ORCHARD_B=1 MOTION=1 blender -b -t 3 --python-exit-code 1 -P tools/print/memories.py -- 2
blender -b -t 1 --python-exit-code 1 -P tools/print/dome.py -- 3b 11
blender -b -t 1 --python-exit-code 1 -P tools/print/harbour.py --
blender -b -t 1 --python-exit-code 1 -P tools/print/cabin.py -- 9 clean matte 10
blender -b ../Elsewhere/North-Meridian.blend -t 1 --python-exit-code 1 -P tools/print/ridge.py --
RIDGE_WORKERS=3 python3 -B tools/print/ridge.py
PASS_FRAMES=../timed python3 tools/print/finish.py 1 2 3 4 5 6 7 8 9 10 11
bash tools/patrol/assemble.sh game
```

## Sound and screening

The edited mono bed ships as `public/assets/patrol/reel.mp3`. To remix it, place the original recordings listed in [the sound credits](../../ASSET-CREDITS.md) in `artifacts/narrative-audio` by Freesound ID, for example `31020.mp3`. Run `PASS_AUDIO=../Elsewhere/High-Pass.wav python3 tools/print/radio.py`. The mix keeps the three optional spoken takes unset. The running engine, starter and rain are game audio.

```sh
node tools/patrol/audio.cjs
WIDTH=960 node tools/patrol/capture.cjs chase rushes
python3 tools/print/finish.py 12
bash tools/patrol/assemble.sh review
python3 tools/print/check.py
node tools/patrol/projector.cjs
npm run build
node tools/patrol/smoke.cjs
```

The WebGPU readback uses a development-only Vite hook, freezing simulation between frames. It does not measure real-time throughput. The browser test exercises the actual production bundle, first and returning visits, a keyboard skip, the logbook, restart, pause and resume, natural playback and throttle, then an explicit direct drive.

## Sources and credits

All paths below are relative to `public/assets/` unless specified. No remote media is needed at runtime. The art reference guided composition and colour. Every picture is rendered from geometry.

- North Meridian uses `headlands/north_observatory.glb.gz`, built by the project’s `tools/headlands/build.py`. The baths and cinema are Blender reconstructions based on the dimensions and layout in `src/authored-discovery-scenes.js`. The road, bicycle frames, grounds, props, vegetation patches and weather treatments use `plates.py` and the shot scripts in `tools/print`.
- The staff, family and rider poses adapt the game’s Microsoft Rocketbox rigs, Male_Adult_07 and Female_Adult_07, under MIT. See `anonymous-driver/` and `june/` for the respective `provenance.json` and `LICENSE.txt` files. The smaller figures are scaled versions of these rigs.
- The parked cars reuse different paint treatments of `uploaded-car.glb`. The owner supplied the original sedan. See `uploaded-car-PROVENANCE.txt` for the source record and rights information.
- The pines and oaks use Daniel Greenheck’s EZ-Tree, MIT. See `LIVING-TREES-LICENSE.txt`.
- The Kloofendal Overcast HDR by Greg Zaal and Asphalt 02 by Rob Tuytel are Poly Haven CC0 assets. See `road-pbr/README.md`. Other Poly Haven surfaces and source records are listed in `architecture-pbr/LICENSE.txt`, `SCENERY-SURFACES-LICENSE.txt` and `ROCK-FACE-LICENSE.txt`.
- The meadow uses ambientCG Grass004, CC0 (see `SCENERY-SURFACES-LICENSE.txt`). The earlier film assets and elevation sources are credited in [ASSET-CREDITS.md](../../ASSET-CREDITS.md).
