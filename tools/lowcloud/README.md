# Low Cloud

The loading and home screen shot looks through the playable sedan on a bend on Greywater Coast. Only the finished silent films and the still in `public/assets/ui` ship. The image study and menu captures are [in the review](../../docs/elsewhere-narrative/progress/lowcloud/README.md). The opening dialogue and the playable view use their own cameras.

## Rebuild

From the repository root with the project dependencies, Blender 4.3.2 with Cycles and Open Image Denoise, GCC with OpenMP, and FFmpeg with libx264 and libwebp on PATH, run

```sh
node tools/patrol/unpack.mjs
node tools/print/cabin-sheet.cjs
node tools/lowcloud/coast.mjs
WIDTH=1536 SAMPLES=36 DEPTH=1 EXPORT=1 TAKE=nightfall blender -b --factory-startup --python-exit-code 1 -P tools/lowcloud/stage.py
bash tools/lowcloud/encode.sh
node tools/lowcloud/check.mjs
node tests/storm-splash.mjs --evidence
```

Set `SAVE` to an absolute .blend path for an editable stage. The original glTF and atlas live under `artifacts`. To move the scene to another machine, pack external data into the blend. For quick previews change WIDTH and SAMPLES and leave out DEPTH and EXPORT. Use a separate TAKE to preserve the final source frames. Rebuild the final colour, depth and arm projection together after any lens or composition change. Update `public/assets/ui/provenance.json` with the final sizes and SHA-256 hashes.

## Timing and optics

- At sample 80, road 89-1, the county road profile is transformed to the car's local frame. The cabin comes from the existing sedan. Roadside terrain, guardrail, poles and lighting are dressed for this shot. The camera stays inside the parked car. The stock display was replaced only for this insert. A silvered mirror in a curved housing reflects the lane markings, pines and wet road behind the car. Set CROP=1 with a separate TAKE for a quick mirror check.
- Blender renders one colour and distance pass. The wiper linkage is projected through that same camera at 81 angles. A separate offline pass rasterises the mesh through a 144° shutter. The blade contacts determine when drops are removed. The pane refracts the scene using a time-varying height field. Depth masks keep rain behind the mirror and dashboard. A focus pull follows the sweep out to the bend and back.
- Motion repeats every 240 frames at 24 fps. Sweep starts at 0.75 and 5.625 seconds and cloud illumination at 2.62 seconds also appear in `src/storm-splash.js`. The existing cabin weather audio and wiper sounds play on the browser's media clock after audio unlock. Starting a drive releases these resources.
- Check individual times without encoding a full loop after running the build.

```sh
cd artifacts/lowcloud
./rain 0.26 1.40 2.67 3.8 6.45 9.9 < exposure.raw | ffmpeg -f rawvideo -pixel_format rgb24 -video_size 1536x864 -framerate 24 -i - check%02d.png
```
